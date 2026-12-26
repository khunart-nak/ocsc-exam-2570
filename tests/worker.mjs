// ทดสอบตัวกลางจริงคู่กับหน้าเว็บ โดยจำลองเฉพาะ Gemini และ KV
import {createRequire} from 'module';const {chromium}=createRequire(import.meta.url)('playwright');import http from 'http';import fs from 'fs';import w from '../worker/src/index.js';
const T=(n,c)=>console.log(c?'ok  ':'FAIL',n),O='https://khunart-nak.github.io',calls=[];let plan=()=>[200,'คำตอบทดสอบ <img src=x onerror=boom()>'];
globalThis.fetch=async(u,o)=>{const m=String(u).match(/models\/([^:]+):/)?.[1];if(!m)return new Response('{}',{status:o.headers['x-goog-api-key']==='K'?200:400});calls.push({m,b:JSON.parse(o.body),k:o.headers['x-goog-api-key']});const[s,t]=plan(m);return new Response(JSON.stringify(s===200?{candidates:[{finishReason:'STOP',content:{parts:[{text:'คิดในใจ',thought:true},{text:t}]}}]}:{error:{}}),{status:s})};
const mk=()=>{const M=new Map();return{M,get:async(k,t)=>{const v=M.get(k)??null;return t==='json'&&v?JSON.parse(v):v},put:async(k,v)=>{M.set(k,v)}}};
let env={GEMINI_KEY:'K',LIMIT:mk(),ORIGINS:O};
const post=(b,o=O,ip='1.1.1.1')=>w.fetch(new Request('https://w/',{method:'POST',headers:{origin:o,'cf-connecting-ip':ip},body:typeof b==='string'?b:JSON.stringify(b)}),env),j=async r=>[r.status,await r.json()];
let[s,b]=await j(await post({question:'q1',context:'c'}));T('answers without thoughts',s===200&&b.text.startsWith('คำตอบ'));
await post({question:'q1',context:'c'});T('repeat served from memory',calls.length===1);
T('other origin refused',(await post({question:'x'},'https://evil.example')).status===403);T('bad json',(await post('{')).status===400);T('too long',(await post('"'+'a'.repeat(31000)+'"')).status===413);
plan=m=>m.includes('lite')?[200,'สำรอง']:[429];[s,b]=await j(await post({question:'q2'}));T('falls back to smaller model',b.text==='สำรอง');
const f0=fetch;globalThis.fetch=async(u,o)=>String(u).includes('lite')?f0(u,o):Promise.reject(new DOMException('slow','TimeoutError'));plan=()=>[200,'ทัน'];T('slow first model skipped',(await j(await post({question:'slow'})))[1].text==='ทัน');globalThis.fetch=f0;
plan=()=>[200,'ได้ครับ ครับ'];T('no doubled ครับ',(await j(await post({question:'dup'})))[1].text==='ได้ครับ');
plan=()=>[429];T('quota',(await j(await post({question:'q3'})))[1].error==='quota');plan=()=>[403];T('bad key = setup',(await j(await post({question:'q4'})))[1].error==='setup');plan=()=>[200,'ok'];
for(let i=0;i<30;i++)await post({question:'n'+i},O,'2.2.2.2');T('per-network limit',(await j(await post({question:'zz'},O,'2.2.2.2')))[1].error==='limit');T('others still ok',(await post({question:'zz'},O,'3.3.3.3')).status===200);
T('no raw ip stored',![...env.LIMIT.M.keys()].some(k=>k.includes('2.2.2')));
T('status page hides key',await(async()=>{const t=await(await w.fetch(new Request('https://w/'),{...env,GEMINI_KEY:'K'})).text();return t.split('✓').length===4&&!t.includes('K\n')})());
// หน้าเว็บจริงผ่านตัวกลางจริง ต่างโดเมนกัน
env={GEMINI_KEY:'K',LIMIT:mk(),ORIGINS:'http://localhost:8130'};plan=()=>[200,'คำตอบทดสอบ <img src=x onerror=boom()>'];calls.length=0;
const S1=http.createServer((q,r)=>{try{const f='docs'+(q.url==='/'?'/index.html':q.url);r.setHeader('content-type',f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':'application/json');r.end(fs.readFileSync(f))}catch{r.statusCode=404;r.end()}}).listen(8130);
const S2=http.createServer(async(q,r)=>{const c=[];for await(const x of q)c.push(x);const a=await w.fetch(new Request('http://localhost:8131/',{method:q.method,headers:q.headers,body:q.method==='POST'?Buffer.concat(c):undefined}),env);r.writeHead(a.status,Object.fromEntries(a.headers));r.end(Buffer.from(await a.arrayBuffer()))}).listen(8131);
const br=await chromium.launch(),errs=[],p=await br.newPage({viewport:{width:360,height:780}});p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.message));await p.addInitScript(()=>{window.OCSC_AI='http://localhost:8131/'});
await p.goto('http://localhost:8130/');await p.click('.set[data-set="1"]');await p.click('[data-mode=practice]');await p.click('.opt');await p.click('[data-ask]');await p.click('#dlg [data-sug]');await p.waitForSelector('#dlg .qa >> text=คำตอบทดสอบ');
T('page answers in place, escaped',await p.locator('#dlg .qa img').count()===0);T('question context reached Gemini',calls[0].b.contents.at(-1).parts[0].text.includes('จงหาจำนวนถัดไป'));T('names Gemini',(await p.textContent('#dlg')).includes('Gemini'));
await p.screenshot({path:(process.env.TMPDIR||'/tmp')+'/gem.png'});await p.fill('#aq','ต่อ');await p.click('#af .pri');await p.waitForFunction(()=>document.querySelectorAll('#dlg .qa').length===2&&!document.querySelector('#live'));T('follow-up has history',calls[1].b.contents.length===3);
plan=()=>[429];await p.fill('#aq','อีกข้อ');await p.click('#af .pri');await p.waitForFunction(()=>document.querySelector('#aerr').textContent.includes('โควตา'));T('friendly quota message, text kept',await p.inputValue('#aq')==='อีกข้อ');
T('fits 360',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#dlg').scrollWidth<=document.querySelector('#dlg').clientWidth));
console.log('errors',errs);await br.close();S1.close();S2.close();
