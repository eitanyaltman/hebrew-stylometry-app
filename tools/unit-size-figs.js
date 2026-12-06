// Draws the five figures (and the table under figure 1) of validation note 3 (unit-size.html) from the engine and writes them into the page
// between <!--FIG:name--> and <!--/FIG:name--> markers. Run from the repo root: node tools/unit-size-figs.js (about a minute).
const {S,U,C,tok,rule,mean,testable,intern,rej}=require('./unit-size-lib.js');
const fs=require('fs');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const f2=x=>x.toFixed(2),fx=n=>Math.round(n).toLocaleString('en-US');
const nm=id=>{const [b,...r]=id.split('~')[0].split('.');const bk=b.replace(/^(\d)(Sam|Kgs)$/,'$1 $2');const h=id.includes('~')?id.split('~')[1]:'';return bk+' '+r.join(':')+h};
const SP={};for(const k of ['D','DtrH','DD','P','SucNar'])SP[k]=rule(C[k]);
const SHORT={D:'D*',DtrH:'DtrH*',DD:'D**',P:'P*',SucNar:'2Sam9-1K2',GenJ:'Gen-J(B)',GenE:'Gen-E(B)',ExNar:'Exod(NP)'};
const TXT='font-family="system-ui,sans-serif"';
const text=(x,y,s,o={})=>`<text x="${x}" y="${y}" ${TXT} font-size="${o.size||11}" fill="${o.fill||'var(--fg)'}" text-anchor="${o.anchor||'start'}"${o.weight?` font-weight="${o.weight}"`:''}>${esc(s)}</text>`;
const wrap=(w,h,label,body)=>`<div class="t"><svg viewBox="0 0 ${w} ${h}" style="width:100%;min-width:${Math.min(w,600)}px;height:auto;display:block" role="img" aria-label="${esc(label)}">${body}</svg></div>`;
const out={};

/* ---- Figure 1: one set of verses, four unit sizes: how many test units Gen-J(B) rejects, at 0.05 and 0.10 ---- */
{const vs=[];for(const id of C.GenJ)vs.push(...S.verses(U[id].ranges));
 const vt=vs.map(v=>S.ucount({ranges:[`${v[0]} ${v[1]}:${v[2]}`]}).tokens),tot=vt.reduce((a,b)=>a+b,0);
 const chop=T=>{const k=Math.round(tot/T),ids=[];let s=0,acc=0,c=0;const mk=(a,b)=>{const id='GJ'+T+'.'+ids.length;U[id]={ranges:vs.slice(a,b+1).map(v=>`${v[0]} ${v[1]}:${v[2]}`),ref:false};ids.push(id)};
  for(let p=0;p<vs.length;p++){acc+=vt[p];if(c<k-1&&acc>=tot*(c+1)/k){mk(s,p);s=p+1;c++}}mk(s,vs.length-1);return ids};
 const tests=[];for(const k of ['D','DtrH','P','SucNar'])tests.push(...testable(SP[k]));tests.push(...C.GenE,...C.ExNar);
 const rows=[450,650,850,1100].map(T=>{const ids=chop(T),a=intern(ids);let r5=0,r10=0;for(const t of tests){const p=S.testVs(U[t],ids,U).p;if(p<=.05)r5++;if(p<=.10)r10++}return {T,tk:a.tok,bar:a.bar,r5,r10,n:tests.length,units:a.n}});
 out.fig1=rows;
 const W=720,H=310,x0=70,pw=600,base=246,top=50,bw=46,gw=110,gap=(pw-4*gw)/3,mx=70;let g='';
 g+=text(x0-10,18,'Test units rejected (of '+rows[0].n+')',{size:11,fill:'var(--mut)'});
 g+=`<rect x="${x0+260}" y="8" width="12" height="12" rx="2" fill="var(--s1)"/>`+text(x0+278,18,'at 0.05',{size:11})+`<rect x="${x0+350}" y="8" width="12" height="12" rx="2" fill="var(--s1)" opacity=".45"/>`+text(x0+368,18,'at 0.10',{size:11});
 for(const v of [0,20,40,60]){const y=base-(v/mx)*(base-top);g+=`<line x1="${x0}" x2="${x0+pw}" y1="${y}" y2="${y}" stroke="var(--bd)" stroke-width="1"/>`+text(x0-8,y+4,v,{anchor:'end',size:10,fill:'var(--mut)'})}
 rows.forEach((r,i)=>{const gx=x0+i*(gw+gap);
  [[r.r5,'0.05',1,gx+4],[r.r10,'0.10',.45,gx+gw-bw-4]].forEach(([v,lv,op,x])=>{const h=(v/mx)*(base-top);
   g+=`<rect x="${x}" y="${base-h}" width="${bw}" height="${h}" rx="3" fill="var(--s1)" opacity="${op}"><title>Gen-J(B) cut to about ${fx(r.tk)} tokens per unit: rejects ${v} of ${r.n} test units at ${lv}; its 0.05 bar is HC ${f2(r.bar)}</title></rect>`;
   g+=text(x+bw/2,base-h-6,v,{anchor:'middle',size:lv==='0.05'?15:13,weight:600})});
  g+=text(gx+gw/2,base+18,'about '+fx(Math.round(r.tk/10)*10)+' tokens',{anchor:'middle',size:12,weight:600});
  g+=text(gx+gw/2,base+34,r.units+' units · bar '+f2(r.bar),{anchor:'middle',size:10.5,fill:'var(--mut)'})});
 g+=text(x0+pw/2,base+56,'Gen-J(B) verses cut into units of this size (same verses every time)',{anchor:'middle',size:11,fill:'var(--mut)'});
 out.svg1=wrap(W,H,'Bar chart: the same Gen-J(B) verses cut at four unit sizes reject '+rows.map(r=>r.r5+' (0.05) / '+r.r10+' (0.10)').join(', ')+' of '+rows[0].n+' test units',g)}

