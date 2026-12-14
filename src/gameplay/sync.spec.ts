import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController,provideHttpClientTesting} from '@angular/common/http/testing';
import {HubConnectionBuilder,HubConnection} from '@microsoft/signalr';
import {expect,it,vi} from 'vitest';
import {Store} from '../store';

it('ignores stale notices and fetches a full private view on new versions and reconnect',async()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  const s=TestBed.inject(Store);
  const http=TestBed.inject(HttpTestingController);
  const code='ASSEMBLY22',path='/api/rooms/'+code;
  Object.assign(s,{code,api:'https://test.example'});
  const room={code,id:'room',version:7,gameId:'game',presenceVersion:3,members:[]};
  const calls=new Map<string,(id:string,version:number)=>void>();
  let reconnecting!:()=>void,reconnected!:()=>void;
  const invoke=vi.fn().mockResolvedValue(undefined);
  const hub={
    state:'Connected',invoke,start:async()=>{},
    on:(name:string,handler:(id:string,version:number)=>void)=>calls.set(name,handler),
    onreconnecting:(fn:()=>void)=>reconnecting=fn,
    onreconnected:(fn:()=>void)=>reconnected=fn,onclose:()=>{}
  };
  const mock=vi.spyOn(HubConnectionBuilder.prototype,'build').mockReturnValue(hub as unknown as HubConnection);
  async function snapshot(version:number,subscribe=false){
    await Promise.resolve();
    http.expectOne('https://test.example'+path).flush(room);
    await Promise.resolve();
    if(subscribe){
      await Promise.resolve();
      http.expectOne('https://test.example'+path).flush(room);
      await Promise.resolve();
    }
    const query=http.expectOne('https://test.example'+path+'/game');
    expect(query.request.withCredentials).toBe(true);
    query.flush({board:{id:'game',version},hand:[],actions:[],targets:[]});
    await Promise.resolve();
    expect(s.board()?.version).toBe(version);
  }
  try{
    const initial=s.connect();
    await snapshot(2,true);await initial;
    for(const n of [1,2])calls.get('Changed')!('game',n);
    calls.get('PresenceChanged')!('room',3);
    http.verify();
    calls.get('Changed')!('game',4);
    await snapshot(4);
    reconnecting();expect(s.connection()).toBe('Reconnecting');
    reconnected();await snapshot(9,true);
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(invoke).toHaveBeenCalledWith('Subscribe',code);
    http.verify();
  }finally{mock.mockRestore()}
});
