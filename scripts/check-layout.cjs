const {chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const page=await browser.newPage();
 page.setDefaultTimeout(45000);page.on('response',r=>{if(r.status()>=500)console.log('status',r.status())});
 let errors=0;
 page.on('pageerror',()=>errors++);
 const sizes=[[390,844],[844,390],[768,1024],[1440,960]];
 async function check(width,height){
   await page.setViewportSize({width,height});
   await page.waitForTimeout(150);
   const issues=await page.evaluate(()=>{
     const boxes=[...document.querySelectorAll('sh-seat .frame,sh-policy-board')].map(e=>e.getBoundingClientRect());
     return [document.documentElement.scrollWidth>innerWidth,boxes.some((a,i)=>boxes.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top))];
   });
   if(issues.some(Boolean))throw Error('geometry '+width+' '+issues);
 }
 await page.goto('https://localhost:4300');
 for(const size of [5,7,10]){
   if(new URL(page.url()).origin!=='https://localhost:4300')throw Error('Unexpected origin');
   await page.locator('input[type=file]').setInputFiles('../secrethitler-back/artifacts/simulator/admin.key');
   await page.locator('select').nth(0).selectOption(String(size));
   await page.locator('select').nth(2).selectOption('Manual');
   await page.locator('select').nth(3).selectOption(size===5?'Election':size===7?'Legislation':'Executive');
   await page.getByText('Create match').click();
   await page.locator('section strong').filter({hasText:/Paused|Finished/}).waitFor({timeout:110000});
   await page.locator('sh-seat').nth(size-1).waitFor();
   console.log(size,await page.locator('.phase').innerText());
   if(!await page.locator('dialog').count()){
     const target=await page.locator('select option').nth(2).getAttribute('value');
     await page.locator('section select').selectOption(target);
     await page.locator('section small').filter({hasText:'Live'}).waitFor();
     await page.reload();
     await page.locator('section small').filter({hasText:'Live'}).waitFor();
     if(await page.locator('section select').inputValue()!==target)throw Error('selection');
     const opener=page.getByText('Private briefing',{exact:true});
     await opener.focus();
     await page.keyboard.press('Enter');
     await page.locator('dialog .identity').waitFor();
     for(const [width,height] of sizes){
       await page.setViewportSize({width,height});
       if(!await page.locator('dialog').evaluate(d=>{
         const r=d.getBoundingClientRect();
         return r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
           d.contains(document.activeElement) && d.scrollWidth<=d.clientWidth;
       }))throw Error('dialog bounds or focus');
     }
     await page.keyboard.press('Escape');
     await page.locator('dialog').waitFor({state:'detached'});
     if(!await opener.evaluate(e=>document.activeElement===e))throw Error('focus return');
   }else await page.keyboard.press('Escape');
   for(const size of sizes)await check(...size);
   await page.getByRole('button',{name:'Setup'}).click();
 }
 await page.goto('https://localhost:4200/#tv');
 await page.evaluate(()=>sessionStorage.setItem('tv','ASSEMBLY22'));
 await page.route('**/api/display/ASSEMBLY22',r=>r.fulfill({json:{id:'g',version:4,phase:'Voting',round:2,liberal:2,fascist:3,failures:1,president:'2',candidate:'1',seats:Array.from({length:10},(_,i)=>({id:String(i),name:'Guest '+i,alive:true}))}}));
 await page.route('**/live/display/**',r=>r.abort());
 await page.reload();
 await page.locator('sh-seat').nth(9).waitFor();
 for(const size of [[1920,1080],[2560,1440]])await check(...size);
 console.log('14 geometry checks; script errors',errors);
 if(errors)process.exitCode=1;
 }finally{await browser.close()}
})().catch(e=>{console.error(e.name);process.exitCode=1})
