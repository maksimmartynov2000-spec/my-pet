// Черновики иконки: рисует кодом заставки (мех, клубок, нитка, свет) → PNG 1024
const { chromium } = require('/opt/node-tools/node_modules/playwright'),fs=require('fs'),D='/home/user/my-pet/src/splash/';
const src=fs.readdirSync(D).sort().filter(f=>f<'70').map(f=>fs.readFileSync(D+f,'utf8')).join('\n');
const pre='const _gc=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){return _gc.call(this,t,t==="webgl"?Object.assign({},o,{preserveDrawingBuffer:true}):o)};';const draw=fs.readFileSync(__dirname+'/icon-draw.js','utf8');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:600,height:600}});p.on('pageerror',e=>console.log('ERR',String(e)));p.on('console',m=>console.log(m.text()));
await p.setContent('<body></body>');await p.addScriptTag({content:pre+'window.ICON=(()=>{'+src+'\n'+draw+'\nreturn icon})();'});
const names=(process.argv[2]||'wood,teal,cream').split(',');const out={};
for(const n of names){out[n]=await p.evaluate(n=>ICON(n),n);fs.writeFileSync(__dirname+'/icon-'+n+'.png',Buffer.from(out[n].split(',')[1],'base64'))}
const q=await b.newPage({viewport:{width:1500,height:760}});const im=(n,s,r)=>`<img src="${out[n]}" width=${s} height=${s} style="border-radius:${r||s*.225}px">`;
await q.setContent('<body style="margin:20px;background:linear-gradient(90deg,#20304a,#8fb3c9);display:grid;grid-template-columns:repeat(3,460px);gap:24px">'+names.map(n=>`<div>${im(n,440)}<br><br>${im(n,120)} ${im(n,60)} ${im(n,40)} ${im(n,29)}</div>`).join(''));await q.waitForTimeout(200);await q.screenshot({path:__dirname+'/icons.png',fullPage:true});await b.close()})();
