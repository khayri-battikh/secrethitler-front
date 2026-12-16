import {Component,computed,HostListener,inject,linkedSignal,signal} from '@angular/core';
import {Store} from '../store';
import {Avatar,gallery} from '../lobby/avatar';
import {GameTableComponent} from '../table/game-table';
import {Overlay} from './overlay';
import {PolicyCard} from './policy-card';

@Component({
 selector:'sh-gameplay', imports:[GameTableComponent,Overlay,Avatar,PolicyCard],
 templateUrl:'./gameplay.html',styleUrl:'./gameplay.scss'
})
export class Gameplay {
  s=inject(Store);
  game=computed(()=>this.s.game()!);
  board=computed(()=>this.game().board);
  viewer=computed(()=>this.s.me()?.id??'');
  identity=computed(()=>this.board().id+'/'+this.viewer());
  showRoles=linkedSignal({source:this.identity,computation:()=>false});
  roles=computed(()=>{
    const roles=new Map<string,string>();
    const {role,knowledge,board}=this.game();
    if(!this.showRoles() || !board.seats.some(p=>p.id===this.viewer()))return roles;
    roles.set(this.viewer(),role);
    for(const seat of board.seats){
      if(Object.hasOwn(knowledge,seat.id))roles.set(seat.id,knowledge[seat.id]);
    }
    // Only a Fascist with the entire team accounted for can deduce the remaining seats.
    const count=board.seats.length;
    const team=[...roles.values()];
    if(role==='Fascist' && count>=5 && count<=10 &&
       team.filter(r=>r==='Hitler').length===1 &&
       team.filter(r=>r==='Fascist').length===(count<=6?1:count<=8?2:3)){
      for(const seat of board.seats)if(!roles.has(seat.id))roles.set(seat.id,'Liberal');
    }
    return roles;
  });
  table=computed(()=>({
    ...this.board(),
    seats:this.board().seats.map(seat=>{
      const member=this.s.room()?.members.find(m=>m.id===seat.id);
      const avatar=member?.avatar;
      const portrait=gallery.find(p=>p.id===avatar)?.src ??
        (avatar && /^[a-f0-9]{32}$/.test(avatar)?this.s.thumbnail(avatar):undefined);
      const isAi=seat.isAi??member?.isAi??false;
      return {...seat,isAi,avatar,portrait,connected:isAi?undefined:member?.connected??undefined};
    })
  }));
  version=computed(()=>this.board().id+'/'+this.board().version);
  target=linkedSignal({source:this.version,computation:()=>''});
  card=linkedSignal({source:this.version,computation:()=>-1});
  profile=signal('');
  report=signal(false);
  result=linkedSignal(()=>!!this.board().outcome);
  focused=computed(()=>this.table().seats.find(s=>s.id===(this.profile()||this.target())));
  reasons:Record<string,string>={
    LiberalTrack:'Five Liberal policies enacted',FascistTrack:'Six Fascist policies enacted',
    HitlerExecuted:'Hitler was executed',HitlerElectedChancellor:'Hitler was elected Chancellor'
  };
  labels:Record<string,string>={
    nominate:'Nominate Chancellor',investigate:'Investigate party',appoint:'Appoint next President',execute:'Execute player'
  };
  action=computed(()=>this.game().actions.find(a=>Object.hasOwn(this.labels,a))??'');
  targets=computed(()=>this.action()?this.game().targets:[]);
  eligible=computed(()=>this.table().seats.filter(p=>p.alive && this.targets().includes(p.id)));
  turnKey=computed(()=>this.game().actions.length
    ? [this.board().id,this.board().round,this.board().phase,...this.game().actions].join('/') : '');
  decision=linkedSignal({source:this.turnKey,computation:key=>!!key});
  portrait(id:string){
    if(id===this.viewer())this.showRoles.update(shown=>!shown);
    else this.open(id);
  }
  hasReport=computed(()=>this.game().peek.length>0 || Object.keys(this.game().investigations).length>0);
  waiting=computed(()=>{
    const b=this.board();
    const task:Record<string,string>={
      PolicyPeek:'The President is reviewing the next policies.',
      Investigation:'The President is investigating party membership.',
      SpecialElection:'The President is appointing a temporary successor.',
      Execution:'The President is choosing a player to eliminate.'
    };
    if(task[b.phase])return task[b.phase];
    if(b.phase==='Voting')return b.seats.find(s=>s.id===this.viewer())?.alive?
      'Vote submitted · Waiting for the remaining ballots':'Voting in progress · You are eliminated';
    const chancellor=b.phase==='ChancellorDecision';
    return 'Waiting for '+(chancellor?'Chancellor ':'President ')+this.s.name(chancellor?b.government?.chancellorId:b.president);
  });
  open(id:string){
    this.close();
    if(id===this.viewer())this.s.reveal.set(true);
    else this.profile.set(id);
  }
  close(){
    this.s.reveal.set(false);this.profile.set('');this.report.set(false);this.result.set(false);
  }
  @HostListener('document:visibilitychange')
  conceal(){
    if(!document.hidden)return;
    this.showRoles.set(false);
    this.decision.set(false);
    if(!this.result())this.close();
  }
  select(id:string){
    if(!this.s.busy() && this.eligible().some(p=>p.id===id)){
      this.target.set(id);
      this.decision.set(true);
    }
  }
  async confirmTarget(){
    const action=this.action(),target=this.target();
    if(!action || !this.targets().includes(target) || this.s.busy())return;
    await this.s.move(action,{target});
    if(action==='investigate' && !this.s.error() && this.s.game()?.investigations[target])this.report.set(true);
  }
  async peek(){
    await this.s.move('peek');
    if(!this.s.error() && this.s.game()?.peek.length)this.report.set(true);
  }
}
