const {chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({reducedMotion:'reduce'});
  page.setDefaultTimeout(60000);
  await page.goto('https://localhost:4200/#table');
  await page.locator('summary').click();
  await page.locator('input[type=checkbox]').check();
  let total=0,failures=0;
  for(const n of [5,6,7,8,9,10]){
    await page.getByLabel(n+' players',{exact:true}).click();
    await page.waitForFunction(count=>document.querySelectorAll('sh-seat').length===count,n);
    for(const [width,height] of [[320,640],[360,800],[390,844],[430,932],[700,900],[701,900],
      [844,390],[900,390],[768,1024],[1000,900],[1024,768],[1150,900],[1366,768],[1920,1080]]){
      await page.setViewportSize({width,height});
      const issues=await page.evaluate(n=>{
        const seats=[...document.querySelectorAll('sh-seat')];
        const problems=[];
        const boxes=[...document.querySelectorAll('sh-seat .frame,sh-policy-board')].map(e=>e.getBoundingClientRect());
        if(seats.length!==n||boxes.length!==n+1)problems.push('count');
        if(document.documentElement.scrollWidth>innerWidth)problems.push('overflow');
        if(boxes.some((a,i)=>boxes.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)))problems.push('overlap');
        if(seats.some(s=>s.getBoundingClientRect().top>seats[0].getBoundingClientRect().top+4))problems.push('anchor');
        if([...document.querySelectorAll('sh-game-table button,sh-game-table select')].some(b=>b.offsetWidth<44||b.offsetHeight<44))problems.push('touch');
        if(!document.querySelector('[aria-label*="Eliminated"]')||!document.querySelector('[aria-label*="Alexandrine"]'))problems.push('labels');
        return problems;
      },n);
      total++;
      if(issues.length){failures++;console.log(n,width,issues)}
    }
  }
  console.log(total,'checks',failures,'failed');
  if(failures)process.exitCode=1;
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,120));process.exitCode=1});
