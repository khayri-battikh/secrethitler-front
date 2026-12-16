import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { HubConnection, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { firstValueFrom } from 'rxjs';

export interface Guest { id:string; nickname:string; avatar?:string|null }
export interface Member extends Guest { ready:boolean; connected?:boolean|null; isAi?:boolean }
export interface Room { presenceVersion?:number; status:number; canStart:boolean; canAddAlex?:boolean; id:string; version:number; hostId:string; code:string; gameId:string|null; members:Member[] }
export interface Board {
  id:string; version:number; round:number; phase:string; president:string; candidate:string|null;
  government:{chancellorId:string}|null; election:{ja:number;nein:number;passed?:boolean}|null;
  liberal:number; fascist:number; failures:number; seats:{id:string;name:string;alive:boolean;isAi?:boolean}[];
  outcome:string|null; reason:string|null
}
export interface PrivateView {
  board:Board; role:string; knowledge:Record<string,string>; investigations:Record<string,string>;
  hand:string[]; peek:string[]; actions:string[]; targets:string[]
}
export function apiBase({api}:{api:string}){
  const url=new URL(api);
  if(url.protocol!=='https:' || url.username || url.password || url.search || url.hash)throw Error();
  return api.replace(/\/$/,'');
}

export function newer(id:string, version:number, ...resources:({id:string;version:number}|undefined)[]) {
  return resources.some(r=>r?.id===id && version>r.version);
}

@Injectable({providedIn:'root'})
export class Store {
  private http=inject(HttpClient);
  private api='';
  private hub?:HubConnection;
  private code='';
  private subscribed='';
  private query=0;
  private applied=0;
  private pending?:()=>Promise<void>;
  me=signal<Guest|undefined>(undefined);
  room=signal<Room|undefined>(undefined);
  game=signal<PrivateView|undefined>(undefined);
  board=computed(()=>this.game()?.board);
  disposable=signal(false);
  inviteExpired=signal(false);
  busy=signal(false);
  error=signal('');
  connection=signal('Offline');
  reveal=signal(false);
  host=computed(()=>!!this.me() && this.me()?.id===this.room()?.hostId);
  name=(id?:string|null)=>this.board()?.seats.find(s=>s.id===id)?.name ?? '—';

  async init(){
    await this.run(async()=>{
      const config=await firstValueFrom(this.http.get<{api:string;disposable?:boolean}>('/config.json'));
      this.api=apiBase(config);
      this.disposable.set(config.disposable===true);
      try { this.me.set(await this.post<Guest>('/api/session',{})); }
      catch(e){
        if(!(e instanceof HttpErrorResponse) || e.status!==401 || e.error?.error==='BetaExpired')throw e;
        if(sessionStorage.getItem('room'))this.lostSession();
        return;
      }
      const code=sessionStorage.getItem('room');
      if(code) await this.enter(code);
    });
  }
  private lostSession(){
    this.clear();
    this.me.set(undefined);
    this.error.set(this.disposable()
      ? 'This test session expired or the server reset. Enter a nickname and create or join a new room.'
      : 'Session expired. Enter a nickname to continue.');
  }
  private denied(e:HttpErrorResponse){
    if(e.error?.error==='BetaExpired'){
      this.clear();this.me.set(undefined);this.inviteExpired.set(true);
      this.error.set('Beta access expired. Reload to enter your invitation again.');
    }else if(e.status===401)this.lostSession();
    else this.error.set(this.disposable() && !this.room()
      ? 'Test room unavailable. It may have been reset. Create or join a new room.'
      : 'You no longer have permission for this action.');
  }
  private post<T>(path:string,body:object){
    if(!this.api)throw Error('Missing secure API configuration');
    return firstValueFrom(this.http.post<T>(this.api+path,body,{withCredentials:true}));
  }
  async run(work:()=>Promise<void>){
    if(this.busy()) return;
    this.busy.set(true); this.error.set(''); this.pending=undefined;
    try{ await work(); }
    catch(e){
      const status=e instanceof HttpErrorResponse?e.status:0;
      if(status===409) await this.sync();
      if(status===403) await this.refresh().catch(()=>{});
      if(e instanceof HttpErrorResponse && [401,403,404].includes(status)){this.denied(e);return;}
      // A platform wake page can arrive as HTML with a successful HTTP status.
      const unavailable=!status || status>=500 || status===200;
      if(unavailable)this.pending=work;
      if(e instanceof HttpErrorResponse && e.error?.error==='InvalidOrLockedAvatar'){
        this.error.set('Photo rejected. Choose a valid image or reload to resume with your saved portrait.');
        return;
      }
      this.error.set(unavailable && (this.disposable() || !this.api)?
        'The test server may be waking up. Wait about a minute, then retry.':
        status===409?'The table changed. Refresh and choose again.':
        e instanceof HttpErrorResponse && e.error?.error || 'Request failed. Check your connection or access.');
    } finally { this.busy.set(false); }
  }
  retry(){ return this.run(this.pending ?? (()=>this.refresh())); }
  displayToken=signal('');
  display(operation:'issue'|'revoke'){
    const path='/api/rooms/'+this.code+'/screen/'+operation;
    const body={commandId:crypto.randomUUID(),version:this.room()?.version};
    return this.run(async()=>{
      const reply=await this.post<{token:string|null}>(path,body);
      this.displayToken.set(reply.token??'');
      await this.refresh();
    });
  }
  thumbnail(id:string){return this.api+'/api/session/avatar/'+id}
  login(nickname:string,portrait='0',file?:File){
    if(!this.api){
      this.error.set('Secure connection unavailable. Retry setup before signing in.');
      return Promise.resolve();
    }
    return this.run(async()=>{
      let guest=await this.post<Guest>('/api/session',{nickname,portrait:Number(portrait)});
      if(file && guest.avatar?.length!==32){
        guest=await this.post<Guest>('/api/session/avatar',file);
      }
      this.me.set(guest);
    });
  }
  lobby(action:string, fields:object={}, code=this.code){
    const path='/api/rooms'+(action==='create'?'':'/'+encodeURIComponent(code)+'/'+action);
    const body={commandId:crypto.randomUUID(),version:this.room()?.version,...fields};
    return this.run(async()=>{
      const reply=await this.post<{code:string}>(path,body).catch(e=>{
        if(action==='join' && e instanceof HttpErrorResponse && e.error?.error==='AlreadyMember')
          return {code};
        throw e;
      });
      if(action==='leave') this.clear();
      else if(!this.code) await this.enter(reply.code);
      else await this.refresh();
    });
  }
  move(action:string,fields:object={}){
    if(this.busy() || !this.game()?.actions.includes(action))return Promise.resolve();
    const {round,version}=this.board()!;
    const path='/api/rooms/'+this.code+'/game/'+action;
    const body={commandId:crypto.randomUUID(),round,version,...fields};
    return this.run(async()=>{ await this.post(path,body); await this.refresh(); });
  }
  clear(){
    this.displayToken.set(''); this.code=''; this.subscribed=''; this.pending=undefined; this.reveal.set(false);
    this.room.set(undefined); this.game.set(undefined); sessionStorage.removeItem('room');
    const old=this.hub; this.hub=undefined; void old?.stop(); this.connection.set('Offline');
  }
  private async enter(code:string){
    this.code=code; sessionStorage.setItem('room',code);
    await this.refresh();
    await this.connect();
  }
  async connect(){
    const hub=new HubConnectionBuilder().withUrl(this.api+'/live',{withCredentials:true})
      .configureLogging(LogLevel.None).withAutomaticReconnect().build();
    this.hub=hub;
    hub.on('PresenceChanged',(id:string,v:number)=>{
      const room=this.room();
      if(hub===this.hub && room?.id===id && v>(room.presenceVersion??0)) void this.sync();
    });
    hub.on('Changed',(id:string,v:number)=>{
      if(hub===this.hub && newer(id,v,this.room(),this.board())) void this.sync();
    });
    hub.onreconnecting(()=>{this.subscribed='';this.connection.set('Reconnecting');});
    hub.onreconnected(()=>void this.sync());
    hub.onclose(()=>{if(this.hub===hub){this.subscribed='';this.connection.set('Offline');}});
    try{await hub.start();await this.sync();}
    catch{this.connection.set('Offline');}
  }
  async sync(){
    try{await this.refresh();this.connection.set('Live');}
    catch(e){
      if(e instanceof HttpErrorResponse && [401,403,404].includes(e.status))this.denied(e);
      else this.error.set('Refresh failed. Check your connection and retry.');
    }
  }
  async refresh():Promise<void>{
    const code=this.code;
    if(!code) return;
    if(!/^[A-Z2-9]{10}$/.test(code)){this.clear();return;}
    const request=++this.query;
    const path=this.api+'/api/rooms/'+code;
    const get=<T>(path:string)=>firstValueFrom(this.http.get<T>(path,{withCredentials:true}));
    try{
      const room=await get<Room>(path);
      if(code!==this.code || room.version<(this.room()?.version??-1)) return;
      if(request>=this.applied || room.version>(this.room()?.version??-1)){
        this.room.set(room);
        this.applied=Math.max(this.applied,request);
      }
      const key=room.gameId??room.id;
      if(this.hub?.state==='Connected' && this.subscribed!==key){
        await this.hub.invoke('Subscribe',code);
        if(code!==this.code) return;
        this.subscribed=key;
        return this.refresh();
      }
      if(room.gameId){
        const view=await get<PrivateView>(path+'/game');
        if(code===this.code && view.board.version>=(this.board()?.version??-1)) this.game.set(view);
      }
    } catch(e){
      if(code===this.code && e instanceof HttpErrorResponse && [401,403,404].includes(e.status)){
        this.clear();
        if(e.status===401)this.me.set(undefined);
      }
      throw e;
    }
  }
  reconnect(){
    return this.run(async()=>{
      await this.refresh();
      if(this.code && (!this.hub || this.hub.state==='Disconnected')) await this.connect();
    });
  }
}
