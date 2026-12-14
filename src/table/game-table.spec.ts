import {TestBed} from '@angular/core/testing';
import {describe,expect,it} from 'vitest';
import {positionSeats,powerSlots,TableBoard} from './layout';
import {GameTableComponent} from './game-table';

describe('Table layout',()=>{
  for(let n=5;n<=10;n++){
    it('rotates every viewer clockwise at '+n+' seats',()=>{
      const players=Array.from({length:n},(_,i)=>({id:String(i),name:'Guest',alive:true}));
      for(const viewer of players){
        const seats=positionSeats(players,viewer.id);
        expect(seats.map(p=>p.seat.id)).toEqual(Array.from({length:n},(_,i)=>String(i)));
        const start=+viewer.id;
        expect(seats[start]).toMatchObject({x:50,y:91});
        for(let i=0;i<n;i++){
          const a=seats[i],b=seats[(i+1)%n];
          expect((a.x-50)*(b.y-50)-(a.y-50)*(b.x-50)).toBeGreaterThan(0);
        }
      }
    });
    it('prints the executive slots for '+n,()=>{
      const first=n<7?['','','Peek']:n<9?['','Investigate','Appoint']:['Investigate','Investigate','Appoint'];
      expect(powerSlots(n)).toEqual([...first,'Execute','Execute','Victory']);
    });
  }
});
function fixture(){
  const view=TestBed.createComponent(GameTableComponent);
  const board:TableBoard={
    id:'test',version:1,round:2,phase:'PresidentDiscard',president:'0',candidate:null,
    government:{chancellorId:'1'},election:null,liberal:2,fascist:1,failures:2,outcome:null,reason:null,
    seats:['Ada','Alex','Jess','Max','Pat'].map((name,i)=>({id:String(i),name,alive:i!==3,connected:i!==2,
      role:'SECRET_ROLE'}))
  };
  Object.assign(board,{hand:['PRIVATE_CARD'],drawPile:['HIDDEN_DECK'],ballots:['HIDDEN_VOTE']});
  view.componentRef.setInput('board',board);
  view.componentRef.setInput('viewer','0');
  view.componentRef.setInput('host','0');
  view.componentRef.setInput('targets',['2','3']);
  view.componentRef.setInput('selected','2');
  view.detectChanges();
  const root:HTMLElement=view.nativeElement;
  return {view,root};
}
it('renders public offices and presence without private fields',()=>{
  const {root}=fixture();
  expect(root.innerHTML).not.toMatch(/SECRET_ROLE|PRIVATE_CARD|HIDDEN_DECK|HIDDEN_VOTE/);
  expect(root.textContent).toContain('You · Host · President');
  expect(root.textContent).toContain('Chancellor');
  expect(root.querySelector('[aria-label*="Disconnected"]')).toBeTruthy();
  expect(root.querySelector('[aria-label*="Eliminated"]')).toBeTruthy();
});
it('limits both target controls to eligible living players',()=>{
  const {view,root}=fixture();
  const chosen:string[]=[];
  view.componentInstance.choose.subscribe(id=>chosen.push(id));
  expect(root.querySelectorAll('button')).toHaveLength(1);
  root.querySelector<HTMLButtonElement>('button[aria-pressed=true]')!.click();
  const select=root.querySelector('select')!;
  expect(select.options.length).toBe(2);
  select.value='2';
  select.dispatchEvent(new Event('change'));
  expect(chosen).toEqual(['2','2']);
});
it('renders track progress, power labels, election failures and unavailable counts',()=>{
  const {root}=fixture();
  expect(root.querySelectorAll('.track .cards span')).toHaveLength(11);
  expect(root.querySelectorAll('.red .filled')).toHaveLength(1);
  expect(root.querySelectorAll('.track:not(.red) .filled')).toHaveLength(2);
  expect(root.querySelectorAll('.full')).toHaveLength(2);
  expect(root.querySelector('[title="Peek"]')).toBeTruthy();
  expect(root.textContent).toContain('Draw —');
  expect(root.textContent).toContain('Discard —');
});
