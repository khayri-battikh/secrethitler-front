const {chromium}=require('playwright-core');
const {randomUUID}=require('node:crypto');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 const origin='https://localhost:4200';
 let stage='sessions';
 try{
  const players=new Map();
  for(let i=0;i<5;i++){
    const page=await browser.newPage();
    await page.goto(origin+'/config.json');
    const call=async(path,data)=>{
      const result=await page.evaluate(async({path,data})=>{
        const r=await fetch('https://localhost:7043'+path,{credentials:'include',method:data?'POST':'GET',
          headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
        return {ok:r.ok,status:r.status,body:await r.json().catch(()=>null)};
      },{path,data});
      return {ok:()=>result.ok,status:()=>result.status,json:()=>result.body};
    };
    const c={post:(path,opts)=>call(path,opts.data),get:path=>call(path)};
    const response=await c.post('/api/session',{data:{nickname:'Tester'+i,portrait:i}});
    if(!response.ok()){console.log(response.status());throw Error()}
    players.set((await response.json()).id,c);
  }
  async function send(c,path,args={}){
    const res=await c.post(path,{data:{commandId:randomUUID(),...args}});
    if(!res.ok())throw Error();
    return res;
  }
  stage='room';
  const [host,...others]=players.values();
  const {code}=await (await send(host,'/api/rooms')).json();
  const room='/api/rooms/'+code;
  for(const player of others)await send(player,room+'/join');
  let version=5;
  for(const player of players.values())await send(player,room+'/ready',{ready:true,version:version++});
  await send(host,room+'/start',{version});
  stage='pairing';
  const {token}=await (await send(host,room+'/screen/issue',{version:11})).json();
  const tv=await browser.newPage({viewport:{width:1920,height:1080}});
  tv.setDefaultTimeout(60000);
  let socket;
  await tv.routeWebSocket('**/live/display**',ws=>{socket=ws;ws.connectToServer()});
  await tv.goto(origin+'/#tv');
  if(new URL(tv.url()).origin!==origin)throw Error();
  await tv.getByLabel('Room code').fill(code);
  await tv.getByLabel('Display key').fill(token);
  await tv.getByText('Pair display').click();
  await tv.getByText('Live',{exact:true}).waitFor();
  console.log('TV paired');
  stage='notification';
  const game=room+'/game';
  const board=(await (await host.get(game)).json()).board;
  const president=players.get(board.president);
  const target=(await (await president.get(game)).json()).targets[0];
  const move=(c,action,fields)=>send(c,game+'/'+action,{version:board.version++,round:board.round,...fields});
  await move(president,'nominate',{target});
  await tv.locator('.phase').filter({hasText:'Voting'}).waitFor();
  stage='reconnect';
  if(!socket)throw Error();
  const previous=socket;
  await socket.close({code:1011});
  await move(host,'vote',{yes:true});
  await tv.getByText('Live',{exact:true}).waitFor();
  for(let i=0;i<60 && socket===previous;i++)await tv.waitForTimeout(500);
  if(socket===previous)throw Error();
  stage='legislation';
  for(const c of others)await move(c,'vote',{yes:true});
  await tv.locator('.phase').filter({hasText:'President Discard'}).waitFor();
  await tv.reload();
  await tv.getByText('Live',{exact:true}).waitFor();
  if(await tv.locator('sh-policy,dialog,sh-seat button').count())throw Error();
  const publicView=await tv.evaluate(async code=>{
    const r=await fetch('https://localhost:7043/api/display/'+code,{credentials:'include'});
    const b=await r.json();
    return b.phase==='PresidentDiscard'&&!/"(hand|role|investigations|knowledge|ballots|peek|deck)"/i.test(JSON.stringify(b));
  },code);
  if(!publicView)throw Error();
  console.log('TV voting, reconnect, public legislation and reload passed');
 }catch(e){console.error('Failed at',stage,e.name,/certificate/i.test(e.message)?'certificate':'');process.exitCode=1}
 finally{await browser.close()}
})();
