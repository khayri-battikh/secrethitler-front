import {Component,computed,inject} from '@angular/core';
import {Store} from '../store';
import {Avatar} from './avatar';
import {RoomCardComponent} from './room-card';

@Component({
 selector:'sh-lobby',imports:[Avatar,RoomCardComponent],styleUrl:'./lobby.scss',
 template:`
 @if(s.me();as me){
   @if(s.room();as room){
    <div class="lobby">
     <sh-room-card [room]="room" [viewer]="me.id" [action]="room.status===0?(self()?.ready?'Unready':'Ready up'):'Rejoin'"
       (primary)="room.status===0?s.lobby('ready',{ready:!self()?.ready}):s.reconnect()"/>
     <div class="paper roster">
       <div class="row"><h2>Guest list</h2><small>{{ready()}} ready</small></div>
       @for(m of room.members;track m.id){
         <div class="member">
           <sh-avatar [name]="m.nickname" [avatar]="m.avatar" [ai]="!!m.isAi"/>
           <div class="person">{{m.nickname}}
             <div>@if(m.isAi){<em>AI</em>} @if(m.id===room.hostId){<em>Host</em>} @if(m.id===me.id){<em>You</em>}</div>
           </div>
           <span [class.ready]="m.ready">{{m.ready?'✓ Ready':'Waiting'}}</span>
           @if(s.host()&&m.id!==me.id&&room.status===0){
             <details><summary [attr.aria-label]="'Manage '+m.nickname">Manage</summary>
              @if(!m.isAi){<button (click)="s.lobby('transfer',{target:m.id})">Make host</button>}
              <button [disabled]="s.busy()" (click)="s.lobby('remove',{target:m.id})">Remove</button>
             </details>
           }
         </div>
       }
       @if(room.status===0){
         <div class="open" aria-hidden="true">@for(slot of empty();track $index){<i>+</i>}</div>
         <p aria-live="polite">{{10-room.members.length}} seats open · 5–10 players required. All players must be ready. Guests need an active session.</p>
         @if(s.host()){
           @if(room.canAddAlex){
             <div class="row alex">
               <span>One AI player · Ready on joining</span>
               <button [disabled]="s.busy()" (click)="s.lobby('add-alex')">Add Alex</button>
             </div>
           }
           <button class="solid" [disabled]="!room.canStart" (click)="s.lobby('start')">Start game</button>
         }@else{<p>Waiting for the host to start.</p>}
         <button class="link" (click)="s.lobby('leave')">Leave room</button>
       }
     </div>
    </div>
   }@else{
     <div class="paper search">
       <sh-avatar [name]="me.nickname" [avatar]="me.avatar"/>
       <small>Welcome, {{me.nickname}}</small>
       <h1>Find a table</h1>
       <button class="solid" (click)="s.lobby('create')">Create private room</button>
       <form (submit)="$event.preventDefault();s.lobby('join',{},code.value.trim().toUpperCase())">
         <label>Invitation code<input #code required minlength="10" maxlength="10" autocapitalize="characters" placeholder="10 characters"></label>
         <button class="solid">Join or rejoin</button>
       </form>
     </div>
   }
 }`
})
export class Lobby {
  s=inject(Store);
  self=computed(()=>this.s.room()?.members.find(m=>m.id===this.s.me()?.id));
  empty=computed(()=>Array.from({length:10-(this.s.room()?.members.length??0)}));
  ready=computed(()=>this.s.room()?.members.filter(m=>m.ready).length);
}
