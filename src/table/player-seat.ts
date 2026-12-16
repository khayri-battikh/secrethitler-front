import {Component,input,output,computed,signal} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import type {Seat} from './layout';
import {RoleSeal} from './role-seal';
import {alexPortrait} from '../lobby/portraits';

@Component({
  selector:'sh-seat',
  styleUrl:'./player-seat.scss',
  template:`
    <ng-template #portrait>
      <span class="frame">
        @if(roleName()){<sh-role-seal [role]="roleName()"/>}
        @else if(image() && failed()!==image()){
          <img [src]="image()" crossorigin="use-credentials" (error)="failed.set(image())" alt="">
        }
        @else {<span>{{initials()}}</span>}
        @if(player().isAi){
          <span class="ai">AI</span>
        } @else if(player().connected!==undefined){
          <i [class.off]="!player().connected" [attr.title]="player().connected?'Connected':'Disconnected'">
            {{player().connected?'':'−'}}
          </i>
        }
        @if(!player().alive){<b>Out</b>}
      </span>
      <span class="name">{{roleName() || player().name}}</span>
      <span class="badge">{{badges()}}</span>
    </ng-template>
    @if((eligible() && player().alive) || profiles()){
      <button [class.target]="eligible() && player().alive" [disabled]="pending() && !current()"
        [attr.aria-label]="(current()?(roleName()?'Hide roles':'Show role'):eligible()?'Select':'Public profile')+' · '+label()"
        [attr.title]="label()" [attr.aria-pressed]="eligible()?selected():null"
        (click)="activate()"><ng-container *ngTemplateOutlet="portrait"/></button>
    } @else {
      <div role="img" [attr.aria-label]="label()" [attr.title]="label()"><ng-container *ngTemplateOutlet="portrait"/></div>
    }
  `,
  imports:[NgTemplateOutlet,RoleSeal]
})
export class PlayerSeat {
  player=input.required<Seat>();
  image=computed(()=>this.player().isAi?alexPortrait:this.player().portrait);
  current=input(false);
  roleName=input('');
  host=input(false);
  office=input('');
  eligible=input(false);
  selected=input(false);
  choose=output<string>();
  profile=output<string>();
  profiles=input(false);
  pending=input(false);
  failed=signal<string|undefined>(undefined);
  activate(){
    if(this.eligible() && this.player().alive && !this.current())this.choose.emit(this.player().id);
    else if(this.profiles())this.profile.emit(this.player().id);
  }
  initials=computed(()=>this.player().name.trim().split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]).join('').toUpperCase());
  badges=computed(()=>[this.current()?'You':'',this.host()?'Host':'',this.office()].filter(Boolean).join(' · '));
  label=computed(()=>[this.roleName()||this.player().name,this.badges(),!this.player().alive?'Eliminated':'',
    this.player().isAi?'AI player':this.player().connected===false?'Disconnected':this.player().connected?'Connected':''].filter(Boolean).join(', '));
}
