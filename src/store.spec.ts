import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting,HttpTestingController} from '@angular/common/http/testing';
import {it,expect} from 'vitest';
import {Store} from './store';

it('replays the same Alex request and refreshes the room after a removal conflict',async()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  const store=TestBed.inject(Store),http=TestBed.inject(HttpTestingController);
  const code='ASSEMBLY22',api='https://test.example',path=api+'/api/rooms/'+code;
  Object.assign(store,{api,code});
  const room={code,id:'r',version:4,status:0,gameId:null,hostId:'a',canStart:false,canAddAlex:true,
    members:[{id:'a',nickname:'Host',ready:false}]};
  store.room.set(room);
  const add=store.lobby('add-alex');
  const req=http.expectOne(path+'/add-alex');
  expect(req.request.withCredentials).toBe(true);
  expect(req.request.body).toEqual({commandId:expect.any(String),version:4});
  req.error(new ProgressEvent('network'));
  await add;
  const retry=store.retry();
  const replay=http.expectOne(path+'/add-alex');
  expect(replay.request.body).toEqual(req.request.body);
  replay.flush({code});
  await Promise.resolve();await Promise.resolve();
  http.expectOne(path).flush({...room,version:5,canAddAlex:false,
    members:[...room.members,{id:'b',nickname:'Alex',isAi:true,ready:true}]});
  await retry;
  expect(store.room()?.members[1].isAi).toBe(true);
  const remove=store.lobby('remove',{target:'b'});
  const removal=http.expectOne(path+'/remove');
  expect(removal.request.body).toEqual({commandId:expect.any(String),version:5,target:'b'});
  removal.flush({}, {status:409,statusText:'Conflict'});
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  http.expectOne(path).flush({...room,version:6});
  await remove;
  expect(store.room()?.canAddAlex).toBe(true);
  expect(store.error()).toContain('table changed');
  http.verify();
});

it('resumes with credentials and sends no actor or secret fields on create',async()=>{
  sessionStorage.clear();
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  const http=TestBed.inject(HttpTestingController);
  const store=TestBed.inject(Store);
  const loading=store.init();
  http.expectOne('/config.json').flush({api:'https://test.example'});
  await Promise.resolve();
  const bootstrap=http.expectOne('https://test.example/api/session');
  expect(bootstrap.request.withCredentials).toBe(true);
  bootstrap.flush({id:'1',nickname:'Guest'});
  await loading;
  const creating=store.lobby('create');
  const req=http.expectOne('https://test.example/api/rooms');
  expect(req.request.withCredentials).toBe(true);
  expect(Object.keys(JSON.parse(JSON.stringify(req.request.body)))).toEqual(['commandId']);
  const command=req.request.body.commandId;
  req.error(new ProgressEvent('network'));
  await creating;
  const retry=store.retry();
  const replay=http.expectOne('https://test.example/api/rooms');
  expect(replay.request.body.commandId).toBe(command);
  replay.flush({}, {status:400,statusText:'Invalid'});
  await retry;
  http.verify();
});

for(const status of [401,403,404]){
  it('clears private state and stale room after a disposable reset '+status,async()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const http=TestBed.inject(HttpTestingController);
    const s=TestBed.inject(Store);
    sessionStorage.setItem('room','ASSEMBLY22');
    s.reveal.set(true);
    const loading=s.init();
    http.expectOne('/config.json').flush({api:'https://test.example',disposable:true});
    await Promise.resolve();
    const guest=http.expectOne('https://test.example/api/session');
    if(status===401)guest.flush(null,{status,statusText:'Expired'});
    else{
      guest.flush({id:'a',nickname:'A'});
      await Promise.resolve();
      http.expectOne('https://test.example/api/rooms/ASSEMBLY22').flush(null,{status,statusText:'Forbidden'});
    }
    await loading;
    expect(s.error()).toContain('reset');
    expect(sessionStorage.getItem('room')).toBeNull();
    expect(s.reveal()).toBe(false);
    expect(s.game()).toBeUndefined();
    expect(s.busy()).toBe(false);
    http.verify();
  });
}

it('retries cold bootstrap on request and distinguishes an expired beta invitation',async()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  const http=TestBed.inject(HttpTestingController);
  const s=TestBed.inject(Store);
  const bootstrap=async()=>{
    http.expectOne('/config.json').flush({api:'https://test.example',disposable:true});
    await Promise.resolve();
    return http.expectOne('https://test.example/api/session');
  };
  const loading=s.init();
  (await bootstrap()).flush(null,{status:503,statusText:'Unavailable'});
  await loading;
  expect(s.error()).toContain('waking');
  const retry=s.retry();
  (await bootstrap()).flush({error:'BetaExpired'},{status:401,statusText:'Unauthorized'});
  await retry;
  expect(s.inviteExpired()).toBe(true);
  http.verify();
});
