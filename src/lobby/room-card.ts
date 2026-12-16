import {Component,computed,input,output,signal} from '@angular/core';
import {Room} from '../store';
import {Avatar} from './avatar';

@Component({
 selector:'sh-room-card',imports:[Avatar],styleUrl:'./lobby.scss',
 template:`
 <div class="paper invitation">
   <small>◆ Private invitation · {{statuses[room().status]}}</small>
   @if(authorized()){
     <h1>{{room().code}}</h1>
     <button class="link" (click)="copy()">Copy invitation code</button>
     <span role="status">{{message()}}</span>
   }@else{<h1>Private table</h1>}
   @if(authorized()){
   <div class="faces">
     @for(m of room().members;track m.id){
       <sh-avatar [name]="m.nickname" [avatar]="m.avatar" [ai]="!!m.isAi" [title]="m.nickname"/>
     }
   </div>
   <p>{{room().members.length}} / 10 seats · Hosted by {{owner()?.nickname}}</p>
     <button class="solid" [disabled]="disabled()" (click)="primary.emit()">{{action()}}</button>
   }
 </div>`
})
export class RoomCardComponent {
  room=input.required<Room>();
  viewer=input.required<string>();
  disabled=input(false);
  action=input.required<string>();
  primary=output<void>();
  message=signal('');
  statuses=['Waiting','In progress','Completed'];
  owner=computed(()=>this.room().members.find(m=>m.id===this.room().hostId));
  authorized=computed(()=>this.room().members.some(m=>m.id===this.viewer()));
  async copy(){
    if(!this.authorized())return;
    try{await navigator.clipboard.writeText(this.room().code);this.message.set('Copied')}
    catch{this.message.set('Select the code above to copy it.')}
  }
}
