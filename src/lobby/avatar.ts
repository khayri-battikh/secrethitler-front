import {Component,computed,inject,input,signal} from '@angular/core';
import {Store} from '../store';
import {portrait,alexPortrait} from './portraits';

export const gallery = ['Clara','René','Margot','Louis','Hélène'].map((name,id)=>({name,id:String(id),src:portrait(id)}));

export function randomPortrait(current:string){
  const choices=gallery.filter(item=>item.id!==current);
  return choices[Math.floor(Math.random()*choices.length)].id;
}

export function validName(value:string){
  const name=value.trim().normalize('NFKC');
  return value.length<=128 && !/\p{Cc}/u.test(value) && Array.from(name).length<=24 &&
    /^[ _'’-]*[\p{L}\p{Nd}][\p{L}\p{Nd}\p{Mn}\p{Mc} _'’-]*$/u.test(name);
}

@Component({
  selector:'sh-avatar',
  template:`
    @if(source() && failed()!==source()){
      <img [src]="source()" crossorigin="use-credentials" alt="" (error)="failed.set(source())">
    } @else {<span aria-hidden="true">{{initials()}}</span>}
  `,
  styles:[`
    :host{display:inline-grid;place-items:center;vertical-align:middle;border-radius:50%;
      width:var(--size,52px);height:var(--size,52px);flex:none;overflow:hidden;
      background:#153b39;color:#fff4d8;box-shadow:0 0 0 2px #d8b472;font:bold 1rem Georgia}
    img{width:100%;height:100%;object-fit:cover}
  `]
})
export class Avatar {
  private store=inject(Store);
  name=input.required<string>();
  avatar=input<string|null>();
  ai=input(false);
  failed=signal('');
  initials=computed(()=>this.name().trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase()||'?');
  source=computed(()=>{
    if(this.ai())return alexPortrait;
    const id=this.avatar();
    return gallery.find(p=>p.id===id)?.src || (id && /^[a-f0-9]{32}$/.test(id)?this.store.thumbnail(id):'');
  });
}
