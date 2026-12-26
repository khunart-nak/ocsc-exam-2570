import {createRequire} from 'module';const {chromium}=createRequire(import.meta.url)('playwright');const B=`http://localhost:${process.argv[3]}/`;import http from 'http';import fs from 'fs';
const D=(process.env.TMPDIR||'/tmp')+'/ocsc-shots/';fs.mkdirSync(D,{recursive:true});
const srv=http.createServer((q,r)=>{try{const f='docs'+(q.url==='/'?'/index.html':q.url);r.setHeader('content-type',f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':'application/json');r.end(fs.readFileSync(f))}catch{r.statusCode=404;r.end()}}).listen(+process.argv[3]);
const b=await chromium.launch(),errs=[];const S=[];for(let i=1;i<=10;i++)S.push(JSON.parse(fs.readFileSync(`docs/set${i}.json`)));
const T=(n,c)=>console.log(c?'ok  ':'FAIL',n);
const ctx=await b.newContext({viewport:{width:390,height:844}}),p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()=='error'&&errs.push(m.text()));
const wide=async n=>T('no overflow '+n,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
if(process.argv[2]==='1'){
await p.goto(B+'');await p.waitForSelector('.sets');await p.waitForTimeout(500);await p.screenshot({path:D+'home.png'});await wide('home');
await p.click('.set[data-set="1"]');await p.click('[data-mode=exam]');await p.waitForSelector('.opt');
const wrong=new Set([0,5,60]);
for(let i=0;i<100;i++){const q=S[0][i];const o=wrong.has(i)?(q.a+1)%4:q.a;if(i!=99){await p.click(`.opt[data-o="${o}"]`);await p.waitForSelector('.opt.sel')}
 if([15,20,50].includes(i)){await wide('q'+i)}if(i==40){await p.reload();await p.waitForSelector('.opt');T('resume 41',(await p.textContent('.top')).includes('41/100'))}
 if(i<99){await p.click('[data-act=next]');await p.waitForFunction(n=>document.querySelector('.top')?.textContent.includes(` ${n}/100`),i+2)}}
T('no answer leak in exam',await p.locator('.exp').count()==0);
await p.click('.quiz [data-act=submit]:visible');T('unanswered warn',(await p.textContent('#dlg')).includes('1 ข้อ'));await p.click('[data-act=finish]');await p.waitForSelector('#rev');
const rt=await p.textContent('.hero');T('score 192',rt.includes('192'));T('wrong list 4',await p.locator('.rev').count()==4);await wide('result');await p.waitForTimeout(300);await p.screenshot({path:D+'result.png'});
await p.click('[data-act=again]');await p.click('[data-mode=practice]');await p.waitForSelector('.top');
const o0=await p.$$eval('.opt',e=>e.map(x=>x.dataset.o).join(''));await p.keyboard.press('2');await p.waitForSelector('.exp');T('practice explains',true);
T('stored option marks right',await p.evaluate(a=>document.querySelector('.opt.r').dataset.o==a,S[0][0].a));console.log('order on retake',o0);
await p.goto(B+'#stats');await p.waitForSelector('table');await wide('stats');
await p.goto(B+'#guide');await p.waitForSelector('table');await wide('guide');
await p.goto(B+'#drill');await p.waitForSelector('#df');await wide('drill');await p.check('[value="Reading"]');await p.check('[value="ข้อมูลตาราง"]');await p.click('#df .pri');await p.waitForSelector('.top');
T('drill topics',/Reading|ข้อมูลตาราง/.test(await p.textContent('h1')));await wide('drillq');
await p.goto(B+'#home');await p.waitForSelector('[data-act=wrong]');await p.click('[data-act=wrong]');await p.waitForSelector('.top');T('wrong drill',(await p.textContent('.top')).includes('ทบทวน'));
// timer expiry
await p.goto(B+'#home');await p.click('.set[data-set="2"]');await p.click('[data-mode=exam]');await p.waitForSelector('.opt');
await p.goto(B+'#home');await p.waitForSelector('.sets');await p.evaluate(()=>{const s=JSON.parse(localStorage.ocsc2570);s.act['set-2'].left=1.5;localStorage.ocsc2570=JSON.stringify(s)});await p.reload();await p.goto(B+'#quiz-set-2');await p.waitForFunction(()=>location.hash==='#result-set-2',{timeout:9000});T('auto submit',true);
}else{
const at=Date.now()-1e6;fs.writeFileSync(D+'st.json',JSON.stringify({v:1,t:at,wipe:0,deg:'b',lu:at,last:{1:'1'.repeat(96)+'0000'},done:{},hist:[{id:'a',key:'set-1',title:'ชุดที่ 1',mode:'exam',at,used:900,sub:{an:[48,50],en:[24,25],gv:[24,25]}}],act:{'set-1':{id:'b',key:'set-1',title:'ชุดที่ 1',ids:S[0].map(x=>x.id),mode:'practice',ans:'-'.repeat(100),flag:'0'.repeat(100),ord:S[0].map(()=>'0123'),pos:0,left:9,used:0,u:at}}}));
const c2=await b.newContext({viewport:{width:1200,height:800},colorScheme:'dark'}),st=fs.readFileSync(D+'st.json','utf8');
await c2.addInitScript(s=>{window.W=[];window.claude={use:async n=>n==='db'?{doc:x=>({get:async()=>({exists:true,data:()=>JSON.parse(s)}),set:async v=>{W.push([x,v])}})}:{id:async()=>'u1'}}},st);
const p2=await c2.newPage();p2.setDefaultTimeout(8000);p2.on('pageerror',e=>errs.push(e.message));await p2.goto(B+'');await p2.waitForSelector('text=ค้างอยู่ข้อ 1');T('db restored; no write on load',(await p2.evaluate(()=>W.length))==0);
await p2.click('.set[data-set="3"]');await p2.click('[data-mode=practice]');await p2.waitForSelector('.opt');for(let i=0;i<15;i++){await p2.keyboard.press('ArrowRight');await p2.waitForTimeout(30)}await p2.keyboard.press('1');await p2.waitForSelector('.exp');await p2.waitForTimeout(1900);T('db write',await p2.evaluate(()=>W.length>0&&W[0][0]==='data/users/u1/progress'));await p2.screenshot({path:D+'quiz.png'});
await p2.goto(B+'#stats');await p2.click('[data-act=wipe]');await p2.click('[data-act=wipe2]');await p2.waitForSelector('text=เริ่มทำชุดที่ 1');T('wipe',true);
await p2.setViewportSize({width:700,height:900});await p2.screenshot({path:D+'home700.png'});
}
console.log('errors',errs);await b.close();srv.close();