/* ---- Figure 5 and its table: Gen-J(B) verses as the TEST units, cut to 400-800 tokens (five cut sets per size), against four references as built ---- */
{const vs=[];for(const id of C.GenJ)vs.push(...S.verses(U[id].ranges));
 const vt=vs.map(v=>S.ucount({ranges:[`${v[0]} ${v[1]}:${v[2]}`]}).tokens),tot=vt.reduce((a,b)=>a+b,0),cum=[];let acc=0;for(const t of vt){acc+=t;cum.push(acc)}
 // cut set with phase ph: edges at (j+ph)*L tokens; with ph>0 the partial head and tail are dropped, so every unit is full size
 const cut=(T,ph)=>{const k=Math.round(tot/T),L=tot/k,ids=[];let st=ph>0?cum.findIndex(x=>x>=ph*L)+1:0,j=1;
  for(let p=st;p<vs.length;p++)if(cum[p]>=(j+ph)*L){const id=`GT${T}_${ph}_${ids.length}`;U[id]={ranges:vs.slice(st,p+1).map(v=>`${v[0]} ${v[1]}:${v[2]}`),ref:false};ids.push(id);st=p+1;j++}
  return ids};
 const refs=['DtrH','P','DD','ExNar'],col={DtrH:'var(--s1)',P:'var(--s3)',DD:'var(--s2)',ExNar:'var(--s4)'};
 const rows=[400,500,600,700,800].map(T=>{const r={T,n:0,tk:0,p:{}};for(const k of refs)r.p[k]=[0,0];
  for(const ph of [0,.2,.4,.6,.8]){const ids=cut(T,ph);r.n+=ids.length;for(const id of ids)r.tk+=S.ucount(U[id]).tokens;for(const k of refs){const q=rej(ids,C[k]);r.p[k][0]+=q.a;r.p[k][1]+=q.b}}
  r.tk/=r.n;for(const k of refs)r.p[k]=r.p[k].map(v=>100*v/r.n);return r});
 out.fig5=rows;
 const pc=v=>Math.round(v)+'%';
 out.tab5=`<div class="t"><table>
<tr><th></th><th colspan="4" class="n" style="text-align:center;border-bottom:2px solid var(--bd)">% of Gen-J(B) units rejected by each reference, at 0.05 / 0.10</th></tr>
<tr><th>Gen-J(B) unit size</th>${refs.map(k=>`<th class="n">${SHORT[k]}</th>`).join('')}</tr>
${rows.map(r=>`<tr><td>${r.T} <span class="m">(${r.n} units)</span></td>${refs.map(k=>`<td class="n" style="white-space:nowrap"><b>${pc(r.p[k][0])}</b> / ${pc(r.p[k][1])}</td>`).join('')}</tr>`).join('\n')}
</table></div>`;
 const W=720,H=330,x0=60,pw=480,top=30,base=270,sx=T=>x0+(T-400)/400*pw,sy=v=>base-v/100*(base-top);let g='';
 g+=text(x0-10,18,'% of Gen-J(B) units rejected',{size:11,fill:'var(--mut)'});
 for(const v of [0,25,50,75,100])g+=`<line x1="${x0}" x2="${x0+pw}" y1="${sy(v)}" y2="${sy(v)}" stroke="var(--bd)"/>`+text(x0-8,sy(v)+4,v+'%',{anchor:'end',size:10,fill:'var(--mut)'});
 for(const T of [400,500,600,700,800])g+=`<line x1="${sx(T)}" x2="${sx(T)}" y1="${base}" y2="${base+4}" stroke="var(--mut)"/>`+text(sx(T),base+17,T,{anchor:'middle',size:11,fill:'var(--mut)'});
 g+=`<rect x="${sx(600)}" y="${top}" width="${sx(700)-sx(600)}" height="${base-top}" fill="var(--s3)" opacity=".08"/>`+text((sx(600)+sx(700))/2,top+12,'600–700',{anchor:'middle',size:10,fill:'var(--mut)'});
 g+=text(x0+pw/2,base+36,'Gen-J(B) test unit size (tokens); the references stay as built (about 610–710 tokens per unit)',{anchor:'middle',size:11,fill:'var(--mut)'});
 const ends=[];
 for(const k of refs)for(const [li,dash,op,w] of [[1,'5 4',.55,2],[0,'',1,3]]){const pts=rows.map(r=>[sx(r.T),sy(r.p[k][li])]);
  g+=`<polyline points="${pts.map(q=>q.map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${col[k]}" stroke-width="${w}" opacity="${op}"${dash?` stroke-dasharray="${dash}"`:''}/>`;
  rows.forEach((r,i)=>g+=`<circle cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="${li?3:4.5}" fill="${col[k]}" opacity="${op}" stroke="var(--bg)" stroke-width="1"><title>Gen-J(B) units of about ${r.T} tokens: ${SHORT[k]} rejects ${pc(r.p[k][li])} at ${li?'0.10':'0.05'}</title></circle>`);
  if(!li)ends.push({k,y:pts[pts.length-1][1]})}
 ends.sort((a,b)=>a.y-b.y);for(let i=1;i<ends.length;i++)if(ends[i].y-ends[i-1].y<14)ends[i].y=ends[i-1].y+14;
 for(const e of ends)g+=text(x0+pw+10,e.y+4,SHORT[e.k],{size:12,weight:700,fill:col[e.k]});
 g+=`<line x1="${x0+pw+70}" x2="${x0+pw+96}" y1="${top+40}" y2="${top+40}" stroke="var(--mut)" stroke-width="3"/>`+text(x0+pw+100,top+44,'at 0.05',{size:10.5,fill:'var(--mut)'});
 g+=`<line x1="${x0+pw+70}" x2="${x0+pw+96}" y1="${top+58}" y2="${top+58}" stroke="var(--mut)" stroke-width="2" stroke-dasharray="5 4" opacity=".7"/>`+text(x0+pw+100,top+62,'at 0.10',{size:10.5,fill:'var(--mut)'});
 out.svg5=wrap(W,H,'Line chart: share of Gen-J(B) units rejected by DtrH*, P*, D** and Exod(NP) as the Gen-J(B) unit size grows from 400 to 800 tokens',g)}

