import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController,provideHttpClientTesting} from '@angular/common/http/testing';
import {expect,it} from 'vitest';
import {SimulatorStore} from './store';

const api='https://localhost:7243/api/sim';
function setup(){
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),SimulatorStore]});
  const store=TestBed.inject(SimulatorStore);
  const http=TestBed.inject(HttpTestingController);
  const snapshot=(id:string,revision:number)=>({id:'lab',revision,me:{id},room:{id:'room'},
    game:{board:{id:'game',version:7},role:id,knowledge:id==='a'?{ally:'Fascist'}:{},investigations:id==='a'?{other:'Liberal'}:{},peek:id==='a'?['Liberal']:[],hand:id==='a'?['Liberal']:[]}});
  return {store,http,snapshot};
}

it('drops private state synchronously and rejects late responses after a seat change',async()=>{
  const {store,http,snapshot}=setup();
  Object.assign(store,{live:{}});
  const first=store.load();
  http.expectOne(api).flush(snapshot('a',1));
  await first;
  store.reveal.set(true);
  const old=store.load();
  const late=http.expectOne(api);
  const change=store.control('switch','b');
  expect(store.game()).toBeUndefined();
  expect(store.me()).toBeUndefined();
  expect(store.reveal()).toBe(false);
  const post=http.expectOne(api+'/control');
  expect(post.request.body).toEqual({id:'lab',revision:1,operation:'switch',target:'b'});
  post.flush(null);
  await Promise.resolve();
  http.expectOne(api).flush(snapshot('b',2));
  await change;
  late.flush(snapshot('a',1));
  await old;
  expect(store.game()?.role).toBe('b');
  expect(store.game()?.hand).toEqual([]);
  expect(store.game()?.knowledge).toEqual({});
  expect(store.game()?.investigations).toEqual({});
  expect(store.game()?.peek).toEqual([]);
  http.verify();
});

it('reloads by credentialed query only and clears expired sessions',async()=>{
  const {store,http,snapshot}=setup();
  const first=store.load();
  const query=http.expectOne(api);
  expect(query.request.withCredentials).toBe(true);
  query.flush(snapshot('b',2));
  await first;
  expect(store.me()?.id).toBe('b');
  const next=store.load();
  http.expectOne(api).flush(null,{status:401,statusText:'expired'});
  await next;
  expect(store.game()).toBeUndefined();
  expect(store.info()).toBeUndefined();
  http.verify();
});
