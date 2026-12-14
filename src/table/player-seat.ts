import {Component,input,output,computed} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import type {Seat} from './layout';

@Component({
  selector:'sh-seat',
  styleUrl:'./player-seat.scss',
  template:`
    <ng-template #portrait>
      <span class="frame">
        @if(player().portrait; as src){<img [src]="src" alt="">}
        @else {<span>{{initials()}}</span>}
        @if(player().connected!==undefined){
          <i [class.off]="!player().connected" [attr.title]="player().connected?'Connected':'Disconnected'">
            {{player().connected?'':'−'}}
          </i>
        }
        @if(!player().alive){<b>Out</b>}
      </span>
      <span class="name">{{player().name}}</span>
      <span class="badge">{{badges()}}</span>
    </ng-template>
    @if(eligible() && player().alive){
      <button [attr.aria-label]="label()" [attr.title]="label()" [attr.aria-pressed]="selected()"
        (click)="choose.emit(player().id)"><ng-container *ngTemplateOutlet="portrait"/></button>
    } @else {
      <div role="img" [attr.aria-label]="label()" [attr.title]="label()"><ng-container *ngTemplateOutlet="portrait"/></div>
    }
  `,
  imports:[NgTemplateOutlet]
})
export class PlayerSeat {
  player=input.required<Seat>();
  current=input(false);
  host=input(false);
  office=input('');
  eligible=input(false);
  selected=input(false);
  choose=output<string>();
  initials=computed(()=>this.player().name.trim().split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]).join('').toUpperCase());
  badges=computed(()=>[this.current()?'You':'',this.host()?'Host':'',this.office()].filter(Boolean).join(' · '));
  label=computed(()=>[this.player().name,this.badges(),!this.player().alive?'Eliminated':'',
    this.player().connected===false?'Disconnected':this.player().connected?'Connected':''].filter(Boolean).join(', '));
}
