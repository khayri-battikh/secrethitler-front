import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController,provideHttpClientTesting} from '@angular/common/http/testing';
import {HubConnectionBuilder,HubConnection} from '@microsoft/signalr';
import {expect,it,vi,afterEach} from 'vitest';
import {Tv} from './tv';
import {Store} from './store';

function setup(){
  sessionStorage.clear();
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  return {http:TestBed.inject(HttpTestingController),tv:TestBed.runInInjectionContext(()=>new Tv())};
}
afterEach(()=>{sessionStorage.clear();vi.restoreAllMocks()});

it('shows only the public AI badge on the TV table, independent of seat names',()=>{
  const {http}=setup();
  const f=TestBed.createComponent(Tv);
  f.componentInstance.board.set({id:'g',version:1,round:1,phase:'Nomination',president:'0',candidate:null,
    government:null,election:null,liberal:0,fascist:0,failures:0,outcome:null,reason:null,
    seats:['Alex','Bot','Lee','Jo','Mae'].map((name,i)=>({id:String(i),name,alive:true,isAi:i===1,
      role:'SECRET_ROLE',hand:['PRIVATE_CARD']}))});
  f.detectChanges();
  const root:HTMLElement=f.nativeElement;
  expect(root.querySelectorAll('sh-seat .ai')).toHaveLength(1);
  expect(root.querySelector('[aria-label*="Bot, AI player"]')).toBeTruthy();
  expect(root.innerHTML).not.toMatch(/SECRET_ROLE|PRIVATE_CARD|Disconnected/);
  http.expectOne('/config.json').flush({api:'https://test.example'});
});

it('blocks display key and guest submissions before valid HTTPS configuration',async()=>{
  const {tv,http}=setup();
  const store=TestBed.inject(Store);
  await tv.pair('ASSEMBLY22','test');
  const loading=Promise.all([tv.ngOnInit(),store.init()]);
  for(const req of http.match('/config.json'))req.flush({api:'http://invalid'});
  await loading;
  await tv.pair('ASSEMBLY22','test');
  await store.login('Camille');
  http.verify();
});

it('recovers after initial hub failure, refreshes missed changes and stops after revocation',async()=>{
  const {tv,http}=setup();
  sessionStorage.setItem('tv','ASSEMBLY22');
  let tick!:()=>Promise<void>, reconnect!:()=>Promise<void>, disconnect!:()=>void;
  let changed!:(id:string,v:number)=>void;
  const hub={
    state:'Disconnected',
    start:vi.fn().mockRejectedValueOnce(Error()).mockImplementation(async()=>{hub.state='Connected'}),
    invoke:vi.fn().mockResolvedValue(undefined),stop:vi.fn(),
    on:(_:string,fn:typeof changed)=>changed=fn,onclose:()=>{},
    onreconnecting:(fn:typeof disconnect)=>disconnect=fn,
    onreconnected:(fn:typeof reconnect)=>reconnect=fn
  };
  vi.spyOn(HubConnectionBuilder.prototype,'build').mockReturnValue(hub as unknown as HubConnection);
  vi.spyOn(window,'setInterval').mockImplementation((fn:TimerHandler)=>{tick=fn as typeof tick;return 0});
  const path='https://test.example/api/display/ASSEMBLY22';
  const flush=(version:number)=>http.expectOne(path).flush({id:'g',version});
  const init=tv.ngOnInit();
  http.expectOne('/config.json').flush({api:'https://test.example'});
  await Promise.resolve();
  flush(1);await init;
  expect(tv.status()).toContain('Offline');
  const retry=tick();
  flush(2);
  await vi.waitFor(()=>expect(hub.invoke).toHaveBeenCalledTimes(1));
  flush(2);await retry;
  expect(tv.status()).toBe('Live');
  disconnect();
  const resync=reconnect();
  await Promise.resolve();
  flush(8);await resync;
  expect(tv.board()?.version).toBe(8);
  changed('g',9);
  const old=http.expectOne(path);
  changed('g',10);
  http.expectOne(path).flush(null,{status:403,statusText:'Forbidden'});
  await Promise.resolve();
  old.flush({id:'g',version:9});
  await Promise.resolve();
  expect(tv.board()).toBeUndefined();
  expect(hub.stop).toHaveBeenCalledTimes(1);
  expect(sessionStorage.getItem('tv')).toBeNull();
  http.verify();
});

it('sends one display pairing request while the first is pending',async()=>{
  const {tv,http}=setup();
  const init=tv.ngOnInit();
  http.expectOne('/config.json').flush({api:'https://test.example'});
  await init;
  const first=tv.pair('ASSEMBLY22','test');
  await tv.pair('ASSEMBLY22','test');
  const req=http.expectOne('https://test.example/api/display');
  expect(req.request.withCredentials).toBe(true);
  req.flush(null,{status:403,statusText:'Forbidden'});
  await first;
  expect(tv.pairing()).toBe(false);
  http.verify();
});