/* ---- Figure 2: strip plot, published against split, per corpus ---- */
{const order=['D','DtrH','SucNar','P'],R=[];
 for(const k of order){const a=intern(C[k]),b=intern(SP[k]);R.push({k,lab:SHORT[k],pub:a,spl:b})}
 let mxv=0;for(const r of R)for(const q of [r.pub,r.spl]){for(const p of q.per)mxv=Math.max(mxv,p[2]);mxv=Math.max(mxv,q.bar)}
 const xmax=Math.ceil(mxv+0.3),W=760,lw=190,x0=lw,pw=W-lw-24,sx=v=>x0+(v/xmax)*pw,RH=58,GAP=16,top=64;let y=top,g='';
 const legY=14;
 g+=`<circle cx="${lw}" cy="${legY}" r="5" fill="var(--s2)"/>`+text(lw+10,legY+4,'published corpus',{size:11})
 +`<circle cx="${lw+120}" cy="${legY}" r="5" fill="var(--s1)"/>`+text(lw+130,legY+4,'split corpus (chapters of 1,000+ tokens halved)',{size:11})
 +`<circle cx="${lw}" cy="${legY+20}" r="5" fill="var(--bd)" stroke="var(--fg)" stroke-width="2"/>`+text(lw+10,legY+24,'rejected by own corpus at 0.05',{size:11})
 +`<line x1="${lw+190}" x2="${lw+210}" y1="${legY+20}" y2="${legY+20}" stroke="var(--mut)" stroke-dasharray="3 3"/>`+text(lw+216,legY+24,'a long chapter and its halves',{size:11})
 +`<line x1="${lw+385}" x2="${lw+385}" y1="${legY+14}" y2="${legY+27}" stroke="var(--fg)" stroke-width="2"/>`+text(lw+392,legY+24,'0.05 rejection bar',{size:11});
 const rowsG=[];
 R.forEach((r,ri)=>{const yp=y,ys=y+RH;
  const place=(q,yy,col,isSplit)=>{const dots=q.per.map(p=>({id:p[0],x:p[2],tk:p[1],p:p[3]})).sort((a,b)=>a.x-b.x);const lanes=[-1e9,-1e9,-1e9],off=[0,-15,15];
   for(const d of dots){let l=lanes.findIndex(v=>d.x-v>0.17);if(l<0)l=lanes.indexOf(Math.min(...lanes));lanes[l]=d.x;d.y=yy+RH/2+off[l]}
   return dots};
  r.dp=place(r.pub,yp,'var(--s2)',false);r.ds=place(r.spl,ys,'var(--s1)',true);
  r.yp=yp;r.ys=ys;y+=2*RH+GAP});
 const H=y+36;
 R.forEach((r,ri)=>{
  g+=`<rect x="0" y="${r.yp-4}" width="${W}" height="${2*RH+8}" fill="${ri%2?'transparent':'var(--fl)'}" opacity="${ri%2?0:.28}" rx="4"/>`;
  for(const [q,yy,lab,col] of [[r.pub,r.yp,'published','var(--s2)'],[r.spl,r.ys,'split','var(--s1)']]){
   g+=`<rect x="${sx(q.bar)}" y="${yy}" width="${x0+pw-sx(q.bar)}" height="${RH}" fill="var(--fl)" opacity=".75"/>`;
   g+=`<line x1="${sx(q.bar)}" x2="${sx(q.bar)}" y1="${yy}" y2="${yy+RH}" stroke="var(--fg)" stroke-width="2"/>`;
   g+=text(10,yy+RH/2-2,r.lab+' '+lab,{size:13,weight:700,fill:col});
   g+=text(10,yy+RH/2+13,q.n+' units · avg '+fx(q.tok)+' tok',{size:10.5,fill:'var(--mut)'});
   g+=text(10,yy+RH/2+26,'bar '+f2(q.bar)+' · SD '+f2(Math.sqrt(q.per.reduce((s,p)=>s+(p[2]-q.hc)**2,0)/(q.n-1))),{size:10.5,fill:'var(--mut)'})}
  const halves=r.ds.filter(d=>d.id.includes('~'));
  for(const h of halves){const whole=r.dp.find(d=>d.id===h.id.split('~')[0]);if(whole)g+=`<line x1="${sx(whole.x)}" y1="${whole.y}" x2="${sx(h.x)}" y2="${h.y}" stroke="var(--mut)" stroke-dasharray="3 3" stroke-width="1" opacity=".6"/>`}
  const dotsOf=(ds,col,q)=>{const labs=[];let sv='';
   for(const d of ds){const rejd=q.r05.includes(d.id),big=d.tk>=1000||d.id.includes('~');
    sv+=`<circle cx="${sx(d.x)}" cy="${d.y}" r="${big?6.5:4.5}" fill="${col}"${rejd?' stroke="var(--fg)" stroke-width="2.2"':' stroke="var(--bg)" stroke-width="1"'}><title>${esc(nm(d.id))} · ${fx(d.tk)} tokens · HC ${f2(d.x)} · p ${d.p<.001?'<0.001':d.p.toFixed(3)}${rejd?' · rejected at 0.05':''}</title></circle>`;
    if(big||rejd)labs.push({d,w:nm(d.id).length*5.6+4,pr:rejd?0:d.id.includes('~')?1:2})}
   const placed=[];labs.sort((a,b)=>a.pr-b.pr);
   for(const l of labs){const left=l.pr===0,x=left?sx(l.d.x)-11-l.w/2:sx(l.d.x),y=left?l.d.y+4:l.d.y-10;if(placed.some(q=>Math.abs(q.x-x)<(q.w+l.w)/2&&Math.abs(q.y-y)<11))continue;placed.push({x,y,w:l.w});sv+=text(left?sx(l.d.x)-11:x,y,nm(l.d.id),{anchor:left?'end':'middle',size:10,weight:left?600:400})}
   return sv};
  g+=dotsOf(r.dp,'var(--s2)',r.pub)+dotsOf(r.ds,'var(--s1)',r.spl)});
 const ay=y+4;g+=`<line x1="${x0}" x2="${x0+pw}" y1="${ay}" y2="${ay}" stroke="var(--bd)"/>`;
 for(let v=0;v<=xmax;v++)g+=`<line x1="${sx(v)}" x2="${sx(v)}" y1="${ay}" y2="${ay+4}" stroke="var(--mut)"/>`+text(sx(v),ay+16,v,{anchor:'middle',size:10,fill:'var(--mut)'});
 g+=text(x0+pw/2,ay+30,'HC of each unit against the rest of its own corpus (higher = less like the rest)',{anchor:'middle',size:11,fill:'var(--mut)'});
 out.svg2=wrap(W,ay+40,'Strip plot of each unit\'s internal HC for D*, DtrH*, the succession narrative and P*, published beside split',g);
 out.fig2=R.map(r=>({k:r.k,pub:{bar:r.pub.bar,n:r.pub.n,r05:r.pub.r05},spl:{bar:r.spl.bar,n:r.spl.n,r05:r.spl.r05}}))}

