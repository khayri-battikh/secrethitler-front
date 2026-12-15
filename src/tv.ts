import {Component,inject,signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {firstValueFrom} from 'rxjs';
import {HubConnectionBuilder,LogLevel} from '@microsoft/signalr';
import {GameTableComponent} from './table/game-table';
import {Board,newer} from './store';

@Component({
 selector:'sh-tv',imports:[GameTableComponent],
 template:`<main class="tv" [class.playing]="!!board()">
 <header><strong>ASSEMBLY · PUBLIC</strong>{{status()}} <button (click)="reload()">Refresh</button></header>
 @if(board();as b){
 <sh-game-table [board]="b" viewer="" [live]="status()==='Live'">
   <div aria-live="polite" class="tally">
     @if(b.outcome){<strong class="win" [class.red]="b.outcome==='FascistVictory'">{{b.outcome==='LiberalVictory'?'Liberal victory':'Fascist victory'}} · </strong>}
     @if(b.election;as e){Last election · {{e.passed?'Approved':'Rejected'}} · {{e.ja}} Ja / {{e.nein}} Nein}
     @else{Round {{b.round}} · Awaiting first election}
   </div>
 </sh-game-table>
 } @else {
 <form (submit)="$event.preventDefault();pair(code.value,key.value);key.value=''">
 <label>Room code<input required #code maxlength="10"></label>
 <label>Display key<input required #key type="password" autocomplete="off"></label>
 <button>Pair display</button></form>}
 </main>`,
 styles:['main.tv.playing{width:min(94%,165vh);font-size:clamp(1rem,1.5vw,3rem);padding:.5rem 0}.tally{text-align:center}.win{color:#a1dbff}.win.red{color:#ffb5a8}']
})
export class Tv {
 private http=inject(HttpClient);
 private api='';
 status=signal('Pair this screen');
 board=signal<Board|undefined>(undefined);
 reload(){location.reload();}
 async ngOnInit(){
   try{
     this.api=(await firstValueFrom(this.http.get<{api:string}>('/config.json'))).api;
     if(new URL(this.api).protocol!=='https:') throw Error();
     const saved=sessionStorage.getItem('tv');
     if(saved) await this.watch(saved);
   }catch{this.status.set('Offline · refresh to retry');}
 }
 async pair(code:string,token:string){
   code=code.trim().toUpperCase();
   try{
     await firstValueFrom(this.http.post(this.api+'/api/display',{code,token:token.trim()},{withCredentials:true}));
     sessionStorage.setItem('tv',code);
     this.reload();
   }catch{this.status.set('Pairing failed');}
 }
 private async watch(code:string){
   if(!/^[A-Z2-9]{10}$/.test(code)) return;
   const hub=new HubConnectionBuilder().withUrl(this.api+'/live/display',{withCredentials:true})
     .configureLogging(LogLevel.None).withAutomaticReconnect().build();
   const refresh=async()=>{
     try{
       const b=await firstValueFrom(this.http.get<Board>(this.api+'/api/display/'+code,{withCredentials:true}));
       if(!this.board()||newer(b.id,b.version,this.board())) this.board.set(b);
     }catch{this.board.set(undefined);this.status.set('Access lost · refresh or pair again');}
   };
   const subscribe=async()=>{
     try{await hub.invoke('Subscribe',code);this.status.set('Live');await refresh();}
     catch{this.board.set(undefined);this.status.set('Pair again');}
   };
   hub.on('Changed',(id:string,v:number)=>{if(newer(id,v,this.board()))void refresh();});
   hub.onreconnecting(()=>this.status.set('Reconnecting'));
   hub.onreconnected(subscribe);
   hub.onclose(()=>this.status.set('Offline'));
   await refresh();
   if(!this.board()) return;
   await hub.start();await subscribe();
   window.setInterval(refresh,30000);
 }
}
