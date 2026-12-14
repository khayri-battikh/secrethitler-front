import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {Injectable,inject,signal} from '@angular/core';
import {HubConnectionBuilder,HubConnection,LogLevel} from '@microsoft/signalr';
import {firstValueFrom} from 'rxjs';
import {Store,Room,Guest,PrivateView} from '../store';

interface Info { id:string; revision:number; automatic:boolean; status:string; scenario:string; pending:string|null }
interface State extends Info { me:Guest; game:PrivateView; room:Room }
const endpoint='https://localhost:7243/api/sim';
const credentials={withCredentials:true};

@Injectable()
export class SimulatorStore extends Store {
  info=signal<Info|undefined>(undefined);
  private transport=inject(HttpClient);
  private sequence=0;
  private live?:HubConnection;
  private creation?:string;
  private refreshPending=false;

  private forget(){
    ++this.sequence;
    this.reveal.set(false);
    this.game.set(undefined);
    this.room.set(undefined);
    this.me.set(undefined);
    this.info.set(undefined);
  }
  override clear(){
    this.forget();
    const old=this.live;
    this.live=undefined;
    void old?.stop();
    this.connection.set('Offline');
    this.error.set('');
    this.creation=undefined;
  }
  async load(){
    const seq=++this.sequence;
    try{
      const {room,me,game,...info}=await firstValueFrom(this.transport.get<State>(endpoint,credentials));
      if(seq!==this.sequence)return;
      if(info.id===this.info()?.id && (info.revision<this.info()!.revision || game.board.version<this.board()!.version))return;
      if(me.id!==this.me()?.id)this.reveal.set(false);
      this.room.set(room);this.me.set(me);this.game.set(game);this.info.set(info);
    }catch(e){
      if(seq!==this.sequence)return;
      if(e instanceof HttpErrorResponse && e.status===401){ this.clear(); return; }
      this.error.set('Cannot refresh. Check the simulator host and retry.');
    }
  }
  async recover(){
    if(this.busy())return;
    if(this.refreshPending)return;
    this.refreshPending=true;
    try{await this.load()}finally{this.refreshPending=false}
    if(!this.info() || this.live || this.busy())return;
    const hub=new HubConnectionBuilder().withUrl(endpoint+'/live',credentials)
      .configureLogging(LogLevel.None).withAutomaticReconnect().build();
    this.live=hub;
    const sync=()=>{
      if(this.live!==hub)return;
      this.connection.set('Live');
      if(!this.busy())void this.load();
    };
    hub.on('Changed',(id:string,v:number)=>{
      if(this.live===hub && !this.busy() && this.board()?.id===id && v>this.board()!.version)void this.load();
    });
    hub.onreconnecting(()=>{if(this.live===hub)this.connection.set('Reconnecting')});
    hub.onreconnected(sync);
    const offline=()=>{if(this.live===hub){this.live=undefined;this.connection.set('Offline')}};
    hub.onclose(offline);
    try{await hub.start();sync()}catch{offline()}
  }
  private async send(path:string,body:object,changing=false){
    if(this.busy())return;
    this.busy.set(true); this.error.set('');
    if(changing)this.forget();
    else ++this.sequence;
    let failed=false;
    try{
      await firstValueFrom(this.transport.post(endpoint+'/'+path,body,credentials));
    }catch{failed=true}
    // A lost response is ambiguous. Always reconcile before allowing another action.
    if(!failed || path!=='open')await this.load();
    if(failed)this.error.set('Request unconfirmed. Verify the refreshed state and administrator access.');
    this.busy.set(false);
    if(this.info() && !this.live)void this.recover();
  }
  async open(file:File|undefined,count:number,control:number,automatic:boolean,scenario:string,resume:string){
    if(!file || file.size!==32){this.error.set('Choose the 32-byte admin.key file.');return}
    const key=Array.from(new Uint8Array(await file.arrayBuffer()),x=>x.toString(16).padStart(2,'0')).join('');
    const setup=resume?undefined:{id:this.creation??=crypto.randomUUID(),count,control,automatic,scenario};
    await this.send('open',{key,setup,resume:resume||null},true);
  }
  control(operation:string,target?:string){
    const {id,revision}=this.info()!;
    return this.send('control',{id,revision,operation,target},operation==='switch');
  }
  override move(action:string,fields:object={}){
    if(!this.game()?.actions.includes(action))return Promise.resolve();
    const {id,revision}=this.info()!;
    const {round,version}=this.board()!;
    return this.send('move',{id,revision,action,move:{commandId:crypto.randomUUID(),round,version,...fields}});
  }
}
