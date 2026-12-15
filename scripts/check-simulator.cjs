const {chromium}=require('playwright-core');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 const p=await b.newPage();
 p.setDefaultTimeout(45000);
 p.on('pageerror',()=>console.log('page error'));
 p.on('response',r=>{if(r.status()>=500)console.log('HTTP',r.status())});
 await p.goto('https://localhost:4300');
 if(new URL(p.url()).origin!=='https://localhost:4300')throw Error('Unexpected origin');
 await p.locator('input[type=file]').setInputFiles('../secrethitler-back/artifacts/simulator/admin.key');
 await p.locator('select').nth(2).selectOption('Manual');
 await p.getByText('Create match').click();
 await p.locator('sh-gameplay').waitFor();
 const select=p.locator('section select');
 const next=await select.locator('option').nth(2).getAttribute('value');
 await select.selectOption(next);
 await p.locator('section small').filter({hasText:'Live'}).waitFor();
 const info=await p.locator('section small').textContent();
 await p.reload();
 await p.locator('section small').filter({hasText:'Live'}).waitFor();
 if(await select.inputValue()!==next || info!==await p.locator('section small').textContent())throw Error('reload mismatch');
 console.log('reload and live OK');
 await p.getByRole('button',{name:'Automatic'}).click();
 for(let i=0;i<300;i++){
   await p.waitForTimeout(380);
   if(await p.getByText('Final result').count()){console.log('victory reached');return}
   if(await p.locator('sh-overlay').count()){await p.keyboard.press('Escape');continue}
   if(!await p.getByText(/Your turn/).count())continue;
   const targets=p.locator('sh-seat button.target:enabled'),cards=p.locator('sh-policy button:enabled');
   if(await targets.count())await targets.first().click();
   if(await cards.count())await cards.first().click();
   const btn=p.locator('.decision button:enabled').filter({hasText:/Confirm|^Ja$|Reject veto|Peek at next/});
   if(await btn.count())await btn.first().click({timeout:1200}).catch(()=>{});
 }
 throw Error('did not finish');
 }finally{await b.close()}
})().catch(e=>{console.error('Simulator check failed:',e.name);process.exitCode=1});
