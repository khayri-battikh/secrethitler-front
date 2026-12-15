import {Component,inject,signal} from '@angular/core';
import {HttpClient,HttpErrorResponse} from '@angular/common/http';
import {firstValueFrom} from 'rxjs';
import {HubConnectionBuilder,LogLevel} from '@microsoft/signalr';
import {GameTableComponent} from './table/game-table';
import {apiBase,Board,newer} from './store';

@Component({
 selector:'sh-tv',imports:[GameTableComponent],
 template:`<main class="tv" [class.playing]="!!board()">
 <header><strong>ASSEMBLY · PUBLIC</strong><span role="status">{{status()}}</span> <button (click)="reload()">Refresh</button></header>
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
 <button [disabled]="!ready() || pairing()">Pair display</button></form>}
 </main>`,
 styles:['main.tv.playing{width:min(94%,165vh);font-size:clamp(1rem,1.5vw,3rem);padding:.5rem 0}.tally{text-align:center}.win{color:#a1dbff}.win.red{color:#ffb5a8}']
})
export class Tv {
 private http=inject(HttpClient);
 private api='';
 ready=signal(false);
 pairing=signal(false);
 status=signal('Pair this screen');
 board=signal<Board|undefined>(undefined);
 reload(){location.reload();}
 async ngOnInit(){
   try{
     this.api=apiBase(await firstValueFrom(this.http.get<{api:string}>('/config.json')));
     this.ready.set(true);
     const saved=sessionStorage.getItem('tv');
     if(saved) await this.watch(saved);
   }catch(e){
     this.status.set(e instanceof HttpErrorResponse && e.error?.error==='BetaExpired'
       ? 'Beta expired · refresh and enter your invitation'
       : 'Server starting or unavailable · refresh in a minute');
   }
 }
 async pair(code:string,token:string){
   if(!this.ready() || this.pairing())return;
   this.pairing.set(true);
   code=code.trim().toUpperCase();
   try{
     await firstValueFrom(this.http.post(this.api+'/api/display',{code,token:token.trim()},{withCredentials:true}));
     sessionStorage.setItem('tv',code);
     this.reload();
   }catch{this.status.set('Pairing failed');this.pairing.set(false);}
 }
 private cleanup?:()=>void;
 ngOnDestroy(){this.cleanup?.()}

 private async watch(code:string){
   if(!/^[A-Z2-9]{10}$/.test(code))return;
   const hub=new HubConnectionBuilder().withUrl(this.api+'/live/display',{withCredentials:true})
     .configureLogging(LogLevel.None).withAutomaticReconnect().build();
   let closed=false,subscribed=false,connecting=false,sequence=0;
   const refresh=async()=>{
     const request=++sequence;
     try{
       const b=await firstValueFrom(this.http.get<Board>(this.api+'/api/display/'+code,{withCredentials:true}));
       if(closed || request!==sequence)return;
       if(!this.board()||newer(b.id,b.version,this.board()))this.board.set(b);
       this.status.set(subscribed?'Live':'Reconnecting');
     }catch(e){
       if(closed || request!==sequence)return;
       if(e instanceof HttpErrorResponse && [401,403].includes(e.status)){
         this.cleanup?.();
         this.board.set(undefined);
         sessionStorage.removeItem('tv');
         if(e.error?.error==='BetaExpired'){
           this.ready.set(false);
           this.status.set('Beta expired · refresh and enter your invitation');
         }else this.status.set('Room unavailable or access lost · pair again');
       }else this.status.set('Offline · retrying');
     }
   };
   const subscribe=async()=>{
     if(closed)return;
     try{await hub.invoke('Subscribe',code);subscribed=true;}
     catch{subscribed=false;}
     await refresh();
   };
   const reconcile=async()=>{
     if(closed || connecting)return;
     connecting=true;
     try{
       await refresh();
       if(closed || !this.board() || subscribed)return;
       if(hub.state==='Disconnected')await hub.start();
       if(hub.state==='Connected')await subscribe();
     }catch{if(!closed)this.status.set('Offline · retrying')}
     finally{connecting=false}
   };
   hub.on('Changed',(id:string,v:number)=>{
     if(!closed && newer(id,v,this.board()))void refresh();
   });
   hub.onreconnecting(()=>{subscribed=false;if(!closed)this.status.set('Reconnecting')});
   hub.onreconnected(subscribe);
   hub.onclose(()=>{subscribed=false;if(!closed)this.status.set('Offline · retrying')});
   const timer=window.setInterval(reconcile,30000);
   this.cleanup=()=>{
     if(closed)return;
     closed=true;
     window.clearInterval(timer);
     void hub.stop();
   };
   await reconcile();
 }
}
