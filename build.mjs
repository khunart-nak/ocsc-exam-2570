import fs from 'fs';import{rng,shuffle,math,series,symbolBlock,langBlock,tableBlock}from'./docs/gen.js';
const dir=new URL('.',import.meta.url).pathname,rd=f=>fs.readFileSync(dir+'content/'+f+'.txt','utf8').trim().split('\n').map(x=>x.replace(/\\n/g,'\n'));
const row=l=>{const[q,a,b,c,d,e]=l.split('|');return{q,a,d:[b,c,d],e}};
const R=rng(2570),sets=[...Array(10)].map(()=>[]);
const add=(s,sub,top,x)=>{let{q,a,d,o,e,ctx,tb}=x;if(!o){if(new Set([a,...d]).size!==4)throw Error('ตัวเลือกซ้ำ: '+q+JSON.stringify([a,d]));o=shuffle(R,[a,...d]);a=o.indexOf(a)}
  if(o.length!==4||!(a>=0&&a<4)||!e||/NaN|undefined|Infinity/.test(JSON.stringify([q,o,e])))throw Error('ข้อเสีย: '+JSON.stringify(x));
  const r={id:`${s+1}-${sets[s].length+1}`,s:sub,t:top,q,o,a,e};if(ctx)r.ctx=ctx;if(tb)r.tb=tb;sets[s].push(r)};
const spread=(sub,top,f)=>rd(f).forEach((l,i)=>add(i%10,sub,top,row(l)));
// คิดวิเคราะห์ 50
for(let s=0;s<10;s++)for(let j=0;j<5;j++){const i=s*5+j;add(s,'an','อนุกรม',series[i%17](Math.floor(i/17)))}
for(let s=0;s<10;s++)for(let j=0;j<10;j++){const i=s*10+j;add(s,'an','คณิตศาสตร์ทั่วไป',math[i%34](Math.floor(i/34)))}
for(let s=0;s<10;s++)tableBlock(rng(100+s),s).forEach(x=>add(s,'an','ข้อมูลตาราง',x));
for(let s=0;s<10;s++)for(let b=0;b<2;b++)symbolBlock(rng(500+s*2+b)).forEach(x=>add(s,'an','เงื่อนไขสัญลักษณ์',x));
for(let s=0;s<10;s++)langBlock(rng(900+s),s).forEach(x=>add(s,'an','เงื่อนไขภาษา',x));
rd('th_analogy').forEach((l,i)=>{const x=row(l);add(i%10,'an','อุปมาอุปไมย',{...x,q:`${x.q}\nมีความสัมพันธ์เช่นเดียวกับข้อใด`,e:'ความสัมพันธ์: '+x.e})});
rd('th_order').forEach((l,i)=>{const c=l.split('|'),sh=shuffle(R,c),k=[2,1,3,2][Math.floor(i/10)];add(i%10,'an','เรียงประโยค',{q:`เมื่อเรียงข้อความต่อไปนี้ให้ได้ใจความต่อเนื่องกัน ข้อความใดเป็นลำดับที่ ${k+1}`,o:sh,a:sh.indexOf(c[k]),e:'ลำดับที่ถูกต้อง\n'+c.map((t,j)=>`${j+1}. ${t}`).join('\n')})});
spread('an','อ่านและสรุปความ','th_read');
// อังกฤษ 25
spread('en','Conversation','en_conv');spread('en','Vocabulary','en_vocab');spread('en','Grammar','en_grammar');
let p=-1,ctx='';for(const l of rd('en_read'))if(l[0]==='#'){p++;ctx=l.slice(1)}else add(p,'en','Reading',{...row(l),ctx});
// ข้าราชการที่ดี 25
for(const[f,t]of[['law_admin','ระเบียบบริหารราชการแผ่นดิน'],['law_good','บริหารกิจการบ้านเมืองที่ดี'],['law_proc','วิธีปฏิบัติราชการทางปกครอง'],['law_crim','ความผิดต่อตำแหน่งหน้าที่'],['law_tort','ความรับผิดทางละเมิด'],['law_eth','มาตรฐานทางจริยธรรม']])spread('gv',t,f);
const all=sets.flat(),key=new Set();for(const x of all){const k=(x.ctx||'')+(x.tb?.c||'')+x.q+(x.t==='เรียงประโยค'?x.e:'');if(key.has(k))throw Error('คำถามซ้ำ '+k);key.add(k)}
sets.forEach((S,i)=>{const c=t=>S.filter(x=>x.s===t).length;if(S.length!==100||c('an')!==50||c('en')!==25)throw Error(`ชุด ${i+1}: ${S.length} ${c('an')} ${c('en')} ${c('gv')}`);fs.writeFileSync(dir+`docs/set${i+1}.json`,'[\n'+S.map(x=>JSON.stringify(x)).join(',\n')+'\n]')});
console.log('ข้อทั้งหมด',all.length,'ไม่ซ้ำ',key.size,'เฉลย ก-ง',[0,1,2,3].map(i=>all.filter(x=>x.a===i).length));