/* ---- Figure 3: how many Gen-J(B) units each reference rejects, published and split ---- */
{const tests=C.GenJ,rows=['D','DtrH','DD','SucNar','P'].map(k=>({k,a:rej(tests,C[k]).a,b:rej(tests,SP[k]).a,ta:intern(C[k]).tok,tb:intern(SP[k]).tok}));
 rows.sort((x,y)=>(y.b-y.a)-(x.b-x.a));out.fig3=rows;
 const W=720,lw=210,x0=lw,pw=400,N=tests.length,sx=v=>x0+(v/N)*pw,RH=62;let g='';
 g+=`<rect x="${lw}" y="6" width="12" height="12" rx="2" fill="var(--s2)"/>`+text(lw+18,16,'reference as published',{size:11})+`<rect x="${lw+160}" y="6" width="12" height="12" rx="2" fill="var(--s1)"/>`+text(lw+178,16,'same reference, long chapters halved',{size:11});
 rows.forEach((r,i)=>{const y=34+i*RH;
  g+=text(10,y+17,SHORT[r.k],{size:14,weight:700})+text(10,y+34,'avg unit '+fx(r.ta)+' → '+fx(r.tb)+' tokens',{size:10.5,fill:'var(--mut)'});
  for(const [v,col,dy,lab] of [[r.a,'var(--s2)',0,'published'],[r.b,'var(--s1)',24,'split']]){
   g+=`<rect x="${x0}" y="${y+dy}" width="${Math.max(2,sx(v)-x0)}" height="20" rx="3" fill="${col}"><title>${SHORT[r.k]} ${lab}: rejects ${v} of ${N} Gen-J(B) units at 0.05</title></rect>`+text(sx(v)+7,y+dy+15,v+' of '+N,{size:12,weight:600})}});
 g+=`<line x1="${x0}" x2="${x0}" y1="30" y2="${34+rows.length*RH-8}" stroke="var(--mut)"/>`;
 out.svg3=wrap(W,34+rows.length*RH+4,'Bar chart: Gen-J(B) units rejected at 0.05 by each reference, published against split',g)}

