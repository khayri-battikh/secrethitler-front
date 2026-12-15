import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting,HttpTestingController} from '@angular/common/http/testing';
import {expect,it,vi} from 'vitest';
import {Tv} from '../tv';
import {Board} from '../store';
import {marker,TableMotion,transitions} from './motion';

const board:Board={id:'match',version:8,phase:'Voting',round:2,president:'0',candidate:'2',
  government:null,election:null,liberal:1,fascist:2,failures:1,reason:null,outcome:null,
  seats:Array.from({length:10},(_,i)=>({id:String(i),name:'Guest '+i,alive:true}))};

it('renders snapshots without replay on first load, stale versions, gaps and new matches',()=>{
  const now=marker(board);
  expect(transitions(undefined,now)).toEqual([]);
  for(const version of [6,8,10]){
    expect(transitions(now,{...now,version,president:'1'})).toEqual([]);
  }
  expect(transitions(now,{...now,id:'new',version:9,president:'1'})).toEqual([]);
});

it('cues only the changed track, office and phase on a committed action',()=>{
  const before=marker({...board,phase:'ChancellorDecision'});
  const next={...before,version:9,phase:'SpecialElection',fascist:3,failures:0};
  expect(transitions(before,next)).toEqual(['.tracker','.red .latest','.phase','.back']);
  expect(transitions(next,{...next,version:10,president:'4',phase:'Nomination'}))
    .toContain('.presiding .badge');
  expect(transitions(marker(board),{...next,phase:'PresidentDiscard'})).toContain('sh-policy button');
});

it('suppresses reduced motion and cancels superseded animations',()=>{
  const root=document.createElement('div');
  root.innerHTML='<div class="phase"></div>';
  const cancel=vi.fn(),animate=vi.fn(()=>({cancel}));
  Object.assign(root.firstChild!,{animate});
  const motion=new TableMotion();
  let reduce=true;
  vi.stubGlobal('matchMedia',()=>({matches:reduce}));
  try{
    motion.render(root,board,true);
    motion.render(root,{...board,version:9,phase:'PresidentDiscard'},true);
    expect(animate).not.toHaveBeenCalled();
    reduce=false;
    const updated={...board,version:10,phase:'ChancellorDecision'};
    motion.render(root,updated,true);
    motion.render(root,updated,true);
    expect(animate).toHaveBeenCalledTimes(1);
    motion.render(root,updated,false);
    motion.render(root,{...updated,version:11,phase:'Execution'},true);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(animate).toHaveBeenCalledTimes(1);
  }finally{vi.unstubAllGlobals()}
});

it('TV renders a read-only ten-seat public table and no unauthorized fields',()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  const f=TestBed.createComponent(Tv);
  f.componentInstance.board.set(Object.assign({},board,{role:'SECRET',hand:['SECRET'],investigations:{a:'SECRET'}}));
  f.detectChanges();
  const root:HTMLElement=f.nativeElement;
  expect(root.querySelectorAll('sh-seat')).toHaveLength(10);
  expect(root.querySelectorAll('.cards span')).toHaveLength(11);
  expect(root.querySelector('sh-game-table button,sh-policy,dialog')).toBeNull();
  expect(root.textContent).not.toContain('SECRET');
  expect(root.textContent).not.toContain('Last election');
  TestBed.inject(HttpTestingController).expectOne('/config.json').flush({api:'http://invalid'});
});
