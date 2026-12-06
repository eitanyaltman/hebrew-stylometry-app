// Shared helpers for validation note 3 (unit-size.html): used by unit-size-notes.js and unit-size-figs.js
const fs=require('fs'),S=require('../stylo.js');process.chdir(require('path').join(__dirname,'..'));
const RAW=JSON.parse(fs.readFileSync('data/index.json')),base=JSON.parse(fs.readFileSync('data/corpora.json'));
S.init(RAW);const U={...S.chapterUnits(),...base.units},C={};for(const k in base.corpora)C[k]=base.corpora[k].units.slice();
// Note 3 describes the succession narrative as it was built before 2026-12-05 (14 whole chapters); the built-in corpus is now ~650-token units
C.SucNar=['2Sam.9','2Sam.10','2Sam.11','2Sam.12','2Sam.13','2Sam.14','2Sam.15','2Sam.16','2Sam.17','2Sam.18','2Sam.19','2Sam.20','1Kgs.1','1Kgs.2'];
const tok=id=>S.ucount(U[id]).tokens;
const vtok=v=>S.ucount({ranges:[`${v[0]} ${v[1]}:${v[2]}`]}).tokens;
// split unit id into k pieces of ~equal tokens at verse boundaries
function split(id,k){const vs=S.verses(U[id].ranges),per=vs.map(vtok),tot=per.reduce((a,b)=>a+b,0);const out=[];let s=0,acc=0;
 for(let p=0;p<vs.length;p++){acc+=per[p];if(out.length<k-1&&acc>=tot*(out.length+1)/k){out.push([s,p]);s=p+1}}out.push([s,vs.length-1]);
 return out.map(([a,b],j)=>{const nid=id+'~'+'abc'[j];U[nid]={ranges:vs.slice(a,b+1).map(v=>`${v[0]} ${v[1]}:${v[2]}`),ref:false,name:id+'abc'[j]};return nid})}
function rule(list){const o=[];for(const id of list){if(U[id].ref){o.push(id);continue}const t=tok(id);o.push(...(t>=1000?split(id,2):[id]))}return o}
const mean=a=>a.reduce((q,v)=>q+v,0)/a.length,sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((q,v)=>q+(v-m)**2,0)/(a.length-1))};
const testable=l=>l.filter(i=>!U[i].ref);
function tq(df){let lo=0,hi=20;for(let i=0;i<60;i++){const m=(lo+hi)/2;S.tsf(m,df)>.05?lo=m:hi=m}return lo}
function intern(list){const r=S.internal(list,U).filter(x=>x.r);const xs=r.map(x=>x.r.x),n=xs.length,t=testable(list).map(tok);
 return {n,tok:mean(t),hc:mean(xs),sd:sd(xs),bar:mean(xs)+tq(n-1)*sd(xs)*Math.sqrt(1+1/n),r05:r.filter(x=>x.r.p<=.05).map(x=>x.id),r10:r.filter(x=>x.r.p<=.1).map(x=>x.id),per:r.map(x=>[x.id,tok(x.id),x.r.x,x.r.p])}}
function rej(tests,ref){let a=0,b=0,hs=[];for(const u of tests){const r=S.testVs(U[u],ref,U);if(r.p<=.05)a++;if(r.p<=.1)b++;hs.push(r.x)}return {a,b,n:tests.length,hc:mean(hs)}}
module.exports={S,U,C,tok,split,rule,mean,sd,testable,intern,rej,tq,fs};
