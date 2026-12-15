const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const extra=process.argv.includes('--branches');
 for(const count of extra?[5,10]:[5,7,10]){
  const p=await browser.newPage({viewport:{width:390,height:844}});
  p.setDefaultTimeout(60000);
  let errors=0;
  p.on('pageerror',()=>errors++);
  await p.goto('https://localhost:4300');
  if(new URL(p.url()).origin!=='https://localhost:4300')throw Error('origin');
  await p.locator('input[type=file]').setInputFiles('../secrethitler-back/artifacts/simulator/admin.key');
  await p.locator('select').nth(0).selectOption(String(count));
  await p.locator('select').nth(2).selectOption('Manual');
  await p.getByText('Create match').click();
  await p.locator('section small').filter({hasText:'Live'}).waitFor();
  const result=await p.evaluate(async ({count,extra})=>{
    const api='https://localhost:7243/api/sim';
    const get=async()=>{const r=await fetch(api,{credentials:'include'});if(!r.ok)throw Error('read');return r.json()};
    let v=await get();
    const post=async(path,body)=>{
      const r=await fetch(api+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',
        body:JSON.stringify({id:v.id,revision:v.revision,...body})});
      if(!r.ok)throw Error('command '+r.status);
      v=await get();
    };
    const seat=async target=>{if(v.me.id!==target)await post('control',{operation:'switch',target})};
    const initial=v.game.board,roles={};
    for(const s of initial.seats){
      await seat(s.id);
      if(v.me.id!==s.id||v.game.board.version!==initial.version)throw Error('seat');
      roles[s.id]=v.game.role;
    }
    const all=Object.values(roles);
    if(all.filter(x=>x==='Hitler').length!==1||all.filter(x=>x==='Fascist').length!==({5:1,7:2,10:3})[count])throw Error('distribution');
    const seen=new Set();
    let veto=false;
    for(let i=0;i<200&&!v.game.board.outcome;i++){
      await seat(v.pending);
      const {actions,targets,board:b,hand}=v.game;
      let action=actions[0],args={};
      const chaos=!extra&&count===5&&b.round<initial.round+3;
      if(actions.includes('veto')&&!veto){action='veto';veto=true}
      if(action==='vote'||action==='respond')args.yes=action==='vote'?!chaos:extra;
      else if(action==='discard'||action==='enact'){
        const want=(action==='discard')===(count===7)?'Fascist':'Liberal';
        args.index=Math.max(0,hand.indexOf(want));
      }else if(targets.length){
        const elect=extra&&count===5&&action==='nominate'&&b.fascist>=3;
        args.target=targets.find(t=>(roles[t]==='Hitler')===elect)||targets[0];
      }
      seen.add(action);
      await post('move',{action,move:{commandId:crypto.randomUUID(),round:b.round,version:b.version,...args}});
      if(v.game.board.version!==b.version+1)throw Error('version');
      if(action==='respond'&&args.yes){
        if(v.game.board.failures!==b.failures+1)throw Error('veto tracker');
        seen.add('accepted veto');
      }
      if(chaos && v.game.board.round===initial.round+3){
        if(v.game.board.failures||v.game.board.liberal+v.game.board.fascist!==1)throw Error('chaos');
        seen.add('chaos');
      }
    }
    if(!v.game.board.outcome)throw Error('limit');
    return [v.game.board.reason,[...seen]];
  },{count,extra});
  await p.getByText('Final result').waitFor();
  assert.ok(await p.getByRole('heading',{name:/victory/}).isVisible());
  await p.getByText('Return home').click();
  await p.getByText('Create match').waitFor();
  console.log(count,result,errors);
  assert.equal(errors,0);
  await p.context().close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,100));process.exitCode=1})
