// Validation note 3 (unit-size.html): prints the numbers quoted there. Run from the repo root: node tools/unit-size-notes.js (a few minutes). The page itself is hand-written.
const {S,U,C,tok,split,rule,mean,sd,testable,intern,rej,tq}=require('./unit-size-lib.js');
const L={S,U,C,tok,split,rule,mean,sd,testable,intern,rej,tq};
console.log('== Paper corpora: original vs split (>=1000 tokens: 2 pieces) ==');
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
