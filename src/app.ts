import {Component,inject} from '@angular/core';
import {Entry} from './lobby/entry';
import {Lobby} from './lobby/lobby';
import {Tv} from './tv';
import {Store} from './store';

@Component({imports:[Tv,Entry,Lobby],selector:'sh-app',templateUrl:'./app.html'})
export class App {
  s=inject(Store);
  tv=location.hash==='#tv';
  ngOnInit(){if(!this.tv)void this.s.init();}
}
