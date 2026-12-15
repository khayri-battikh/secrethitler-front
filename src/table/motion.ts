import type {Board} from '../store';

// Retain only public counters and phase identifiers between renders.
export function marker(b:Board){
  const {id,version,phase,president,candidate,liberal,fascist,failures}=b;
  return {id,version,phase,president,candidate,liberal,fascist,failures};
}
type Marker=ReturnType<typeof marker>;

export function transitions(old:Marker|undefined,b:Marker){
  const cues:string[]=[];
  if(!old || b.id!==old.id || b.version!==old.version+1)return cues;
  if(old.president!==b.president)cues.push('.presiding .badge');
  if(b.candidate && old.candidate!==b.candidate)cues.push('.nominated .frame');
  if(old.phase==='Voting' && b.phase!=='Voting')cues.push('.tally');
  if(old.failures!==b.failures)cues.push('.tracker');
  if(old.liberal<b.liberal)cues.push('.track:not(.red) .latest');
  if(old.fascist<b.fascist)cues.push('.red .latest');
  if(old.phase!==b.phase){
    cues.push('.phase');
    if(b.phase==='PresidentDiscard'||b.phase==='ChancellorDecision' && old.phase==='PresidentDiscard')
      cues.push('sh-policy button');
    if(old.phase==='PresidentDiscard'||old.phase==='ChancellorDecision' && b.phase!=='PresidentVetoDecision')
      cues.push('.back');
    if(b.phase==='Finished')cues.push('.win');
  }
  return cues;
}

export class TableMotion {
  private previous?:Marker;
  private running:Animation[]=[];
  render(root:HTMLElement,board:Board,live:boolean){
    const before=this.previous;
    const now=marker(board);
    if(before?.id===now.id && before.version>=now.version && live)return;
    this.previous=live?now:undefined;
    this.stop();
    if(!live || document.hidden || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    for(const cue of transitions(before,now)){
      root.querySelectorAll<HTMLElement>(cue).forEach((el,i)=>{
        const deck=cue==='sh-policy button' && now.phase==='PresidentDiscard'
          ? root.querySelector('.draw')?.getBoundingClientRect() : undefined;
        const card=el.getBoundingClientRect();
        const from=deck ? `translate(${deck.left-card.left}px,${deck.top-card.top}px) scale(.25) rotate(-10deg)` :
          cue==='sh-policy button'?'translateY(-28px) rotate(-8deg)':
          cue.includes('latest')?'translateY(14px) rotate(-8deg) scale(.8)':'scale(.91)';
        const frames=cue==='.back'
          ? [{opacity:0,transform:'translate(-52px,-30px) rotate(-18deg)'},{opacity:1,offset:.4},{opacity:0,transform:'translateY(0)'}]
          : [{transform:from,opacity:.45},{transform:'none',opacity:1}];
        if(el.animate)this.running.push(el.animate(frames,{duration:300,delay:i*40,easing:'ease-out',fill:'backwards'}));
      });
    }
  }
  stop(){this.running.forEach(a=>a.cancel());this.running=[]}
}
