import {Component,input} from '@angular/core';

@Component({
  selector:'sh-role-seal',
  styles:[`:host,svg{display:block;width:100%;height:100%}`],
  template:`
    <svg viewBox="0 0 80 80" aria-hidden="true" fill="#ffedbf">
      <circle cx="40" cy="40" r="40" [attr.fill]="role()==='Liberal'?'#174b70':role()==='Hitler'?'#351723':'#922e28'"/>
      <circle cx="40" cy="40" r="35" stroke="#e9b860" stroke-width="2" fill="none"/>
      @switch(role()){
        @case('Liberal'){
          <path d="M37 43C17 32 41 21 37 10Q50 17 45 29L52 22Q58 39 42 43Q47 37 40 30Q33 38 37 43M26 45H54L49 51H31ZM34 53H46L43 68H37Z"/>
          <path stroke="#e9b860" stroke-width="3" d="M24 24L19 19M21 36L12 34M58 34L67 31M54 21L59 16"/>
        }
        @case('Fascist'){
          <path d="M10 24L33 30L40 40L46 29L70 23L66 33L50 37L65 36L59 44L49 43L55 50L48 52L44 46L50 63L40 59L30 63L36 46L32 52L25 50L31 43L21 44L15 36L30 37L14 33ZM35 26L37 19L46 18L51 23L44 23L40 34Z"/>
        }
        @case('Hitler'){
          <path d="M13 60L30 52L40 65L50 52L67 60Q40 82 13 60M23 30Q20 11 40 11Q60 11 57 30L55 43L46 55H34L25 43Z"/>
          <path fill="#351723" d="M21 31Q18 7 47 10L45 14Q61 11 59 34L47 20L25 35ZM27 35L37 36L36 39L29 38ZM43 36L53 35L51 38L44 39ZM35 44H45V50H35Z"/>
        }
      }
    </svg>`
})
export class RoleSeal {
  role=input.required<string>();
}
