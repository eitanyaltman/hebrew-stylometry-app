// Validation note 3 (unit-size.html): prints the numbers quoted there. Run from the repo root: node tools/unit-size-notes.js (a few minutes). The page itself is hand-written.
const fs=require('fs'),S=require('../stylo.js');process.chdir(require('path').join(__dirname,'..'));
const RAW=JSON.parse(fs.readFileSync('data/index.json')),base=JSON.parse(fs.readFileSync('data/corpora.json'));
S.init(RAW);const U={...S.chapterUnits(),...base.units},C={};for(const k in base.corpora)C[k]=base.corpora[k].units.slice();
const tok=id=>S.ucount(U[id]).tokens;
const vtok=v=>S.ucount({ranges:[`${v[0]} ${v[1]}:${v[2]}`]}).tokens;
// split unit id into k pieces of ~equal tokens at verse boundaries
function split(id,k){const vs=S.verses(U[id].ranges),per=vs.map(vtok),tot=per.reduce((a,b)=>a+b,0);const out=[];let s=0,acc=0;
 for(let p=0;p<vs.length;p++){acc+=per[p];if(out.length<k-1&&acc>=tot*(out.length+1)/k){out.push([s,p]);s=p+1}}out.push([s,vs.length-1]);
 return out.map(([a,b],j)=>{const nid=id+'~'+'abc'[j];U[nid]={ranges:vs.slice(a,b+1).map(v=>`${v[0]} ${v[1]}:${v[2]}`),ref:false,name:id+'abc'[j]};return nid})}
function rule(list){const o=[];for(const id of list){if(U[id].ref){o.push(id);continue}const t=tok(id);o.push(...(t>=1500?split(id,3):t>=1000?split(id,2):[id]))}return o}
const mean=a=>a.reduce((q,v)=>q+v,0)/a.length,sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((q,v)=>q+(v-m)**2,0)/(a.length-1))};
const testable=l=>l.filter(i=>!U[i].ref);
function tq(df){let lo=0,hi=20;for(let i=0;i<60;i++){const m=(lo+hi)/2;S.tsf(m,df)>.05?lo=m:hi=m}return lo}
function intern(list){const r=S.internal(list,U).filter(x=>x.r);const xs=r.map(x=>x.r.x),n=xs.length,t=testable(list).map(tok);
 return {n,tok:mean(t),hc:mean(xs),sd:sd(xs),bar:mean(xs)+tq(n-1)*sd(xs)*Math.sqrt(1+1/n),r05:r.filter(x=>x.r.p<=.05).map(x=>x.id),r10:r.filter(x=>x.r.p<=.1).map(x=>x.id),per:r.map(x=>[x.id,tok(x.id),x.r.x,x.r.p])}}
function rej(tests,ref){let a=0,b=0,hs=[];for(const u of tests){const r=S.testVs(U[u],ref,U);if(r.p<=.05)a++;if(r.p<=.1)b++;hs.push(r.x)}return {a,b,n:tests.length,hc:mean(hs)}}
const L={S,U,C,tok,split,rule,mean,sd,testable,intern,rej,tq};
console.log('== Paper corpora: original vs split (>=1500 tokens: 3 pieces, 1000-1499: 2) ==');
const keys=['D','DtrH','DD','P','SucNar'],others=['GenJ','GenE','ExNar'];
const SP={};for(const k of keys)SP[k]=L.rule(C[k]);
const f=(x,d=2)=>x.toFixed(d);
const out={};
for(const k of keys){const a=L.intern(C[k]),b=L.intern(SP[k]);out[k]={a,b};
 console.log(`\n${k}: orig n${a.n} tok${f(a.tok,0)} HC${f(a.hc)} SD${f(a.sd)} bar${f(a.bar)} rej05 ${a.r05} rej10 ${a.r10}`);
 console.log(`${k}: split n${b.n} tok${f(b.tok,0)} HC${f(b.hc)} SD${f(b.sd)} bar${f(b.bar)} rej05 ${b.r05} rej10 ${b.r10}`);
 const lp=b.per.filter(p=>p[0].includes('~')).map(p=>p[0]+' '+p[1]+' '+f(p[2])+' p'+f(p[3],3));console.log('  split pieces:',lp.join(' | '));
 const lo=a.per.filter(p=>p[1]>=1000).map(p=>p[0]+' '+p[1]+' '+f(p[2])+' p'+f(p[3],3));console.log('  orig long:',lo.join(' | '));}
