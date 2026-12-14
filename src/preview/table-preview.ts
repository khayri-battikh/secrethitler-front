import {Component,computed,signal} from '@angular/core';
import {GameTableComponent} from '../table/game-table';
import {TableBoard} from '../table/layout';
import {portrait} from '../lobby/portraits';

@Component({
 selector:'sh-app',
 imports:[GameTableComponent],
 styleUrl:'./table-preview.scss',
 template:`
 <div class="wrap">
   <nav><span>◆ &nbsp; ASSEMBLY</span><span>Table study · Mock data</span></nav>
   <div class="intro"><h1>The Assembly</h1>
   <div class="switch" aria-label="Player count" role="group">
     @for(n of [5,6,7,8,9,10];track n){
       <button [attr.aria-label]="n+' players'" [attr.aria-pressed]="n===size()" (click)="resize(n)">{{n}}</button>
     }
   </div></div>
   <sh-game-table [board]="board()" [viewer]="viewer()" host="0" [targets]="eligible()"
     [selected]="selected()" (choose)="selected.set($event)">
     <span aria-live="polite">{{selected() ? 'Selected · '+board().seats[+selected()].name : 'Choose an eligible seat'}}</span>
   </sh-game-table>
   <details><summary>Table settings</summary>
   <div class="controls">
   @for(field of people;track field.label){
    <label>{{field.label}}
    <select [value]="field.value()" (change)="change(field.value,person.value)" #person>
      @for(s of board().seats;track s.id){<option [value]="s.id" [selected]="field.value()===s.id">{{s.name}}</option>}
    </select></label>
   }
   @for(field of counters;track field.label){
    <label>{{field.label}} · {{field.value()}}
    <input type="range" min="0" [max]="field.max" [value]="field.value()" #step
      (input)="field.value.set(+step.value)"></label>
   }
   <label><input type="checkbox" [checked]="stress()" (change)="toggle()"> Long name, offline & eliminated</label>
   </div></details>
 </div>`
})
export class TablePreview {
 names=['Camille','Oscar','Nora','Jules','Lina','Albert','Mira','Rose','Ari','Felix'];
 size=signal(7);
 viewer=signal('0');
 president=signal('2');
 chancellor=signal('4');
 selected=signal('');
 stress=signal(false);
 liberal=signal(2);
 fascist=signal(1);
 failures=signal(1);
 people=[{label:'Viewer',value:this.viewer},{label:'President',value:this.president},{label:'Chancellor',value:this.chancellor}];
 counters=[{label:'Liberal',value:this.liberal,max:5},{label:'Fascist',value:this.fascist,max:6},{label:'Failed elections',value:this.failures,max:3}];
 board=computed<TableBoard>(()=>({
   id:'preview',version:0,round:5,phase:'ChancellorDecision',president:this.president(),candidate:null,
   government:{chancellorId:this.chancellor()},election:null,liberal:this.liberal(),fascist:this.fascist(),
   failures:this.failures(),outcome:null,reason:null,
   seats:this.names.slice(0,this.size()).map((name,i)=>({name:this.stress()&&i===1?'Alexandrine de Villiers':name,
     id:String(i),portrait:i===8?undefined:portrait(i),alive:!this.stress()||i!==3,connected:!this.stress()||i!==1}))
 }));
 eligible=computed(()=>this.board().seats.filter(s=>s.alive&&s.id!==this.viewer()).map(s=>s.id));
 resize(n:number){
   this.size.set(n);this.viewer.set('0');this.president.set('2');this.chancellor.set('4');this.selected.set('');
 }
 toggle(){this.stress.update(v=>!v);this.selected.set('')}
 change(field:typeof this.viewer,id:string){
   const old=field();
   field.set(id);
   if(this.president()===this.chancellor()) (field===this.president?this.chancellor:this.president).set(old);
   this.selected.set('');
 }
}
