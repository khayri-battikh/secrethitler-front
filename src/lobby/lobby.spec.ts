import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController,provideHttpClientTesting} from '@angular/common/http/testing';
import {it,expect,beforeEach,vi} from 'vitest';
import {Avatar,gallery,randomPortrait,validName} from './avatar';
import {Entry} from './entry';
import {Lobby} from './lobby';
import {RoomCardComponent} from './room-card';
import {Room,Store} from '../store';

const me={id:'a',nickname:'Camille',avatar:'2'};
const room:Room={id:'room',hostId:'a',status:0,version:1,gameId:null,code:'ASSEMBLY22',canStart:false,
  members:[{...me,ready:false}]};
beforeEach(()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  sessionStorage.clear();
});
it('validates names and randomizes among distinct local portraits',()=>{
  expect(['Zoë','李','O’Brien','Álex 2'].every(validName)).toBe(true);
  expect(['','-','<Ada>','A'.repeat(25),'\nAda'].some(validName)).toBe(false);
  for(const p of gallery){
    const next=randomPortrait(p.id);
    expect(next).not.toBe(p.id);
    expect(gallery.some(g=>g.id===next)).toBe(true);
  }
});
it('cycles through the five guest portraits without offering the server seat',()=>{
  const f=TestBed.createComponent(Entry);
  f.detectChanges();
  const buttons=f.nativeElement.querySelectorAll('.carousel button');
  buttons[0].click();
  expect(f.componentInstance.choice()).toBe('4');
  buttons[1].click();
  expect(f.componentInstance.choice()).toBe('0');
  expect(gallery).toHaveLength(5);
  expect(gallery.every(p=>p.src.startsWith('data:image/webp'))).toBe(true);
});
it('binds selected portrait to session and upload to the guest cookie',async()=>{
  const f=TestBed.createComponent(Entry);
  f.detectChanges();
  f.nativeElement.querySelectorAll('.gallery button')[2].click();
  f.detectChanges();
  expect(f.componentInstance.choice()).toBe('2');
  const http=TestBed.inject(HttpTestingController);
  const s=TestBed.inject(Store);
  const file=new File(['test'],'avatar.png',{type:'image/png'});
  Object.assign(s,{api:'https://test.example'});
  const login=s.login('Camille','2',file);
  const request=http.expectOne('https://test.example/api/session');
  expect(request.request.body).toEqual({nickname:'Camille',portrait:2});
  request.flush(me);
  await Promise.resolve();
  const upload=http.expectOne('https://test.example/api/session/avatar');
  expect(upload.request.withCredentials).toBe(true);
  expect(upload.request.body).toBe(file);
  upload.flush({...me,avatar:'f'.repeat(32)});
  await login;
  expect(s.me()?.avatar).toBe('f'.repeat(32));
});
it('falls back to initials on failure and refuses remote portraits',()=>{
  const f=TestBed.createComponent(Avatar);
  f.componentRef.setInput('name','Anna Hill');
  f.componentRef.setInput('avatar','https://invalid');
  f.detectChanges();
  expect(f.nativeElement.textContent.trim()).toBe('AH');
  f.componentRef.setInput('avatar','1');
  f.detectChanges();
  f.nativeElement.querySelector('img').dispatchEvent(new Event('error'));
  f.detectChanges();
  expect(f.nativeElement.textContent.trim()).toBe('AH');
});
it('restricts invitation visibility and renders all lifecycle labels',()=>{
  const f=TestBed.createComponent(RoomCardComponent);
  f.componentRef.setInput('viewer','outsider');
  f.componentRef.setInput('room',room);
  f.componentRef.setInput('action','Ready up');
  f.detectChanges();
  expect(f.nativeElement.textContent).not.toContain(room.code);
  f.componentRef.setInput('viewer','a');
  ['Waiting','In progress','Completed'].forEach((label,status)=>{
    f.componentRef.setInput('room',{...room,status});f.detectChanges();
    expect(f.nativeElement.textContent).toContain(label);
    expect(f.nativeElement.textContent).toContain(room.code);
  });
});
it('reflects roster updates, capacity and server-authorized host controls',()=>{
  const s=TestBed.inject(Store);
  s.me.set(me);s.room.set(room);
  const f=TestBed.createComponent(Lobby);
  f.detectChanges();
  const start=()=>f.nativeElement.querySelector('.roster .solid');
  expect(start().disabled).toBe(true);
  expect(f.nativeElement.querySelectorAll('i')).toHaveLength(9);
  const members=Array.from({length:10},(_,i)=>({nickname:'Person '+i,id:i===0?'a':String(i),ready:true}));
  s.room.set({...room,members,canStart:true});f.detectChanges();
  expect(start().disabled).toBe(false);
  expect(f.nativeElement.querySelectorAll('.member')).toHaveLength(10);
  expect(f.nativeElement.querySelectorAll('i')).toHaveLength(0);
  s.me.set(members[1]);f.detectChanges();
  expect(start()).toBeNull();
  expect(f.nativeElement.textContent).not.toContain('Spectate');
});
it('offers Alex only to an authorized waiting host and manages AI without host transfer',()=>{
  const s=TestBed.inject(Store);
  const send=vi.spyOn(s,'lobby').mockResolvedValue();
  s.me.set(me);
  const f=TestBed.createComponent(Lobby);
  const root:HTMLElement=f.nativeElement;
  const show=(state:Room)=>{s.room.set(state);f.detectChanges();return root.querySelector<HTMLButtonElement>('.alex button')};
  expect(show(room)).toBeNull();
  expect(show({...room,status:1,canAddAlex:true})).toBeNull();
  const eligible={...room,canAddAlex:true};
  s.me.set({id:'b',nickname:'Guest'});
  expect(show(eligible)).toBeNull();
  s.me.set(me);
  show(eligible)!.click();
  expect(send).toHaveBeenCalledWith('add-alex');
  const alex={id:'b',nickname:'Alex',ready:true};
  expect(show({...room,canAddAlex:false,members:[...room.members,alex]})).toBeNull();
  expect(root.textContent).toContain('Make host');
  expect(root.querySelector('.member:last-of-type .person em')).toBeNull();
  const added={...room,canAddAlex:false,members:[...room.members,{...alex,isAi:true}]};
  expect(show(added)).toBeNull();
  expect(root.textContent).not.toContain('Make host');
  expect(root.querySelectorAll('.member')[1].textContent).toMatch(/Alex.*AI.*Ready/s);
  root.querySelector<HTMLButtonElement>('details button')!.click();
  expect(send).toHaveBeenLastCalledWith('remove',{target:'b'});
  s.me.set({id:'b',nickname:'Guest'});
  show(added);
  expect(root.querySelector('details')).toBeNull();
});

it('refreshes roster and avatar on reconnect without accepting an older version',async()=>{
  const s=TestBed.inject(Store);
  const http=TestBed.inject(HttpTestingController);
  s.me.set(me);
  Object.assign(s,{code:room.code});
  for(const version of [3,2]){
    const pending=s.sync();
    const req=http.expectOne('/api/rooms/'+room.code);
    expect(req.request.withCredentials).toBe(true);
    req.flush({...room,version});
    await pending;
    expect(s.room()?.version).toBe(3);
    expect(s.room()?.members[0].avatar).toBe('2');
  }
});
