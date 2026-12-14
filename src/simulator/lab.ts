import {Component,inject,OnDestroy} from '@angular/core';
import {Gameplay} from '../gameplay/gameplay';
import {Store} from '../store';
import {SimulatorStore} from './store';

@Component({
 selector:'sh-app',imports:[Gameplay],providers:[{provide:Store,useClass:SimulatorStore}],
 styles:[`
   section{display:flex;flex-wrap:wrap;gap:.65rem;align-items:center;padding:1rem;background:#10292a;border:1px solid #caac68;border-radius:12px}
   section.setup{max-width:29rem;margin:5vh auto;display:grid;grid-template-columns:minmax(0,1fr)}
   label{display:grid;gap:.3rem}
   input,select{max-width:100%;font:inherit;color:#11292a;background:#fcf1d8;padding:.5rem;border-radius:.4rem}
   button{margin:0;font-size:.95rem}
   strong{color:#ffd593}
   small{flex-basis:100%}
 `],
 template:`
 <main class="playing">
  @if(s.error()){<p role="alert">{{s.error()}} <button (click)="s.recover()">Refresh</button></p>}
  @if(s.info();as info){
    <section>
      <strong>DEV · {{info.status}} · {{info.automatic?'Automatic':'Manual'}}</strong>
      <label>Switch Player
        <select #player [disabled]="s.busy()" (change)="s.control('switch',player.value)">
          @for(p of s.board()!.seats;track p.id){
            <option [value]="p.id" [selected]="p.id===s.me()?.id">{{$index+1}} · {{p.name}}{{p.alive?'':' (out)'}}</option>
          }
        </select>
      </label>
      @if(info.pending){<span>Next · {{s.name(info.pending)}}</span>}
      @if(info.status!=='Stopped' && !s.board()?.outcome){
        <button [disabled]="s.busy()" (click)="s.control(info.automatic?'manual':'auto')">{{info.automatic?'Manual':'Automatic'}}</button>
        <button [disabled]="s.busy()" (click)="s.control(info.status==='Paused'||info.status==='Error'?'resume':'pause')">{{info.status==='Paused'||info.status==='Error'?'Resume':'Pause'}}</button>
        <button [disabled]="s.busy()" (click)="s.control('stop')">Stop</button>
      }
      <button [disabled]="s.busy()" (click)="s.clear()">Setup</button>
      <small>{{s.connection()}} · {{info.scenario}} · v{{s.board()?.version}} · Resume ID {{info.id}}</small>
    </section>
    @for(me of [s.me()!];track me.id){
      <div [attr.inert]="info.status==='Stopped'||info.status==='Preparing'?'':null"><sh-gameplay/></div>
    }
  }@else if(s.busy()){<p role="status">Loading private view…</p>}
  @else{
    <section class="setup">
      <strong>LOCAL DEVELOPMENT</strong><h1>Table simulator</h1>
      <label>Administrator key · admin.key<input #key type="file"></label>
      <label>Players<select #size (change)="count=+size.value">
        @for(n of [5,6,7,8,9,10];track n){<option>{{n}}</option>}
      </select></label>
      <label>Control<select #actor>
        @for(name of names.slice(0,count);track name){<option [value]="$index">{{name}}</option>}
      </select></label>
      <label>Mode<select #mode><option>Automatic</option><option>Manual</option></select></label>
      <label>Scenario<select #scenario>
        <option value="New">New game</option><option value="Election">Nomination and election</option>
        <option value="Legislation">Legislative session</option><option value="Executive">Executive powers</option>
        <option>Veto</option><option value="NearVictory">Near victory</option>
      </select></label>
      <small>Scenario setup plays all seats until the checkpoint or game end. New game starts immediately.</small>
      <button (click)="s.open(key.files?.[0],count,+actor.value,mode.value==='Automatic',scenario.value,'')">Create match</button>
      <label>Existing simulator ID<input  #resume (input)="0" autocomplete="off"></label>
      <button (click)="s.open(key.files?.[0],count,0,false,'New',resume.value.trim())" [disabled]="!resume.value.trim()">Resume match</button>
    </section>
  }
 </main>`
})
export class Lab implements OnDestroy {
  s=inject(Store) as SimulatorStore;
  names=['Camille','Oscar','Nora','Jules','Lina','Albert','Mira','Rose','Ari','Felix'];
  count=5;
  private timer=setInterval(()=>{if(this.s.info())void this.s.recover()},3500);
  constructor(){void this.s.recover()}
  ngOnDestroy(){clearInterval(this.timer);this.s.clear()}
}
