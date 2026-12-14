import {isDevMode} from '@angular/core';
import {provideHttpClient} from '@angular/common/http';
import {bootstrapApplication} from '@angular/platform-browser';

if(isDevMode() && location.origin==='https://localhost:4300' && window.top===window){
  import('./simulator/lab').then(({Lab})=>bootstrapApplication(Lab,{providers:[provideHttpClient()]}));
}
