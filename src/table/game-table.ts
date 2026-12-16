import {TableMotion} from './motion';
import {afterRenderEffect,ElementRef,inject,Component,computed,input,output} from '@angular/core';
import {TableBoard,positionSeats} from './layout';
import {PolicyBoard} from './policy-board';
import {PlayerSeat} from './player-seat';

@Component({
  selector:'sh-game-table',
  imports:[PlayerSeat,PolicyBoard],
  styleUrl:'./game-table.scss',
  template:`
    <div class="table" role="group" aria-label="Player seats and policy board">
      <sh-policy-board [board]="board()"/>
      @for(p of positions();track p.seat.id){
        <sh-seat [class.presiding]="office(p.seat.id)==='President'"
          [class.nominated]="office(p.seat.id)==='Nominee'"
          [class.elected]="office(p.seat.id)==='Chancellor'" [style.left.%]="p.x" [style.top.%]="p.y" [player]="p.seat"
          [profiles]="profiles()" [pending]="pending()" (profile)="profile.emit($event)"
          [roleName]="roles().get(p.seat.id) ?? ''"
          [current]="viewer()===p.seat.id" [host]="host()===p.seat.id"
          [office]="office(p.seat.id)" [eligible]="targets().includes(p.seat.id)"
          [selected]="selected()===p.seat.id" (choose)="choose.emit($event)"/>
      }
    </div>
    <div class="actions">
      <ng-content/>
      @if(options().length){
        <label>Select player
          <select [disabled]="pending()" [value]="selected()" (change)="choose.emit(select.value)" #select>
            <option disabled value="">Choose a seat</option>
            @for(p of options();track p.id){<option [value]="p.id" [selected]="selected()===p.id">{{p.name}}{{p.isAi?' · AI':''}}</option>}
          </select>
        </label>
      }
    </div>
    <div class="legend">◎ Investigate · ◉ Peek · ★ Special election · × Execution · ♛ Victory</div>
  `
})
export class GameTableComponent {
  board=input.required<TableBoard>();
  live=input(true);
  private motion=new TableMotion();
  private element=inject(ElementRef<HTMLElement>);
  constructor(){
    afterRenderEffect(()=>this.motion.render(this.element.nativeElement,this.board(),this.live()));
  }
  ngOnDestroy(){this.motion.stop()}
  viewer=input.required<string>();
  host=input<string>();
  targets=input<readonly string[]>([]);
  selected=input('');
  choose=output<string>();
  profiles=input(false);
  roles=input<ReadonlyMap<string,string>>(new Map());
  pending=input(false);
  profile=output<string>();
  positions=computed(()=>positionSeats(this.board().seats,this.viewer()));
  options=computed(()=>this.board().seats.filter(s=>s.alive && this.targets().includes(s.id)));
  office(id:string){
    const b=this.board();
    if(b.president===id) return 'President';
    if(b.candidate===id && b.phase==='Voting') return 'Nominee';
    if(b.government?.chancellorId!==id) return '';
    return ['PresidentDiscard','ChancellorDecision','PresidentVetoDecision'].includes(b.phase)
      ? 'Chancellor' : 'Last Chancellor';
  }
}
