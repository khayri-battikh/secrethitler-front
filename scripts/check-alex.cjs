// Run from the frontend after npm run build and a Release backend build.
// Requires playwright-core, Chrome and the trusted localhost ASP.NET development certificate.
const {chromium}=require('playwright-core');
const {spawn}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join,resolve}=require('node:path');
const {once}=require('node:events');
const {setTimeout:pause}=require('node:timers/promises');

const origin='https://localhost:4200';
const dist=resolve('dist/play/browser');
const hostDir=resolve('../secrethitler-back/src/SecretHitler.Host/bin/Release/net10.0');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
let stage='startup';

async function play(api,browser){
  const players=[];
  for(const name of ['Camille','Jo','Mae','Lee']){
    stage='login';
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    page.setDefaultTimeout(20000);
    await page.context().grantPermissions(['local-network-access'],{origin});
    // Serve only the static Angular files in memory. All API and SignalR traffic uses the real Host.
    await page.route(origin+'/**',route=>{
      const path=new URL(route.request().url()).pathname;
      if(path==='/config.json')return route.fulfill({json:{api}});
      if(!['/','/main.js','/styles.css'].includes(path))return route.abort();
      return route.fulfill({path:join(dist,path==='/'?'index.html':path.slice(1))});
    });
    await page.goto(origin);
    await page.getByLabel('Nickname').fill(name);
    await page.locator('.entry .solid').click();
    await button(page,'Create private room').waitFor();
    players.push(page);
  }
  stage='lobby';
  const [host,...others]=players;
  await button(host,'Create private room').click();
  const code=await host.locator('.invitation h1').innerText();
  await button(host,'Add Alex').click();
  await host.getByLabel('Manage Alex').click();
  const controls=host.locator('.member').filter({hasText:'Alex'});
  if(await controls.getByText('Make host').count())throw Error();
  await controls.getByText('Remove',{exact:true}).click();
  await button(host,'Add Alex').click();
  await controls.getByText('AI',{exact:true}).waitFor();
  for(const page of others){
    await page.getByLabel('Invitation code').fill(code);
    await button(page,'Join or rejoin').click();
    await page.locator('.member').filter({hasText:'Alex'}).getByText('AI',{exact:true}).waitFor();
    if(await button(page,'Add Alex').count())throw Error();
  }
  for(const [index,page] of players.entries()){
    await page.locator('.member').nth(4).waitFor();
    await page.locator('.roster').getByText((index+1)+' ready',{exact:true}).waitFor();
    await button(page,'Ready up').click();
    await button(page,'Unready').waitFor();
  }
  stage='start';
  await button(host,'Start game').click();
  for(const page of players)await page.locator('sh-seat .ai').waitFor();
  await others[0].reload();
  await others[0].locator('sh-seat .ai').waitFor();
  for(const page of players){
    if(await page.locator('dialog').count())continue;
    await page.locator('sh-seat button[aria-label^="Show role"]').click();
    await page.locator('sh-role-seal').first().waitFor();
    await page.locator('sh-seat button[aria-label^="Hide roles"]').click();
    await page.locator('sh-role-seal').first().waitFor({state:'detached'});
    break;
  }
  console.log('Lobby, removal, readiness, AI badge and rejoin passed');
  stage='gameplay';
  const deadline=Date.now()+240000;
  while(Date.now()<deadline){
    if(await host.locator('dialog .win').count()){
      await Promise.all(players.map(page=>page.locator('dialog .win').waitFor()));
      console.log('All four guests reached the result screen');
      return;
    }
    for(const page of players){
      // Drive only visible human controls. Retry a conflicted vote from the refreshed view.
      await page.evaluate(()=>{
        if(document.querySelector('dialog .win'))return;
        const close=document.querySelector('dialog:not(:has(.turn)) button');
        if(close){close.click();return}
        const panel=document.querySelector('dialog .turn');
        if(!panel || panel.matches('[aria-busy="true"]'))return;
        const dialog=panel.closest('dialog');
        if(dialog.scrollWidth>dialog.clientWidth+1 || dialog.scrollHeight>dialog.clientHeight+1)
          throw Error('Turn does not fit the mobile viewport');
        const controls=[...panel.querySelectorAll('button:enabled')];
        const action=controls.find(b=>/^(Confirm|Ja$|Peek at|Reject veto)/.test(b.textContent.trim()));
        (action??panel.querySelector('.choices button:enabled,button.policy:enabled'))?.click();
      });
    }
    await pause(180);
  }
  throw Error();
}

(async()=>{
  const folder=mkdtempSync(join(tmpdir(),'assembly-alex-'));
  const server=spawn('dotnet',['SecretHitler.Host.dll'],{cwd:hostDir,windowsHide:true,env:{
    ...process.env,ASPNETCORE_URLS:'https://127.0.0.1:0',Sessions__AllowedOrigins__0:origin,
    Persistence__DatabasePath:join(folder,'test.db'),AiPlayer__Enabled:'true',Simulator__Enabled:'false',
    Logging__Console__FormatterName:'simple','Logging__LogLevel__Microsoft.Hosting.Lifetime':'Information'
  }});
  let browser;
  try{
    server.stderr.resume();
    const api=await new Promise((ok,fail)=>{
      const timer=setTimeout(()=>fail(Error()),30000);
      server.on('error',fail);
      server.on('exit',()=>{clearTimeout(timer);fail(Error())});
      server.stdout.on('data',data=>{
        const match=/Now listening on: https:\/\/127\.0\.0\.1:(\d+)/.exec(String(data));
        if(match){clearTimeout(timer);ok('https://localhost:'+match[1])}
      });
    });
    stage='Chrome';
    browser=await chromium.launch({channel:'chrome',headless:true});
    await play(api,browser);
  }finally{
    await browser?.close();
    if(server.pid && server.exitCode===null && !server.signalCode){
      const exited=once(server,'exit');
      server.kill();
      await exited;
    }
    rmSync(folder,{recursive:true,force:true,maxRetries:4});
  }
})().catch(error=>{
  // Avoid printing credentials, room codes, hands or DOM snapshots in test diagnostics.
  console.error('Alex browser check failed at',stage,error.name,error.stack?.split('\n').find(s=>s.includes('check-alex.cjs:')));
  process.exitCode=1;
});
