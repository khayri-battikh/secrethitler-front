import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';

const host=process.env.BETA_WEB_HOST;
if(!host || !/^[a-z0-9][a-z0-9-]{0,62}\.onrender\.com$/.test(host))throw Error('Set BETA_WEB_HOST to the Render web service hostname');
const source='dist/play/browser';
const output='dist/render';
await mkdir(output,{recursive:true});
const files=await readdir(source);
if(files.some(f=>!['main.js','styles.css','index.html','config.json'].includes(f)))throw Error('Review new Angular assets before publishing');
const pins={};
for(const [file,setting] of [['main.js','Beta__ScriptHash'],['styles.css','Beta__StyleHash']]){
  const content=await readFile(source+'/'+file);
  if(/Table simulator|api\/sim|7243\/api|Switch Player/.test(content.toString()))throw Error('Unexpected simulator build');
  pins[setting]=createHash('sha384').update(content).digest('base64');
  await writeFile(output+'/'+file,content);
}
await writeFile(output+'/release.json',JSON.stringify(pins,null,2));
console.log('Public asset integrity values',pins);
await writeFile(output+'/index.html',`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>Assembly · Private beta</title>
<style>body{background:#103837;color:#fff4d8;font:1.15rem/1.6 system-ui}main{max-width:31rem;margin:12vh auto;padding:1rem}
h1{font-family:Georgia}button,a{display:inline-block;padding:.8rem;background:#efce8c;color:#152f33;border:0;border-radius:.5rem;font:inherit}
[hidden]{display:none}</style></head>
<body><main><h1>Assembly · Private beta</h1>
<p>Test games are disposable. Rooms, sessions and photos can disappear when the server sleeps or restarts.</p>
<p role="status">Start the server when your group is ready.</p>
<button>Open the table</button> <a href="https://${host}/">Continue directly</a>
</main><script src="/wake.js"></script></body></html>`);
await writeFile(output+'/wake.js',`
const start=document.querySelector('button');
const link=document.querySelector('a');
if(location.hash==='#tv')link.hash='tv';
start.onclick=async()=>{
  start.disabled=true;
  const message=document.querySelector('[role=status]');
  message.textContent='Waking the server. This can take about a minute. Keep this page open.';
  for(let i=0;i<10;i++){
    try{
      const response=await fetch('https://${host}/health/ready',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(9000)});
      if(response.ok && (await response.json()).status==='ready'){location.replace(link.href);return}
    }catch{}
    await new Promise(resolve=>setTimeout(resolve,3000));
  }
  message.textContent='Still waiting for the server. Retry or use the direct link.';
  start.disabled=false;
};`);
