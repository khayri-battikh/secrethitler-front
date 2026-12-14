import {Component,input,output} from '@angular/core';

@Component({
  selector:'sh-policy',
  styleUrl:'./gameplay.scss',
  template:`
    <button class="policy" [class.red]="policy()==='Fascist'" [disabled]="disabled()"
      [attr.aria-pressed]="selected()" (click)="choose.emit(index())">
      <small>Policy {{index()+1}}</small>
      <span aria-hidden="true">{{selected()?'✓':'◆'}}</span>
      {{policy()}}
    </button>`
})
export class PolicyCard {
  policy=input.required<string>();
  index=input.required<number>();
  selected=input(false);
  disabled=input(false);
  choose=output<number>();
}
