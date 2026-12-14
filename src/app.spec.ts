import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {describe,it,expect,vi} from 'vitest';
import {Store,newer} from './store';
import {App} from './app';

describe('Assembly',()=>{
  it('ignores stale, duplicate and foreign updates',()=>{
    const r={id:'a',version:4};
    expect([3,4,5].map(v=>newer('a',v,r))).toEqual([false,false,true]);
    expect(newer('b',9,r)).toBe(false);
  });
  it('keeps the role hidden until requested',()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient()]});
    const s=TestBed.inject(Store);
    vi.spyOn(s,'init').mockResolvedValue();
    s.me.set({id:'a',nickname:'Ada'});
    s.game.set({role:'Hitler',board:{id:'g',seats:[],liberal:0,fascist:0,
      failures:0,version:0,round:1,phase:'Nomination',president:'a',candidate:null,
      government:null,election:null,outcome:null,reason:null},
      peek:[],actions:[],targets:[],knowledge:{},investigations:{},hand:[]});
    const f=TestBed.createComponent(App); f.detectChanges();
    expect(f.nativeElement.querySelector('h3')).toBeNull();
    s.reveal.set(true); f.detectChanges();
    expect(f.nativeElement.querySelector('h3').textContent).toBe('Hitler');
  });
});