// as reference: test sets = split versions of keys + others
console.log('\nREFERENCE: rows ref (orig/split), cols test sets (split form). a=rej05 b=rej10');
const tests={};for(const k of keys)tests[k]=L.testable(SP[k]);for(const k of others)tests[k]=L.testable(C[k]);
for(const k of keys){for(const [lab,ref] of [['orig',C[k]],['split',SP[k]]]){let s=`${k} ${lab}:`;for(const t in tests){if(t===k||(k==='DD'&&(t==='D'||t==='DtrH'))||((t==='DD')&&(k==='D'||k==='DtrH')))continue;const r=L.rej(tests[t],ref);s+=` ${t} ${r.a}/${r.b}/${r.n}`}console.log(s)}}
{
const SP={};for(const k of ['D','DtrH','P','SucNar','DD'])SP[k]=L.rule(C[k]);
const paper=[...L.testable(C.D).map(i=>[i,'D']),...L.testable(C.DtrH).map(i=>[i,'DtrH']),...L.testable(C.P).map(i=>[i,'P'])];
for(const [lab,R] of [['orig',C],['split',SP]]){let ok=0,miss=[];for(const [u,t] of paper){let best=null,bp=-1;for(const k of ['D','DtrH','P']){const p=S.testVs(U[u],R[k],U).p;if(p>bp){bp=p;best=k}}if(best===t)ok++;else miss.push(u+'->'+best)}console.log(lab,'3-way attribution (whole chapters tested)',ok+'/'+paper.length,miss.join(' '))}
// split pieces names
for(const k in SP)for(const id of SP[k])if(id.includes('~'))console.log(id,U[id].ranges[0],'..',U[id].ranges.at(-1),L.tok(id));
}
console.log('\n== Gen-J(B) verses as reference at four unit sizes ==');{
const vs=[];for(const id of C.GenJ)vs.push(...S.verses(U[id].ranges));
const vt=vs.map(v=>S.ucount({ranges:[`${v[0]} ${v[1]}:${v[2]}`]}).tokens),tot=vt.reduce((a,b)=>a+b,0);
function chop(T){const k=Math.round(tot/T),ids=[];let s=0,acc=0,c=0;for(let p=0;p<vs.length;p++){acc+=vt[p];if(c<k-1&&acc>=tot*(c+1)/k){mk(s,p);s=p+1;c++}}mk(s,vs.length-1);
 function mk(a,b){const id='GJ'+T+'.'+ids.length;U[id]={ranges:vs.slice(a,b+1).map(v=>`${v[0]} ${v[1]}:${v[2]}`),ref:false};ids.push(id)}return ids}
const SP={};for(const k of ['D','DtrH','P','SucNar'])SP[k]=L.rule(C[k]);
const tests={};for(const k in SP)tests[k]=L.testable(SP[k]);tests.GenE=C.GenE;tests.ExNar=C.ExNar;
for(const T of [450,650,850,1100]){const ids=chop(T),a=L.intern(ids);let s=`T${T}: n${a.n} tok${a.tok.toFixed(0)} HC${a.hc.toFixed(2)} SD${a.sd.toFixed(2)} bar${a.bar.toFixed(2)} int05 ${a.r05.length} int10 ${a.r10.length} |`;
 let A=0,B=0,N=0;for(const t in tests){const r=L.rej(tests[t],ids);s+=` ${t} ${r.a}/${r.b}/${r.n}`;A+=r.a;B+=r.b;N+=r.n}console.log(s,`| all ${A}/${B}/${N}`)}
}
console.log('\n== Long chapters whole vs pieces ==');{
const SP={};for(const k of ['D','DtrH','DD','P','SucNar'])SP[k]=L.rule(C[k]);
const R={...SP,GenJ:C.GenJ,GenE:C.GenE,ExNar:C.ExNar},G=Object.keys(R);console.log(G.join(' '));
for(const id of ['Deut.28','1Kgs.8','Judg.6','2Kgs.23','Exod.29','2Sam.13','2Sam.19','1Kgs.1','1Kgs.2']){
 const t=L.tok(id),k=t>=1500?3:2;const ps=G.map(g=>S.testVs(U[id],R[g],U).p);console.log(id,t,'whole rej05',ps.filter(p=>p<=.05).length,'|',ps.map(p=>p.toFixed(3)).join(' '));
 for(const pc of SP.D.concat(SP.DtrH,SP.P,SP.SucNar).filter((x,i,a)=>x.startsWith(id+'~')&&a.indexOf(x)===i)){const q=G.map(g=>S.testVs(U[pc],R[g],U).p);console.log('  ',pc,L.tok(pc),'rej05',q.filter(p=>p<=.05).length,'|',q.map(p=>p.toFixed(3)).join(' '))}}
}
console.log('\n== Single units against every GTC ==');{
const G=['D','DtrH','DD','P','GenJ','GenE','ExNar','SucNar'];
const list=[...L.testable(C.D),...L.testable(C.DtrH),...L.testable(C.P),'Judg.6','Josh.2','Josh.10','Josh.24','Judg.4','Judg.9','1Sam.17','1Kgs.18','Gen.24','Gen.38'];
const rows=[];for(const u of [...new Set(list)]){const ps=G.map(k=>S.testVs(U[u],C[k],U).p);const t=L.tok(u);const srt=[...ps].sort((a,b)=>b-a);
 rows.push([u,t,G[ps.indexOf(srt[0])],srt[0],srt[1],ps.filter(p=>p<=.05).length,ps.filter(p=>p>.3).length,ps.map(p=>p.toFixed(3)).join(' ')])}
rows.sort((a,b)=>b[1]-a[1]);console.log('unit tok best bestp 2nd n<=.05 n>.3 |',G.join(' '));for(const r of rows)console.log(r.slice(0,3).join(' '),r[3].toFixed(3),r[4].toFixed(3),r[5],r[6],'|',r[7]);
}{
const G=['D','DtrH','DD','P','GenJ','GenE','ExNar','SucNar'];
const ch=Object.keys(S.chapterUnits()).filter(i=>{const t=L.tok(i);return t>=1100});
for(const u of ch){const ps=G.map(k=>S.testVs(U[u],C[k],U).p);const s=[...ps].sort((a,b)=>b-a);if(s[0]>=.15)console.log(u,L.tok(u),G[ps.indexOf(s[0])],s[0].toFixed(3),s[1].toFixed(3),ps.filter(p=>p<=.05).length,'|',ps.map(p=>p.toFixed(3)).join(' '))}
}
