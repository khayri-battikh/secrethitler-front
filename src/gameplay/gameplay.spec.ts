import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting,HttpTestingController} from '@angular/common/http/testing';
import {it,expect,vi} from 'vitest';
import {Store} from '../store';
import {Gameplay} from './gameplay';

function setup(actions:string[],phase='Nomination'){
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  const s=TestBed.inject(Store);
  Object.assign(s,{api:'https://test.example',code:'ASSEMBLY22'});
  s.me.set({id:'a',nickname:'A'});
  s.game.set({board:{id:'g',version:1,round:2,phase,president:'a',candidate:null,
    government:{chancellorId:'b'},liberal:1,fascist:2,failures:1,election:null,reason:null,outcome:null,
    seats:['a','b','c','d','e'].map(id=>({id,name:'Player '+id,alive:true}))},
    role:'Fascist',knowledge:{c:'Hitler'},investigations:{},peek:[],hand:[],actions,targets:['b']});
  const f=TestBed.createComponent(Gameplay);
  f.detectChanges();
  const root:HTMLElement=f.nativeElement;
  const click=(label:string)=>{
    const button=Array.from(root.querySelectorAll('button')).find(b=>b.textContent?.includes(label));
    expect(button).toBeTruthy();button!.click();f.detectChanges();
  };
  const seat=(i:number)=>{root.querySelectorAll<HTMLButtonElement>('sh-seat button')[i].click();f.detectChanges()};
  return {s,f,root,click,seat};
}

it('marks a server seat without leaking its role or showing disconnected presence',()=>{
  const {s,f,root,seat}=setup([]);
  s.room.set({id:'room',hostId:'a',status:1,version:5,gameId:'g',code:'ASSEMBLY22',canStart:false,
    members:[{id:'c',nickname:'Player c',isAi:true,connected:false,ready:true},
      {id:'b',nickname:'Player b',connected:false,ready:true}]});
  f.detectChanges();
  const players=root.querySelectorAll('sh-seat');
  expect(players[2].querySelector('.ai')?.textContent).toBe('AI');
  expect(players[2].querySelector('i')).toBeNull();
  expect(players[1].querySelector('i.off')).toBeTruthy();
  seat(2);
  const profile=root.querySelector('dialog')!.textContent;
  expect(profile).toContain('Player c · AI');
  expect(profile).not.toMatch(/Disconnected|Hitler/);
});

it('keeps projected knowledge out of public profiles and closes the briefing',()=>{
  const {root,click,seat}=setup([]);
  seat(2);
  expect(root.querySelector('dialog')!.textContent).not.toContain('Hitler');
  click('Close');seat(0);
  expect(root.querySelector('dialog')!.textContent).toContain('Hitler');
  expect(root.querySelector('dialog p')!.textContent).toContain('Player c');
  click('Close');expect(root.textContent).not.toContain('Hitler');
});

for(const action of ['nominate','investigate','appoint','execute']){
  it('requires an eligible seat and explicit confirmation for '+action,()=>{
    const {root,s,seat,click}=setup([action]);
    const move=vi.spyOn(s,'move').mockResolvedValue();
    seat(2);expect(root.textContent).not.toContain('Confirm');click('Close');
    seat(1);expect(move).not.toHaveBeenCalled();click('Confirm');
    expect(move).toHaveBeenCalledWith(action,{target:'b'});
  });
}

it('sends a single private vote with stable command identity on retry',async()=>{
  const {s,click,root}=setup(['vote'],'Voting');
  const http=TestBed.inject(HttpTestingController);
  click('Ja');click('Nein');
  const req=http.expectOne('https://test.example/api/rooms/ASSEMBLY22/game/vote');
  expect(req.request.body.yes).toBe(true);
  expect(req.request.withCredentials).toBe(true);
  req.error(new ProgressEvent('offline'));
  await vi.waitFor(()=>expect(s.busy()).toBe(false));
  const pending=s.retry();
  const retry=http.expectOne('https://test.example/api/rooms/ASSEMBLY22/game/vote');
  expect(retry.request.body).toEqual(req.request.body);
  retry.flush({}, {status:400,statusText:'Invalid'});
  await pending;
  expect(root.textContent).not.toContain(req.request.body.commandId);
  http.verify();
});

for(const action of ['discard','enact']){
  it('renders only the private '+action+' hand and confirms a zero-based index',()=>{
    const {s,f,click,root}=setup([action]);
    const move=vi.spyOn(s,'move').mockResolvedValue();
    const hand=action==='discard'?['Fascist','Liberal','Liberal']:['Fascist','Liberal'];
    s.game.update(g=>({...g!,hand}));f.detectChanges();
    expect(root.querySelectorAll('sh-policy')).toHaveLength(hand.length);
    click('Policy 2');expect(move).not.toHaveBeenCalled();click('Confirm');
    expect(move).toHaveBeenCalledWith(action,{index:1});
  });
}
it('guards veto controls with server capabilities',()=>{
  const {s,f,click,root}=setup(['enact']);
  const move=vi.spyOn(s,'move').mockResolvedValue();
  expect(root.textContent).not.toContain('Request veto');
  s.game.update(g=>({...g!,actions:['enact','veto']}));f.detectChanges();click('Request veto');
  expect(move).toHaveBeenCalledWith('veto');
  s.game.update(g=>({...g!,actions:['respond']}));f.detectChanges();
  click('Accept veto');click('Reject veto');
  expect(move).toHaveBeenCalledWith('respond',{yes:true});
  expect(move).toHaveBeenCalledWith('respond',{yes:false});
});
it('shows private reports only in a dedicated dialog',async()=>{
  const {s,f,root,click}=setup(['peek']);
  vi.spyOn(s,'move').mockImplementation(async()=>s.game.update(g=>({...g!,actions:[],peek:['Liberal','Fascist','Liberal'],investigations:{d:'Fascist'}})));
  click('Peek at');await f.whenStable();f.detectChanges();
  expect(root.querySelectorAll('dialog li')).toHaveLength(3);
  expect(root.querySelector('dialog')!.textContent).toContain('Player d · Fascist party');
  click('Close');expect(root.textContent).not.toContain('Fascist party');
});
it('keeps final table and uses only explicitly provided roles',()=>{
  const {s,f,root}=setup([]);
  s.game.update(g=>({...g!,board:{...g!.board,phase:'Finished',outcome:'LiberalVictory'}}));
  f.detectChanges();
  expect(root.querySelector('dialog')!.textContent).toContain('Liberal victory');
  expect(root.querySelector('dialog')!.textContent).not.toContain('Player b');
  expect(root.querySelector('sh-game-table')).toBeTruthy();
});

it('conceals the role card when the document becomes hidden',()=>{
  const {root,click,f,s}=setup([]);
  click('Private briefing');
  expect(root.querySelector('.identity')).toBeTruthy();
  const hidden=vi.spyOn(document,'hidden','get').mockReturnValue(true);
  try{
    document.dispatchEvent(new Event('visibilitychange'));
    f.detectChanges();
    expect(s.reveal()).toBe(false);
    expect(root.querySelector('dialog')).toBeNull();
  }finally{hidden.mockRestore()}
});

it('returns keyboard focus to the private briefing opener on dismissal',()=>{
  const {root,click}=setup([]);
  const opener=root.querySelector<HTMLButtonElement>('.strip button')!;
  opener.focus();
  click('Private briefing');
  root.querySelector<HTMLButtonElement>('dialog button')!.focus();
  click('Close');
  expect(document.activeElement).toBe(opener);
});
