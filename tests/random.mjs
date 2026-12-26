// โจทย์สุ่มใหม่: สร้างจำนวนมากแล้วตรวจความสมบูรณ์ และคิดคำตอบเงื่อนไขซ้ำด้วยวิธีแยกต่างหาก
import{make,plan,math,series,LOGIC}from'../docs/gen.js';
const T=(n,c,x='')=>console.log(c?'ok  ':'FAIL',n,x),bad=[],N=+process.argv[2]||150,sd=()=>Math.floor(Math.random()*2**32).toString(36);
const chk=x=>{if(x.o.length!==4||new Set(x.o).size!==4||!(x.a>=0&&x.a<4)||/NaN|undefined|Infinity|null/.test(JSON.stringify(x)))bad.push(x);return x};
const uniq=(k,m)=>{let lo=1e9;for(let t=0;t<m;t++){const S=new Set();for(let i=0;i<N;i++)S.add(chk(make(`r1-${k}-${t}-${sd()}`)).q);lo=Math.min(lo,S.size);if(S.size<11)console.log('น้อย',k,t,S.size)}return lo};
T('math',1,'แบบที่ซ้ำง่ายสุดได้โจทย์ต่างกัน '+uniq('m',math.length));T('series',1,'แบบที่ซ้ำง่ายสุดได้โจทย์ต่างกัน '+uniq('s',series.length));
let ms=0;const tm=f=>{const a=performance.now(),x=f();ms=Math.max(ms,performance.now()-a);return x};
for(let i=0;i<N*2;i++){const s=sd();for(let j=0;j<5;j++)tm(()=>chk(make(`r1-t-${i%100}-${s}-${j}`)))}
let wrong=0,n=0;const OP={'>':(a,b)=>a>b,'<':(a,b)=>a<b,'≥':(a,b)=>a>=b,'≤':(a,b)=>a<=b,'=':(a,b)=>a===b,'≠':(a,b)=>a!==b};
for(let i=0;i<N;i++){const s=sd();for(let j=0;j<5;j++){const x=tm(()=>chk(make(`r1-y-0-${s}-${j}`)));n++;
  const ch=x.ctx.replace(/เงื่อนไข\s+ถ้า\s+/,'').replace(/\s+\(ทุกตัว.*/,'').split('และ').map(c=>c.trim().split(' ')),E=ch.flatMap(c=>c.slice(1).flatMap((o,k)=>k%2?[]:[[c[k],o,c[k+2]]])),V=[...new Set(E.flatMap(([a,,b])=>[a,b]))];
  const cs=x.q.split('\n').map(l=>l.replace(/ข้อสรุปที่ \d\s+/,'').split(' ')),t=[0,0],f=[0,0],w={};
  for(let k=0;k<4000;k++){const g=()=>1+Math.floor(Math.random()*7);for(const v of V)w[v]=g();// สุ่มค่าแล้วซ่อมให้ตรงเงื่อนไข
    for(let z=0;z<30;z++){const e=E.find(([a,o,b])=>!OP[o](w[a],w[b]));if(!e)break;w[Math.random()<.5?e[0]:e[2]]=1+Math.floor(Math.random()*9)}
    if(!E.every(([a,o,b])=>OP[o](w[a],w[b])))continue;cs.forEach((c,q)=>{const ok=c.length===3?OP[c[1]](w[c[0]],w[c[2]]):OP[c[3]](w[c[0]]+w[c[2]],w[c[4]]+w[c[6]]);ok?t[q]++:f[q]++})}
  const v=[0,1].map(q=>t[q]&&f[q]?'U':t[q]?'T':'F'),a=v[0]!==v[1]?3:'TFU'.indexOf(v[0]);if(a!==x.a){wrong++;if(wrong<4)console.log(x.ctx,x.q,x.o[x.a],v)}}}
T('symbol answers re-solved',!wrong,`${n} ข้อ`);
for(let i=0;i<N;i++){const s=sd();for(let j=0;j<5;j++)tm(()=>chk(make(`r1-l-${i%10}-${s}-${j}`)))}
T('all well formed',!bad.length,bad.slice(0,2).map(x=>JSON.stringify(x)).join());T('slowest block under 1.5 s',ms<1500,Math.round(ms)+' ms');
const p=plan();T('plan 35 distinct',p.length===35&&new Set(p.map(i=>{const x=make(i);return(x.ctx||'')+(x.tb?.c||'')+x.q})).size===35);T('same id same question',await(async()=>{const a=JSON.stringify(p.map(make)),m=await import('../docs/gen.js?again');return a===JSON.stringify(p.map(m.make))})());
