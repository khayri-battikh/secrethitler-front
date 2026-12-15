import {Component,computed,input} from '@angular/core';
import {powerSlots,TableBoard} from './layout';

@Component({
  selector:'sh-policy-board',
  styleUrl:'./policy-board.scss',
  template:`
    <div class="phase">Round {{board().round}} · {{phase()}}</div>
    @for(track of tracks();track track.name){
      <div class="track" [class.red]="track.name==='Fascist'">
        <div class="heading">{{track.name}} <span>{{track.total}} / {{track.slots.length}}</span></div>
        <div class="cards">
          @for(power of track.slots;track $index){
            <span [class.filled]="$index<track.total"
              [class.latest]="$index===track.total-1"
              [class.power]="track.name==='Fascist' && $index===track.total-1 && activePower()" [attr.title]="power || 'Policy'"
              role="img" [attr.aria-label]="track.name+' '+($index+1)+': '+(power || 'Policy')+($index<track.total?', enacted':'')">
              @if($index<track.total){ {{track.name==='Fascist' && $index===track.total-1 && activePower()?icons[power]:'✓'}} } @else { {{icons[power] || ($index+1)}} }
            </span>
          }
        </div>
      </div>
    }
    <div class="foot">
      <span class="draw">Draw {{board().drawCount ?? '—'}}</span>
      <span class="tracker" [attr.aria-label]="'Failed elections '+board().failures+' of 3'">Fails
        @for(step of [1,2,3];track step){<i [class.full]="step<=board().failures"></i>}
      </span>
      <span class="pile"><em class="back" aria-hidden="true"></em>Discard {{board().discardCount ?? '—'}}</span>
    </div>
  `
})
export class PolicyBoard {
  board=input.required<TableBoard>();
  activePower=computed(()=>['Investigation','PolicyPeek','SpecialElection','Execution'].includes(this.board().phase));
  phase=computed(()=>this.board().phase.replace(/([a-z])([A-Z])/g,'$1 $2'));
  icons:Record<string,string>={Investigate:'◎',Peek:'◉',Appoint:'★',Execute:'×',Victory:'♛'};
  tracks=computed(()=>[
    {name:'Liberal',total:this.board().liberal,slots:['','','','','Victory']},
    {name:'Fascist',total:this.board().fascist,slots:powerSlots(this.board().seats.length)}
  ]);
}
