import {Component,inject} from '@angular/core';
import {Store} from './store';

@Component({selector:'sh-app',templateUrl:'./app.html'})
export class App {
  s=inject(Store);
  ngOnInit(){void this.s.init();}
}