/* ---- Figure 4: single units against all eight reference corpora ---- */
{const keys=['D','DtrH','DD','P','GenJ','GenE','ExNar','SucNar'];
 const units=[['1Kgs.20','long'],['Deut.4','long'],['Josh.5','short'],['Josh.23','short']];
 const data=units.map(([u,t])=>({u,t,tk:tok(u),ps:keys.map(k=>({k,p:S.testVs(U[u],C[k],U).p,own:C[k].includes(u)}))}));out.fig4=data;
 const W=760,lw=200,x0=lw,pw=W-lw-30,sx=p=>x0+p*pw,RH=62,top=56;let g='';
 g+=`<rect x="${sx(0)}" y="${top-12}" width="${sx(.05)-sx(0)}" height="${units.length*RH+52}" fill="var(--fl)"/>`;
 g+=text(sx(.05)+4,top-16,'rejected at 0.05 (p ≤ 0.05)',{size:10,fill:'var(--mut)'});
 data.forEach((d,i)=>{const y=top+i*RH+(i>=2?40:0);
  if(i===0)g+=text(10,top-34,'Long units: one corpus stands out alone',{size:12,weight:700,fill:'var(--s3)'});
  if(i===2)g+=text(10,y-22,'Short units: a high p almost everywhere',{size:12,weight:700,fill:'var(--mut)'});
  g+=text(10,y+RH/2-4,nm(d.u),{size:13,weight:700})+text(10,y+RH/2+11,fx(d.tk)+' tokens',{size:10.5,fill:'var(--mut)'});
  g+=`<line x1="${x0}" x2="${x0+pw}" y1="${y+RH/2}" y2="${y+RH/2}" stroke="var(--bd)"/>`;
  const sorted=[...d.ps].sort((a,b)=>b.p-a.p),win=sorted[0],second=sorted[1];const lanes=[-1,-1,-1,-1,-1],off=[0,-11,11,-22,22];
  for(const q of [...d.ps].sort((a,b)=>a.p-b.p)){let l=lanes.findIndex(v=>q.p-v>0.035);if(l<0)l=0;lanes[l]=q.p;q.y=y+RH/2+off[l];
   const w=q===win;g+=`<circle cx="${sx(q.p)}" cy="${q.y}" r="${w?7:5}" fill="${w?'var(--s3)':'var(--s1)'}" opacity="${w?1:.8}" stroke="var(--bg)" stroke-width="1"><title>${esc(d.u)} against ${SHORT[q.k]}: p ${q.p<.001?'<0.001':q.p.toFixed(3)}${q.own?' (its own corpus, leave-one-out)':''}</title></circle>`}
  g+=text(Math.min(sx(win.p)+10,x0+pw-4),win.y-9,SHORT[win.k]+' '+win.p.toFixed(2)+(win.own?' (own corpus)':''),{size:10.5,weight:700,fill:'var(--fg)',anchor:sx(win.p)>x0+pw-120?'end':'start'});
  g+=text(x0+pw+0,y+RH-6,'next best '+second.p.toFixed(2)+', '+d.ps.filter(q=>q.p>.3).length+' of 8 above 0.30',{size:10,fill:'var(--mut)',anchor:'end'})});
 const ay=top+units.length*RH+40+22;g+=`<line x1="${x0}" x2="${x0+pw}" y1="${ay}" y2="${ay}" stroke="var(--bd)"/>`;
 for(const v of [0,.2,.4,.6,.8,1])g+=`<line x1="${sx(v)}" x2="${sx(v)}" y1="${ay}" y2="${ay+4}" stroke="var(--mut)"/>`+text(sx(v),ay+16,v.toFixed(1),{anchor:'middle',size:10,fill:'var(--mut)'});
 g+=text(x0+pw/2,ay+32,'p-value against each of the eight reference corpora (one dot per corpus; green = highest)',{anchor:'middle',size:11,fill:'var(--mut)'});
 out.svg4=wrap(W,ay+42,'Dot plot: p-values of four single units against eight reference corpora',g)}

fs.mkdirSync('/tmp/us',{recursive:true});fs.writeFileSync('/tmp/us/figs.json',JSON.stringify(out,null,1));
let h=fs.readFileSync('unit-size.html','utf8');
for(const [n,k] of [['fig1','svg1'],['fig2','svg2'],['fig3','svg3'],['fig4','svg4'],['fig5','svg5'],['tab5','tab5']]){const re=new RegExp(`<!--FIG:${n}-->[\\s\\S]*?<!--/FIG:${n}-->`);
 if(!re.test(h)){console.log('marker missing',n);continue}h=h.replace(re,()=>`<!--FIG:${n}-->${out[k]}<!--/FIG:${n}-->`)}
fs.writeFileSync('unit-size.html',h);console.log(JSON.stringify(out.fig1),'\n',JSON.stringify(out.fig5),'\n',JSON.stringify(out.fig2),'\n',JSON.stringify(out.fig3.map(r=>[r.k,r.a,r.b])),'\n',out.fig4.map(d=>d.u+' '+d.ps.map(q=>q.p.toFixed(3)).join(' ')).join('\n'));
