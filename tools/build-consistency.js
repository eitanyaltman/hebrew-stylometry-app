// Usage (from repo root): node tools/build-consistency.js  -> writes consistency.html
// Memo: what the leave-one-out statistics say (and don't say) about how consistent a corpus is.
// Uses the same engine and data as the app; all features (the paper's setup). Takes about 10 seconds.
const fs = require('fs'), S = require('../stylo.js');
const idx = JSON.parse(fs.readFileSync('data/index.json')), base = JSON.parse(fs.readFileSync('data/corpora.json'));
S.init(idx);
const U = { ...S.chapterUnits(), ...base.units }, C = base.corpora;
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, sd = a => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fx = n => Math.round(n).toLocaleString('en-US'), f2 = x => x.toFixed(2), sg = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2);
const ch = (bk, f, t) => { const o = []; for (let c = f; c <= t; c++) o.push(bk + '.' + c); return o; };
const tinv = (df, a) => { let lo = 0, hi = 30; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (S.tsf(m, df) > a) lo = m; else hi = m; } return lo; };
const short = n => n.replace('Genesis', 'Gen').replace('Exodus', 'Exod').replace('Leviticus', 'Lev').replace('Numbers', 'Num').replace('Deuteronomy', 'Deut').replace('Joshua', 'Josh').replace('Judges', 'Judg').replace('Samuel', 'Sam').replace('Kings', 'Kgs');

// ---------- corpora ----------
const CO = [ // [label, cohort, units, why]
  ['D*', 'gtc', C.D.units, 'Paper GTC (Deuteronomy, old layer).'],
  ['DtrH*', 'gtc', C.DtrH.units, 'Paper GTC (Deuteronomistic History).'],
  ['P*', 'gtc', C.P.units, 'Paper GTC (Priestly); its auxiliary narration is a reference-only unit and is not tested.'],
  ['Gen-J*(JB)', 'hom', C.GenJ.units, 'Genesis J verses following Baden; units packed from whole verses.'],
  ['2 Sam 9-20', 'hom', ch('2Sam', 9, 20), 'The Court History / Succession Narrative, a classic single-author block.'],
  ['Deut 12-26', 'hom', ch('Deut', 12, 26), 'The Deuteronomic law code.'],
  ['Numbers', 'het', S.chapters('Num').map(c => 'Num.' + c), 'Whole book: priestly law and lists, older narrative, poetry.'],
  ['Lev 17-26', 'het', ch('Lev', 17, 26), 'The Holiness Code: H material with redactional layers, law and exhortation.'],
  ['P* + DtrH*', 'het', [...new Set([...C.P.units, ...C.DtrH.units])], 'Deliberate smash-up of two paper GTCs.'],
  ['P* + D*', 'het', [...new Set([...C.P.units, ...C.D.units])], 'Deliberate smash-up of two paper GTCs.'],
];
const COH = { gtc: 'Paper GTC', hom: 'Homogeneous control', het: 'Heterogeneous control' };
const run = (ids, UU) => S.internal(ids, UU).filter(x => x.r).map(q => ({ id: q.id, x: q.r.x, p: q.r.p, tok: S.ucount(UU[q.id]).tokens }));
const D = {};
for (const [k, coh, ids, why] of CO) { const r = run(ids, U), xs = r.map(q => q.x), n = r.length;
  D[k] = { k, coh, why, r, n, tok: mean(r.map(q => q.tok)), total: r.reduce((a, q) => a + q.tok, 0), mean: mean(xs), sd: sd(xs), max: Math.max(...xs),
    r5: r.filter(q => q.p <= .05).length, r10: r.filter(q => q.p <= .10).length, bar: mean(xs) + tinv(n - 1, .05) * sd(xs) * Math.sqrt(1 + 1 / n) }; }

// ---------- size effect: re-cut the homogeneous controls into equal-token chunks ----------
const vt = ([b, c, v]) => { const a = idx.books[b][c + '.' + v]; let n = 0; for (let i = 1; i < a.length; i += 2) n += a[i]; return n; };
const RC = [];
for (const k of ['Gen-J*(JB)', '2 Sam 9-20', 'Deut 12-26']) { const ids = CO.find(c => c[0] === k)[2], vs = [];
  for (const id of ids) if (!U[id].ref) for (const v of S.verses(U[id].ranges)) vs.push(v);
  const t = vs.map(vt), tot = t.reduce((a, b) => a + b, 0);
  for (const tgt of [400, 600, 800, 1000]) { const pts = [];
    for (const off of [0, .5]) { const n = Math.round(tot / tgt), sz = tot / n; let rot = 0, acc = 0; while (off && acc < sz * off) { acc += t[rot]; rot++; }
      const ord = [...vs.keys()].slice(rot).concat([...vs.keys()].slice(0, rot)), UU = { ...U }, cid = []; let cur = [], ct = 0;
      const push = () => { const id = 'RC' + cid.length; UU[id] = { name: id, ranges: cur.map(j => vs[j][0] + ' ' + vs[j][1] + ':' + vs[j][2]), ref: false }; cid.push(id); cur = []; ct = 0; };
      for (const j of ord) { cur.push(j); ct += t[j]; if (ct >= sz && cid.length < n - 1) push(); } if (cur.length) push();
      const r = run(cid, UU), xs = r.map(q => q.x); pts.push({ n: r.length, tok: mean(r.map(q => q.tok)), mean: mean(xs), sd: sd(xs), r5: r.filter(q => q.p <= .05).length, r10: r.filter(q => q.p <= .10).length }); }
    RC.push({ k, tgt, cuts: pts, tok: mean(pts.map(p => p.tok)), mean: mean(pts.map(p => p.mean)), sd: mean(pts.map(p => p.sd)) }); } }
// within-text slope (each text gets its own intercept)
let sxy = 0, sxx = 0; for (const k of ['Gen-J*(JB)', '2 Sam 9-20', 'Deut 12-26']) { const p = RC.filter(r => r.k === k), mx = mean(p.map(r => r.tok)), my = mean(p.map(r => r.mean)); p.forEach(r => { sxy += (r.tok - mx) * (r.mean - my); sxx += (r.tok - mx) ** 2; }); }
const BFIT = sxy / sxx, B = 1.47 / 1000, REF = 600, CAP = [400, 1000]; // B is pinned to the app's SZ (1.47, fitted on the 2026-12-02 corpora); BFIT is today's refit, reported only. Unit sizes are capped to the range the slope was measured on
const capT = t => Math.max(CAP[0], Math.min(CAP[1], t)), adjX = (x, t, b = B) => x - b * (capT(t) - REF);
for (const k in D) { const d = D[k]; d.r.forEach(q => { q.adj = adjX(q.x, q.tok); q.lin = q.x - B * (q.tok - REF); }); d.adj = mean(d.r.map(q => q.adj)); }
const keys = Object.keys(D), by = c => keys.filter(k => D[k].coh === c);
const homAdj = [...by('hom'), 'D*', 'DtrH*'].map(k => D[k].adj), hetAdj = by('het').map(k => D[k].adj);
const homMax = Math.max(...homAdj), hetMin = Math.min(...hetAdj), homSD = [...by('hom'), 'D*', 'DtrH*'].map(k => D[k].sd), hetSD = by('het').map(k => D[k].sd);

// ---------- adjusted SD: same per-unit correction as the adjusted mean, then the SD ----------
for (const k in D) { D[k].asd = sd(D[k].r.map(q => q.adj)); D[k].lsd = sd(D[k].r.map(q => q.lin)); }
const homK = [...by('hom'), 'D*', 'DtrH*'], homASD = homK.map(k => D[k].asd), hetASD = by('het').map(k => D[k].asd);

// ---------- chop test: split every unit over 1,000 tokens in half and re-run ----------
const CHOP = [];
for (const k of ['D*', 'DtrH*', 'Numbers', 'Lev 17-26']) { const ids = CO.find(c => c[0] === k)[2], UU = { ...U }, L = [], big = [];
  for (const id of ids) { const u = U[id]; if (u.ref || S.ucount(u).tokens <= 1000) { L.push(id); continue; }
    const vs = S.verses(u.ranges), t = vs.map(vt), tot = t.reduce((a, b) => a + b, 0); let acc = 0, j = 0;
    for (; j < vs.length; j++) { if (acc + t[j] / 2 >= tot / 2) break; acc += t[j]; } j = Math.max(1, Math.min(vs.length - 1, j));
    const mk = (a, z, sfx) => { const nid = id + sfx; UU[nid] = { name: short(u.name) + sfx, ranges: vs.slice(a, z).map(v => v[0] + ' ' + v[1] + ':' + v[2]), ref: false }; L.push(nid); };
    mk(0, j, 'a'); mk(j, vs.length, 'b'); big.push(short(u.name)); }
  const r = run(L, UU), xs = r.map(q => q.x), adj = r.map(q => adjX(q.x, q.tok)), d = D[k];
  CHOP.push({ k, lsd0: d.lsd, coh: d.coh, big, n0: d.n, n1: r.length, tsd0: sd(d.r.map(q => q.tok)), tsd1: sd(r.map(q => q.tok)), sd0: d.sd, asd0: d.asd, sd1: sd(xs), asd1: sd(adj), adj0: d.adj, adj1: mean(adj), r50: d.r5, r51: r.filter(q => q.p <= .05).length }); }
const gapLin = CHOP.map(c => Math.abs(c.lsd0 - c.sd1)), gapRaw = CHOP.map(c => Math.abs(c.sd0 - c.sd1)), gapAdj = CHOP.map(c => Math.abs(c.asd0 - c.sd1)), adjShift = Math.max(...CHOP.map(c => Math.abs(c.adj1 - c.adj0)));

// ---------- slope sensitivity: re-cut the homogeneous controls at 1,200 and 1,500 tokens too ----------
const RCX = [];
for (const k of ['Gen-J*(JB)', '2 Sam 9-20', 'Deut 12-26']) { const ids = CO.find(c => c[0] === k)[2], vs = [];
  for (const id of ids) if (!U[id].ref) for (const v of S.verses(U[id].ranges)) vs.push(v);
  const t = vs.map(vt), tot = t.reduce((a, b) => a + b, 0);
  for (const tgt of [1200, 1500]) { const pts = [];
    for (const off of [0, .5]) { const n = Math.round(tot / tgt), sz = tot / n; let rot = 0, acc = 0; while (off && acc < sz * off) { acc += t[rot]; rot++; }
      const ord = [...vs.keys()].slice(rot).concat([...vs.keys()].slice(0, rot)), UU = { ...U }, cid = []; let cur = [], ct = 0;
      const push = () => { const id = 'RX' + cid.length; UU[id] = { name: id, ranges: cur.map(j => vs[j][0] + ' ' + vs[j][1] + ':' + vs[j][2]), ref: false }; cid.push(id); cur = []; ct = 0; };
      for (const j of ord) { cur.push(j); ct += t[j]; if (ct >= sz && cid.length < n - 1) push(); } if (cur.length) push();
      const r = run(cid, UU); pts.push({ tok: mean(r.map(q => q.tok)), mean: mean(r.map(q => q.x)) }); }
    RCX.push({ k, tgt, tok: mean(pts.map(p => p.tok)), mean: mean(pts.map(p => p.mean)) }); } }
const fitB = rows => { let a = 0, b = 0; for (const k of ['Gen-J*(JB)', '2 Sam 9-20', 'Deut 12-26']) { const p = rows.filter(r => r.k === k), mx = mean(p.map(r => r.tok)), my = mean(p.map(r => r.mean)); p.forEach(r => { a += (r.tok - mx) * (r.mean - my); b += (r.tok - mx) ** 2; }); } return a / b; };
const SLOPES = [['400–1,000 (used)', B], ['400–1,200', fitB(RC.concat(RCX.filter(r => r.tgt === 1200)))], ['400–1,500', fitB(RC.concat(RCX))]];
const asdAt = (k, b) => sd(D[k].r.map(q => adjX(q.x, q.tok, b))), adjAt = (k, b) => mean(D[k].r.map(q => adjX(q.x, q.tok, b)));
const slopeSD = Math.max(...keys.flatMap(k => SLOPES.map(([, b]) => Math.abs(asdAt(k, b) - D[k].asd)))), slopeAdj = Math.max(...keys.flatMap(k => SLOPES.map(([, b]) => Math.abs(adjAt(k, b) - D[k].adj))));
console.error({ chop: CHOP.map(c => [c.k, c.sd0.toFixed(2), c.asd0.toFixed(2), c.sd1.toFixed(2)]), slopes: SLOPES.map(x => (x[1] * 1000).toFixed(2)), slopeSD, slopeAdj });

// ---------- P* detail ----------
const P = D['P*'], homUnitMax = Math.max(...by('hom').flatMap(k => D[k].r.map(q => q.adj)));
const pAbove = P.r.filter(q => q.adj > homUnitMax).length, pSorted = [...P.r].sort((a, b) => b.adj - a.adj), pTop = pSorted.slice(0, 5).map(q => short(U[q.id].name));
const pDrop3 = mean(pSorted.slice(3).map(q => q.adj));
const cross = {}; for (const a of ['D', 'DtrH', 'P']) for (const b of ['D', 'DtrH', 'P']) if (a !== b) { let r5 = 0, n = 0;
  for (const id of C[b].units.filter(i => !U[i].ref)) { const r = S.testVs(U[id], C[a].units, U); if (!r) continue; n++; if (r.p <= .05) r5++; } cross[a + '|' + b] = { r5, n }; }
const pooledRej = k => D[k].r.filter(q => q.p <= .05).map(q => short(U[q.id].name));
const oneD = id => { const r = S.testVs(U[id], C.P.units, U); return r; };
console.error({ B: B * 1000, homMax, hetMin, P: P.adj, pAbove, pDrop3, cross });

// ---------- charts ----------
const COL = { gtc: 'var(--s3)', hom: 'var(--s1)', het: 'var(--s2)' };
const legend = `<div class="lg"><span><svg viewBox="0 0 14 14"><rect width="14" height="14" rx="3" fill="var(--s3)"/></svg> Paper GTC</span><span><svg viewBox="0 0 14 14"><rect width="14" height="14" rx="3" fill="var(--s1)"/></svg> Homogeneous control</span><span><svg viewBox="0 0 14 14"><rect width="14" height="14" rx="3" fill="var(--s2)"/></svg> Heterogeneous control</span></div>`;
// Fig 1: paired horizontal bars, raw (gray) and size-adjusted (cohort colour), sorted by adjusted
function fig1() { const rows = [...keys].sort((a, b) => D[a].adj - D[b].adj), W = 640, L = 96, R = 40, rh = 30, T = 18, H = T + rows.length * rh + 42, mx = 5, sx = v => L + v / mx * (W - L - R);
  let g = ''; for (let v = 0; v <= mx; v++) g += `<line class="gr" x1="${sx(v)}" x2="${sx(v)}" y1="${T - 4}" y2="${H - 38}"/><text class="tk" x="${sx(v)}" y="${H - 24}" text-anchor="middle">${v}</text>`;
  const iy = rows.findIndex(k => D[k].adj >= hetMin); // gap band between clusters
  g += `<rect x="${sx(homMax)}" y="${T - 4}" width="${sx(hetMin) - sx(homMax)}" height="${H - 38 - T + 4}" fill="var(--bd)" opacity=".35"/><text class="tk" x="${(sx(homMax) + sx(hetMin)) / 2}" y="${T - 7}" text-anchor="middle">gap</text>`;
  rows.forEach((k, i) => { const d = D[k], y = T + i * rh;
    g += `<text class="ax" x="${L - 8}" y="${y + 15}" text-anchor="end"${d.k === 'P*' ? ' font-weight="700"' : ''}>${esc(k)}</text>`;
    g += `<g tabindex="0"><title>${esc(k)} (${COH[d.coh]}): raw mean HC ${f2(d.mean)} at ${fx(d.tok)} tokens per unit; size-adjusted to ${REF} tokens ${f2(d.adj)}</title>`;
    g += `<rect x="${L}" y="${y + 2}" width="${sx(d.mean) - L}" height="8" rx="2" fill="var(--mut)" opacity=".45"/>`;
    g += `<rect x="${L}" y="${y + 12}" width="${sx(d.adj) - L}" height="12" rx="3" fill="${COL[d.coh]}"/></g>`;
    g += `<text class="tk" x="${sx(d.adj) + 4}" y="${y + 22}">${f2(d.adj)}</text>`; });
  g += `<text class="ax" x="${(L + W - R) / 2}" y="${H - 4}" text-anchor="middle">Mean leave-one-out HC</text>`;
  return `<figure><figcaption><b>Figure 1. Mean HC, raw (thin gray bar) and size-adjusted to ${REF} tokens per unit (coloured bar).</b> Sorted by the adjusted value. The shaded band is the gap between the highest homogeneous corpus and the lowest heterogeneous one.</figcaption>${legend}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart of mean HC, raw and size-adjusted, for ten corpora. Values are in Table 2.">${g}</svg></figure>`; }
// Fig 2: SD dot plot
function fig2() { const rows = [...keys].sort((a, b) => D[a].sd - D[b].sd), W = 640, L = 96, R = 40, rh = 24, T = 10, H = T + rows.length * rh + 42, lo = 0.4, hi = 1.5, sx = v => L + (v - lo) / (hi - lo) * (W - L - R);
  let g = ''; for (let v = 0.4; v <= 1.501; v += .2) g += `<line class="gr" x1="${sx(v)}" x2="${sx(v)}" y1="${T}" y2="${H - 38}"/><text class="tk" x="${sx(v)}" y="${H - 24}" text-anchor="middle">${v.toFixed(1)}</text>`;
  rows.forEach((k, i) => { const d = D[k], y = T + i * rh + 12;
    g += `<text class="ax" x="${L - 8}" y="${y + 4}" text-anchor="end"${d.k === 'P*' ? ' font-weight="700"' : ''}>${esc(k)}</text><line class="gr" x1="${L}" x2="${sx(d.sd)}" y1="${y}" y2="${y}"/>`;
    g += `<circle cx="${sx(d.sd)}" cy="${y}" r="6" fill="${COL[d.coh]}" stroke="var(--bg)" stroke-width="2"><title>${esc(k)} (${COH[d.coh]}): SD of HC ${f2(d.sd)} over ${d.n} units</title></circle><text class="tk" x="${sx(d.sd) + 10}" y="${y + 4}">${f2(d.sd)}</text>`; });
  g += `<text class="ax" x="${(L + W - R) / 2}" y="${H - 4}" text-anchor="middle">SD of the units' HC</text>`;
  return `<figure><figcaption><b>Figure 2. Spread (SD) of the units' HC.</b> The groups barely separate; P* sits in the narrow gap between them.</figcaption>${legend}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Dot plot of the SD of HC for ten corpora. Values are in Table 2.">${g}</svg></figure>`; }
// Fig 3: strip plot of each unit's HC with the corpus's own rejection bar
function fig3() { const rows = [...by('gtc'), ...by('hom'), ...by('het')], W = 640, L = 96, R = 70, rh = 30, T = 10, H = T + rows.length * rh + 42, lo = 0, hi = 8, sx = v => L + (v - lo) / (hi - lo) * (W - L - R);
  let g = ''; for (let v = 0; v <= 8; v++) g += `<line class="gr" x1="${sx(v)}" x2="${sx(v)}" y1="${T}" y2="${H - 38}"/><text class="tk" x="${sx(v)}" y="${H - 24}" text-anchor="middle">${v}</text>`;
  rows.forEach((k, i) => { const d = D[k], y = T + i * rh + 15;
    g += `<text class="ax" x="${L - 8}" y="${y + 4}" text-anchor="end"${d.k === 'P*' ? ' font-weight="700"' : ''}>${esc(k)}</text>`;
    d.r.forEach((q, j) => { const jy = y + ((j * 7) % 13) - 6; g += `<circle cx="${sx(q.x).toFixed(1)}" cy="${jy}" r="${q.p <= .05 ? 4.5 : 3.2}" fill="${COL[d.coh]}" opacity="${q.p <= .05 ? 1 : .75}"${q.p <= .05 ? ' stroke="var(--fg)" stroke-width="1.5"' : ''}><title>${esc(short(U[q.id].name))} in ${esc(k)}: HC ${f2(q.x)}, ${fx(q.tok)} tokens, internal p ${q.p < .01 ? q.p.toExponential(1) : f2(q.p)}</title></circle>`; });
    g += `<line x1="${sx(d.bar)}" x2="${sx(d.bar)}" y1="${y - 11}" y2="${y + 11}" stroke="var(--fg)" stroke-width="2"><title>${esc(k)}: HC needed for rejection at 0.05 ≈ ${f2(d.bar)}</title></line>`;
    g += `<text class="tk" x="${W - R + 6}" y="${y + 4}">${d.r5}/${d.n} rejected</text>`; });
  g += `<text class="ax" x="${(L + W - R) / 2}" y="${H - 4}" text-anchor="middle">Each unit's leave-one-out HC (dots) and the corpus's own 0.05 rejection bar (black tick)</text>`;
  return `<figure><figcaption><b>Figure 3. The internal rejection paradox.</b> Heterogeneous corpora score higher, but their rejection bar moves right with them, so about as few units cross it. Outlined dots are the units rejected at 0.05. A member is tested against the corpus without itself, so its own bar sits a little left of the tick drawn here (the bar an outside text would face); that is why a rejected dot can fall just short of it.</figcaption>${legend}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Strip plot of each unit's HC for ten corpora, with each corpus's rejection threshold. Values are in Table 3.">${g}</svg></figure>`; }
// Fig 4: HC versus unit size when the same text is re-cut
function fig4() { const W = 640, H = 300, M = { l: 44, r: 110, t: 12, b: 40 }, x0 = 300, x1 = 1100, y0 = 1.5, y1 = 4, sx = v => M.l + (v - x0) / (x1 - x0) * (W - M.l - M.r), sy = v => H - M.b - (v - y0) / (y1 - y0) * (H - M.t - M.b);
  let g = ''; for (let v = 400; v <= 1000; v += 200) g += `<line class="gr" x1="${sx(v)}" x2="${sx(v)}" y1="${M.t}" y2="${H - M.b}"/><text class="tk" x="${sx(v)}" y="${H - M.b + 14}" text-anchor="middle">${v}</text>`;
  for (let v = 1.5; v <= 4.01; v += .5) g += `<line class="gr" x1="${M.l}" x2="${W - M.r}" y1="${sy(v)}" y2="${sy(v)}"/><text class="tk" x="${M.l - 5}" y="${sy(v) + 3}" text-anchor="end">${v.toFixed(1)}</text>`;
  const SH = ['circle', 'rect', 'tri'];
  ['Gen-J*(JB)', '2 Sam 9-20', 'Deut 12-26'].forEach((k, ii) => { const p = RC.filter(r => r.k === k);
    g += `<polyline fill="none" stroke="var(--s1)" stroke-width="2" points="${p.map(r => sx(r.tok).toFixed(1) + ',' + sy(r.mean).toFixed(1)).join(' ')}"/>`;
    p.forEach(r => { const x = sx(r.tok), y = sy(r.mean), t = `<title>${esc(k)} re-cut to about ${r.tgt} tokens: mean HC ${f2(r.mean)}, SD ${f2(r.sd)} (average of two cuts)</title>`;
      g += SH[ii] === 'circle' ? `<circle cx="${x}" cy="${y}" r="5" fill="var(--s1)" stroke="var(--bg)" stroke-width="2">${t}</circle>` : SH[ii] === 'rect' ? `<rect x="${x - 4.5}" y="${y - 4.5}" width="9" height="9" fill="var(--s1)" stroke="var(--bg)" stroke-width="2">${t}</rect>` : `<path d="M${x} ${y - 6}L${x + 5.5} ${y + 4}L${x - 5.5} ${y + 4}Z" fill="var(--s1)" stroke="var(--bg)" stroke-width="2">${t}</path>`; });
    const l = p[p.length - 1]; g += `<text class="tk" x="${sx(l.tok) + 9}" y="${sy(l.mean) + 4}">${esc(k)}</text>`; });
  g += `<text class="ax" x="${(M.l + W - M.r) / 2}" y="${H - 6}" text-anchor="middle">Mean tokens per unit</text><text class="ax" transform="translate(12 ${(M.t + H - M.b) / 2}) rotate(-90)" text-anchor="middle">Mean HC</text>`;
  return `<figure><figcaption><b>Figure 4. The same text, cut into bigger units, scores higher.</b> Each line is one homogeneous control re-cut into equal-token chunks (average of two cut positions).</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Line chart of mean HC against unit size for three re-cut texts. Values are in Table 1.">${g}</svg></figure>`; }

// Fig 5: chop test, per corpus: raw SD before (hollow), adjusted SD before (diamond), raw SD after chopping (filled)
function fig5() { const W = 640, L = 96, R = 30, rh = 40, T = 14, H = T + CHOP.length * rh + 42, x0 = .5, x1 = 1.4, sx = v => L + (v - x0) / (x1 - x0) * (W - L - R);
  let g = ''; for (let v = .6; v <= 1.401; v += .2) g += `<line class="gr" x1="${sx(v)}" x2="${sx(v)}" y1="${T}" y2="${H - 38}"/><text class="tk" x="${sx(v)}" y="${H - 24}" text-anchor="middle">${v.toFixed(1)}</text>`;
  CHOP.forEach((c, i) => { const y = T + i * rh + 16;
    g += `<text class="ax" x="${L - 8}" y="${y + 4}" text-anchor="end">${esc(c.k)}</text><line x1="${sx(c.sd0)}" x2="${sx(c.sd1)}" y1="${y}" y2="${y}" stroke="var(--mut)" stroke-width="2"/>`;
    g += `<circle cx="${sx(c.sd0)}" cy="${y}" r="6" fill="var(--bg)" stroke="var(--mut)" stroke-width="2"><title>${esc(c.k)}: raw SD with original units ${f2(c.sd0)}</title></circle>`;
    g += `<circle cx="${sx(c.sd1)}" cy="${y}" r="6" fill="${COL[c.coh]}" stroke="var(--bg)" stroke-width="2"><title>${esc(c.k)}: raw SD after splitting ${esc(c.big.join(', '))} ${f2(c.sd1)}</title></circle>`;
    const dx = sx(c.asd0); g += `<path d="M${dx} ${y - 8}L${dx + 7} ${y}L${dx} ${y + 8}L${dx - 7} ${y}Z" fill="none" stroke="var(--fg)" stroke-width="2"><title>${esc(c.k)}: size-adjusted SD with original units ${f2(c.asd0)}</title></path>`; });
  g += `<text class="ax" x="${(L + W - R) / 2}" y="${H - 4}" text-anchor="middle">SD of the units' HC</text>`;
  const lg = `<div class="lg"><span><svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="5" fill="none" stroke="var(--mut)" stroke-width="2"/></svg> Raw SD, original units</span><span><svg viewBox="0 0 14 14"><path d="M7 1L13 7L7 13L1 7Z" fill="none" stroke="var(--fg)" stroke-width="2"/></svg> Size-adjusted SD, original units</span><span><svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" fill="var(--s3)"/></svg> Raw SD after splitting long units (cohort colour)</span></div>`;
  return `<figure><figcaption><b>Figure 5. The chop test.</b> Splitting the long units moves the raw SD (circle to dot) to about where the size adjustment had predicted (diamond).</figcaption>${lg}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Dot plot comparing raw SD, size-adjusted SD and SD after splitting long units for four corpora. Values are in Table 5.">${g}</svg></figure>`; }
// ---------- tables ----------
const tr = (cells, cls = '') => `<tr${cls}>${cells.join('')}</tr>`, td = (v, n) => `<td${n ? ' class="n"' : ''}>${v}</td>`;
const order = [...by('gtc'), ...by('hom'), ...by('het')];
const t0 = `<table><tr><th>Corpus</th><th>Cohort</th><th class="n">Units tested</th><th class="n">Tokens</th><th class="n">Mean tokens per unit</th><th>Why it is here</th></tr>${order.map(k => { const d = D[k]; return tr([td(`<b>${esc(k)}</b>`), td(COH[d.coh]), td(d.n, 1), td(fx(d.total), 1), td(fx(d.tok), 1), td(esc(d.why))]); }).join('')}</table>`;
const t1 = `<table><tr><th>Text</th><th class="n">Target size</th><th class="n">Units</th><th class="n">Mean tokens per unit</th><th class="n">Mean HC (cut A / cut B)</th><th class="n">SD (cut A / cut B)</th><th class="n">Rejected at 0.05 (A / B)</th></tr>${RC.map(r => tr([td(esc(r.k)), td('~' + r.tgt, 1), td(r.cuts[0].n, 1), td(fx(r.tok), 1), td(r.cuts.map(c => f2(c.mean)).join(' / '), 1), td(r.cuts.map(c => f2(c.sd)).join(' / '), 1), td(r.cuts.map(c => c.r5).join(' / '), 1)])).join('')}</table>`;
const t2 = `<table><tr><th>Corpus</th><th>Cohort</th><th class="n">Mean tokens per unit</th><th class="n">Mean HC (raw)</th><th class="n">Mean HC adjusted to ${REF} tokens</th><th class="n">SD of HC</th><th class="n">SD adjusted to ${REF} tokens</th><th class="n">Highest unit HC</th></tr>${[...keys].sort((a, b) => D[a].adj - D[b].adj).map(k => { const d = D[k]; return tr([td(`<b>${esc(k)}</b>`), td(COH[d.coh]), td(fx(d.tok), 1), td(f2(d.mean), 1), td(`<b>${f2(d.adj)}</b>`, 1), td(f2(d.sd), 1), td(`<b>${f2(d.asd)}</b>`, 1), td(f2(d.max), 1)]); }).join('')}</table>`;
const t5 = `<table><tr><th>Corpus</th><th>Units split (over 1,000 tokens)</th><th class="n">Units</th><th class="n">SD of unit size, tokens</th><th class="n">Raw SD</th><th class="n">Adjusted SD, uncapped</th><th class="n">Adjusted SD (capped)</th><th class="n">Raw SD after split</th><th class="n">Adjusted mean HC (before → after)</th><th class="n">Rejected at 0.05 (before → after)</th></tr>${CHOP.map(c => tr([td(`<b>${esc(c.k)}</b>`), td(esc(c.big.join(', '))), td(c.n0 + ' → ' + c.n1, 1), td(fx(c.tsd0) + ' → ' + fx(c.tsd1), 1), td(f2(c.sd0), 1), td(f2(c.lsd0), 1), td(`<b>${f2(c.asd0)}</b>`, 1), td(`<b>${f2(c.sd1)}</b>`, 1), td(f2(c.adj0) + ' → ' + f2(c.adj1), 1), td(c.r50 + ' → ' + c.r51, 1)])).join('')}</table>`;
const t6 = `<table><tr><th>Corpus</th><th class="n">Raw SD</th>${SLOPES.map(([l, b]) => `<th class="n">Adjusted SD, slope ${(b * 1000).toFixed(2)}<br><span class="m">fitted ${l}</span></th>`).join('')}</tr>${[...keys].sort((a, b) => D[a].asd - D[b].asd).map(k => tr([td(`<b>${esc(k)}</b>`), td(f2(D[k].sd), 1), ...SLOPES.map(([, b]) => td(f2(asdAt(k, b)), 1))])).join('')}</table>`;
const t3 = `<table><tr><th>Corpus</th><th>Cohort</th><th class="n">Mean HC</th><th class="n">SD</th><th class="n">HC needed to reject at 0.05 (approx.)</th><th class="n">Rejected at 0.05</th><th class="n">Rejected at 0.10</th></tr>${order.map(k => { const d = D[k]; return tr([td(`<b>${esc(k)}</b>`), td(COH[d.coh]), td(f2(d.mean), 1), td(f2(d.sd), 1), td(f2(d.bar), 1), td(d.r5 + '/' + d.n, 1), td(d.r10 + '/' + d.n, 1)]); }).join('')}</table>`;
const cr = (a, b) => { const c = cross[a + '|' + b]; return `${c.r5}/${c.n}`; };
const t4 = `<table><tr><th>Reference corpus →<br>units tested ↓</th><th class="n">D*</th><th class="n">DtrH*</th><th class="n">P*</th></tr>${tr([td('<b>D*</b> units'), td('—', 1), td(cr('DtrH', 'D'), 1), td(cr('P', 'D'), 1)])}${tr([td('<b>DtrH*</b> units'), td(cr('D', 'DtrH'), 1), td('—', 1), td(cr('P', 'DtrH'), 1)])}${tr([td('<b>P*</b> units'), td(cr('D', 'P'), 1), td(cr('DtrH', 'P'), 1), td('—', 1)])}</table>`;

// ---------- page ----------
const css = fs.readFileSync('validation.html', 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1];
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>What makes a good corpus?</title>
<style>${css}
ul{padding-left:20px}li{margin:3px 0}.call{border-left:3px solid var(--ac);padding:4px 12px;margin:12px 0;background:color-mix(in srgb,var(--ac) 6%,transparent)}figure{margin:14px 0}figcaption{font-size:13px;margin-bottom:4px}
</style></head><body>
<p><a href="index.html">&larr; Back to the app</a> · <a href="faq.html">FAQ and validation notes</a></p>
<h1>What makes a good corpus? Internal consistency and the HC statistics</h1>
<p class="m">Validation note 2. Generated by <code>tools/build-consistency.js</code> with the same engine and data as the app, all features (the paper's setup). Faigenbaum-Golovin et al., PLOS ONE 2025, call a reference corpus a Ground Truth Corpus (GTC). The paper does not define a consistency test for GTCs; everything below is our own exploration of the paper's leave-one-out statistics, not a result from the paper.</p>

<h2>In short</h2>
<ul>
<li><b>Mean HC is the useful number, but only once you correct it for unit size.</b> Cut the same text into bigger pieces and its mean HC goes up by about ${(B * 1000).toFixed(1)} points per 1,000 tokens per unit. Adjusted to ${REF} tokens per unit, every homogeneous corpus we tried scores ${f2(Math.min(...homAdj))}–${f2(homMax)} and every heterogeneous one ${f2(hetMin)}–${f2(Math.max(...hetAdj))}, with nothing in between.</li>
<li><b>SD (spread) is not reliable on its own.</b> Homogeneous corpora run ${f2(Math.min(...homSD))}–${f2(Math.max(...homSD))}, heterogeneous ${f2(Math.min(...hetSD))}–${f2(Math.max(...hetSD))}. The groups line up the same way, but the margin is far smaller than the noise in an SD (re-cutting one text moves it by up to about 0.4). Corrected for unit size the same way as the mean, homogeneous corpora run ${f2(Math.min(...homASD))}–${f2(Math.max(...homASD))} and heterogeneous ${f2(Math.min(...hetASD))}–${f2(Math.max(...hetASD))}: slightly cleaner, still a thin margin.</li>
<li><b>The size correction is good enough for SD too.</b> Physically splitting the long units of four corpora moved their raw SD to within ${f2(Math.max(...gapAdj))} of what the correction had predicted (Finding 4).</li>
<li><b>Internal rejections tell you almost nothing about consistency.</b> A mixed corpus rejects about as few of its own units as a clean one (the internal rejection paradox, below).</li>
<li><b>The paper's P* is distinctive but loose.</b> D* and DtrH* reject most P* chapters, so P* is clearly a different voice. Internally, though, its size-adjusted mean HC (${f2(P.adj)}) sits with the heterogeneous corpora, and its SD (${f2(P.sd)}) sits between the two groups.</li>
</ul>

<h2>The question</h2>
<p>The app's tests measure a text against a corpus. That only works if the corpus is a fair sample of one voice. The paper's GTCs come with size minimums (we use at least 5 units and 5,000 tokens) but no check that the units actually belong together. So we asked: from the app's own statistics, can you tell a tight corpus from a mixed one, and what should a good GTC look like?</p>

<h2>The corpora</h2>
<p>We used the three GTCs from the paper plus two groups of controls that a biblical scholar would not find controversial: three blocks generally read as one hand, and four corpora that are mixed by any account. Two of the mixed ones are deliberate smash-ups of the paper's own GTCs, so we know for certain they contain two sources. All are large and built from chapter-sized units of similar length.</p>
<div class="t">${t0}</div>

<h2>What the numbers mean</h2>
<p>The internal consistency test takes each unit in turn, scores how different its word frequencies are from the rest of the corpus (its <b>HC</b> score), and compares that score with the other units' scores. Four numbers come out of it:</p>
<ul>
<li><b>Mean HC</b>: how different the typical unit is from its corpus-mates. It never reaches zero: HC picks the single most extreme stretch of words, so chance alone gives about 2–3 for a perfectly uniform text. A higher mean means the units differ more from each other — through topic, genre, a different hand, or simply bigger units (see Finding 1).</li>
<li><b>SD</b>: how consistent that difference is from unit to unit. Low means every unit is about equally far from the rest; high means a few units stand out.</li>
<li><b>Rejected at 0.05 / 0.10</b>: how many units score unusually high <i>compared with the other units of the same corpus</i>.</li>
<li><b>The rejection bar</b> (not shown in the app; Table 3 here): the HC an outside text would need to be rejected at 0.05, roughly mean + 1.7 × SD. The mean sets where the bar sits and the SD sets how far above it is. A corpus with a high bar is a lenient reference.</li>
</ul>

<h2>Finding 1. HC grows with unit size</h2>
<p>To separate size from content, we took the three homogeneous controls and re-cut each one into equal-token chunks of about 400, 600, 800 and 1,000 tokens, ignoring chapter breaks, at two different starting points. The text is identical in every row; only the unit size changes.</p>
${fig4()}
<div class="t">${t1}</div>
<p>Mean HC rises steadily with unit size, about ${(B * 1000).toFixed(1)} points per 1,000 tokens (fitted within each text). Bigger units give the per-word tests more power, so small real differences between passages become visible. The SD does not trend with size; it moves by up to about 0.4 between two cuts of the same text, which is a good measure of how noisy an SD is. Rejection counts move by several units between cuts of the same text.</p>
<p><b>What follows:</b> raw mean HC is only comparable between corpora with similar unit sizes. We therefore report a <b>size-adjusted mean HC</b>: each unit's HC minus ${(B * 1000).toFixed(1)} × (its tokens − ${REF}) / 1,000, with the unit's size capped to ${CAP[0]}–${fx(CAP[1])} tokens (the range the slope was measured on; see Finding 4), averaged — an estimate of the corpus's mean HC if its units were ${REF} tokens long. The adjustment comes only from re-cutting the homogeneous texts, not from the corpora being compared.</p>
<p class="m">A side observation: 2 Sam 9-20 cut at its chapter breaks scores higher (${f2(D['2 Sam 9-20'].mean)} at ${fx(D['2 Sam 9-20'].tok)} tokens) than the same text cut arbitrarily at the same size (about ${f2(RC.find(r => r.k === '2 Sam 9-20' && r.tgt === 800).mean)}). A likely reason is that chapters are topical scenes, so chapter units differ from each other more than arbitrary slices do; we have not tested this. Gen-J*(JB), whose units are already packed from scattered verses, shows no such gap.</p>
<p><b>Read more:</b> unit size changes not only the HC values but which texts get rejected, often by a lot. <a href="unit-size.html">Validation note 3: how unit size changes the results</a> explains why unit size matters so much when testing texts and comparing corpora.</p>

<h2>Finding 2. Size-adjusted mean HC separates the two groups</h2>
${fig1()}
<div class="t">${t2}</div>
<p>The homogeneous controls and the paper's D* and DtrH* all fall between ${f2(Math.min(...homAdj))} and ${f2(homMax)}. The heterogeneous controls all fall between ${f2(hetMin)} and ${f2(Math.max(...hetAdj))}. No corpus we tested falls in the gap. The two smash-ups behave exactly like the naturally mixed Numbers and Lev 17-26, which is the check that this measures mixing and not something peculiar to priestly law.</p>
<p>P* (${f2(P.adj)}) is on the heterogeneous side. It is not in the middle on this measure; it is as loose as Numbers.</p>
<div class="call">Read as a rule of thumb, a GTC should have a size-adjusted mean HC near the homogeneous band (roughly ${f2(Math.min(...homAdj))}–${f2(homMax)}); above about ${f2((homMax + hetMin) / 2)} it behaves like a mixed corpus. This is calibrated on ten corpora and has not been tested on anything else; it is not in the app as a rule.</div>

<h2>Finding 3. SD points the same way, but too weakly to use alone</h2>
${fig2()}
<p>On SD the groups only just separate: D* (${f2(D['D*'].sd)}) and DtrH* (${f2(D['DtrH*'].sd)}) are almost as wide as Numbers (${f2(D['Numbers'].sd)}), while Gen-J*(JB) and Deut 12-26 are the tightest. The gap between the groups is ${f2(Math.min(...hetSD)-Math.max(...homSD))}, against cut-to-cut noise of up to about 0.4 in Table 1, so SD could not tell a new corpus's group reliably. (These are raw SDs; Finding 4 corrects them for unit size.) Mixing does widen the spread, but less than you might expect. A mixed corpus is mostly <i>uniformly</i> loose: almost every unit is some distance from every other, so the scores rise together rather than splitting into two clumps. That shifts the mean more than it widens the SD.</p>
<p><b>Higher mean with lower SD, or the reverse, between two similar homogeneous corpora</b> (say Gen-J*(JB) and D**) usually means little. The mean gap is mostly unit size, and an SD from about 20 units carries roughly ±15% sampling noise. Re-cut to about ${REF} tokens, Gen-J*(JB) scores ${f2(RC.find(r => r.k === 'Gen-J*(JB)' && r.tgt === 600).mean)}, the same as D** (2.95 at 594 tokens per unit).</p>

<h2>Finding 4. SD needs the same size correction, and the correction holds up</h2>
<p>Because HC rises with unit size, a corpus that mixes short and long units gets extra spread from size alone: its long units score high because they are long. So raw SD is only fair between corpora whose units are similarly even. The fix is the same as for the mean: correct each unit's HC by ${(B * 1000).toFixed(1)} × (its tokens − ${REF}) / 1,000, sizes capped to ${CAP[0]}–${fx(CAP[1])}, then take the SD of the corrected scores. It is one adjustment with two summaries, so the adjusted mean and adjusted SD (Table 2, and the app's internal consistency table) are directly comparable.</p>
<p>Corpora with even units barely change: Gen-J*(JB) ${f2(D['Gen-J*(JB)'].sd)} → ${f2(D['Gen-J*(JB)'].asd)}, Deut 12-26 ${f2(D['Deut 12-26'].sd)} → ${f2(D['Deut 12-26'].asd)}. Their low SD is therefore not an artifact of even unit sizes; Deut 12-26 has natural chapters of uneven length and is still the tightest. Corpora with a few very long units drop more: DtrH* ${f2(D['DtrH*'].sd)} → ${f2(D['DtrH*'].asd)}, Lev 17-26 ${f2(D['Lev 17-26'].sd)} → ${f2(D['Lev 17-26'].asd)}.</p>
<p><b>The chop test.</b> The correction is a straight line fitted on re-cuts of three other texts, so we checked it against the real thing. In four corpora with long units we split every unit over 1,000 tokens in half at the verse nearest its token midpoint, changed nothing else, and re-ran the internal test. If the correction is sound, the raw SD after splitting should land near the adjusted SD before splitting.</p>
${fig5()}
<p class="m"><b>Table 5.</b> Chop test: each corpus before and after splitting its units over 1,000 tokens in half (all features).</p><div class="t">${t5}</div>
<p>Before correction, raw SD was off from the after-split value by ${CHOP.map((c, i) => f2(gapRaw[i])).join(', ')} (${CHOP.map(c => esc(c.k)).join(', ')}). The corrected SD was off by ${CHOP.map((c, i) => f2(gapAdj[i])).join(', ')}. The errors go in both directions, so the correction is not biased one way. Adjusted mean HC moved by at most ${f2(adjShift)}, so the corpora keep their places in Figure 1. Numbers barely moved on splitting because splitting four of its 36 chapters hardly evened its sizes (SD of unit size ${fx(CHOP.find(c => c.k === 'Numbers').tsd0)} → ${fx(CHOP.find(c => c.k === 'Numbers').tsd1)} tokens); that is a size effect, not by itself evidence of how mixed it is.</p>
<p><b>Is the slope right?</b> We also re-cut the three homogeneous texts at about 1,200 and 1,500 tokens. HC keeps rising but flattens, so a line fitted over a wider range is shallower (Table 6). Using it changes any corpus's adjusted SD by at most ${f2(slopeSD)} and adjusted mean by at most ${f2(slopeAdj)}, and the order of the corpora does not change. We keep ${(B * 1000).toFixed(2)}, fitted over the 400–1,000 range most units fall in (the app's constant). Refitted on the current corpora the 400–1,000 slope is ${(BFIT * 1000).toFixed(2)} (it moved after the 2026-12-07 Gen-J*(JB) verse update); the difference changes adjusted values by about 0.01.</p>
<p><b>Capping unit size (added 2026-12-02).</b> Because the curve flattens past about 1,000 tokens, a straight line keeps subtracting too much from very long units such as 1 Kgs 8 (${fx(1797)} tokens) or Deut 28 (${fx(1673)}), and nothing was measured below 400. So each unit's size is capped to ${CAP[0]}–${fx(CAP[1])} tokens before the correction: a 1,800-token chapter is corrected as if it had 1,000 tokens. This stops a single long outlier from pulling its corpus's adjusted SD down. It is the more cautious choice rather than a more accurate one: against the chop test the uncapped line was off by ${gapLin.map(f2).join(', ')} and the capped one by ${gapAdj.map(f2).join(', ')} (same order as Table 5); it fits DtrH* and Numbers better and D* and Lev 17-26 worse. Adjusted means change by at most ${f2(Math.max(...keys.map(k => Math.abs(mean(D[k].r.map(q => q.lin)) - D[k].adj))))}.</p>
<p class="m"><b>Table 6.</b> Adjusted SD under the size slope fitted over three ranges of unit size.</p><div class="t">${t6}</div>
<div class="call"><b>Verdict: good enough.</b> The size-adjusted SD (sizes capped) predicts a physical re-cut to within ${f2(Math.max(...gapAdj))}, with errors in both directions, well inside the roughly 0.4 that SD moves between two cuts of the same text. Neither the correction nor the chop is exact (the chop uses one arbitrary cut point, and each half stays in the corpus while its twin is tested), so differences in adjusted SD of 0.1–0.2 between corpora should not be over-read. Adjusted SD is the fairer figure whenever unit sizes differ; it is what the app now shows beside the adjusted mean. On it, homogeneous corpora run ${f2(Math.min(...homASD))}–${f2(Math.max(...homASD))} and heterogeneous ${f2(Math.min(...hetASD))}–${f2(Math.max(...hetASD))}, P* ${f2(P.asd)}. ${Math.max(...homASD) < 0.9 && Math.min(...hetASD) > 0.9 ? `The app's green "tighter corpus" flag below 0.90 sits in that gap;` : `The app's green "tighter corpus" flag below 0.90 is stricter than that gap: ${homK.filter(k => D[k].asd >= 0.9).map(esc).join(' and ')} (${homK.filter(k => D[k].asd >= 0.9).map(k => f2(D[k].asd)).join(', ')}) ${homK.filter(k => D[k].asd >= 0.9).length > 1 ? 'miss' : 'misses'} it although homogeneous;`} like the adjusted mean HC flag below 3.0, it is a rule of thumb read off these ten corpora.</div>

<h2>Finding 5. The internal rejection paradox</h2>
<p>It seems natural to judge a corpus by how many of its own units it rejects. That does not work, and Figure 3 shows why.</p>
${fig3()}
<div class="t">${t3}</div>
<p>The internal test compares each unit with <i>the corpus's own</i> spread. In a mixed corpus every unit is unusual, so being unusual is normal there: the mean and SD both rise, the rejection bar moves from about ${f2(Math.min(...[...by('hom'), 'D*', 'DtrH*'].map(k => D[k].bar)))}–${f2(Math.max(...[...by('hom'), 'D*', 'DtrH*'].map(k => D[k].bar)))} to about ${f2(Math.min(...by('het').map(k => D[k].bar)))}–${f2(Math.max(...by('het').map(k => D[k].bar)))}, and only the odd extreme unit crosses it. The test is self-calibrating by design, so any corpus rejects roughly 5% of its own units at 0.05 whether it is clean or a smash-up. P* + DtrH*, built from two sources the paper itself tells apart, rejects ${D['P* + DtrH*'].r5} of ${D['P* + DtrH*'].n} (${pooledRej('P* + DtrH*').map(esc).join(', ') || 'none'}); Gen-J*(JB) rejects ${D['Gen-J*(JB)'].r5} of ${D['Gen-J*(JB)'].n}.</p>
<p>Two consequences. First, internal rejections only find a unit that is odd <i>for that corpus</i>; they say nothing about whether the corpus as a whole hangs together. Second, a loose corpus is a lenient reference: outside texts need a much higher HC to be rejected by it. This is also why the app shows the "internal" column and wins only for GTCs: a mixed corpus would "win" most comparisons simply because almost nothing fails against it.</p>

<h2>P*: distinctive, but not homogeneous</h2>
<p>These two properties are different things, and P* shows it. <b>Distinctive</b> means other corpora reject it. <b>Homogeneous</b> means its own units resemble each other.</p>
<div class="t">${t4}</div>
<p class="m">Units of the row corpus rejected at 0.05 when tested against the column corpus (paper GTCs only, all features).</p>
<p>The tight corpora D* and DtrH* reject ${cr('D', 'P')} and ${cr('DtrH', 'P')} P* chapters. P*, the loose corpus, rejects only ${cr('P', 'D')} D* and ${cr('P', 'DtrH')} DtrH* chapters. The asymmetry is the paradox above working on outsiders: P*'s high rejection bar (about ${f2(P.bar)}) makes it a lenient judge, even of texts that are clearly not P. So P* is a distinct voice, and the paper's three-way attribution still works (41 of 50 chapters in our reproduction; see <a href="validation.html">validation note 1</a>), but as a reference it is permissive.</p>
<p><b>Is P*'s looseness a few bad chapters?</b> No. Size-adjusted, ${pAbove} of ${P.n} P* chapters score above every unit of the three homogeneous controls (highest: ${pTop.map(esc).join(', ')}). Dropping the top three still leaves a mean of ${f2(pDrop3)}, well above the homogeneous band. The whole distribution is shifted, not stretched by outliers.</p>
<p><b>Why is its SD only middling?</b> Partly because P* contains near-duplicates: Exod 35-40 largely repeat Exod 25-31, and Lev 1-4 share sacrificial formulas. Near-twins match each other closely, which pulls their scores together and narrows the spread. In an earlier experiment (offline, 2026-11-25), removing Exod 35-40, or swapping them for other P chapters of the same size, raised P*'s SD to about 1.25, in line with the mixed corpora, and made P* a weaker reference.</p>
<p><b>Is it just subject matter?</b> Partly. P*'s distinctive words are concentrated topic nouns (gold, cubit, curtain, offering) across very different subjects: tabernacle building, sacrifice, purity, genealogies and narrative. Two offline checks (2026-11-29/30, not regenerated by this page):</p>
<ul>
<li>Verbs only: verbs are about 12% of P*'s tokens, so units fall to a median of about 72 tokens, too small to trust. With that caveat, P*'s excess shrank but stayed above the homogeneous controls.</li>
<li>Verbs weighted ×5 in the HC sum (our own generalization of HC, not the paper's method): P*'s size-adjusted excess fell by about 43%, against 21–28% for Numbers and Leviticus, but stayed above every homogeneous corpus. Attribution accuracy did not change.</li>
</ul>
<p>So topic explains a good part of P*'s looseness, but probably not all of it. Whether the rest reflects several layers of priestly writing is an open question that these statistics cannot settle.</p>

<h2>What a good corpus looks like</h2>
<ul>
<li><b>Enough of it:</b> at least 5 testable units and 5,000 tokens (the app's GTC minimum); 15–25 units is more comfortable, because the mean and SD are steadier.</li>
<li><b>Even units of a sensible size:</b> about 400–1,000 tokens each, and similar to each other. Mixing short and long units adds size noise; very long units inflate HC (the app warns above 1,200).</li>
<li><b>A low size-adjusted mean HC:</b> near the homogeneous band in Figure 1. Compare it with the other GTCs in the app's "This corpus beside the GTCs" table, reading the adjusted rows (the app flags adjusted mean HC below 3.0 and adjusted SD below 0.90 in green).</li>
<li><b>No near-duplicates:</b> parallel or repeated passages make a corpus look tighter than it is and make it reject outsiders too easily.</li>
<li><b>Don't judge by internal rejections</b>, and don't tune a corpus by dropping whichever units reject: that improves its numbers by construction. Look at what the change does to the other units.</li>
<li><b>Mind genre:</b> HC cannot tell genre from authorship, so a corpus of one genre may well reject another genre by the same author. A clean result inside one genre is the stronger evidence.</li>
</ul>

<h2>Limits</h2>
<ul>
<li>Ten corpora, three homogeneous and four heterogeneous controls. The gap between the groups is clear here but has not been tested on other texts.</li>
<li>The size adjustment is a straight line fitted on three texts between about 400 and 1,000 tokens per unit; unit sizes outside that range are capped to it rather than extrapolated, so units far outside it are only partly corrected.</li>
<li>Any size correction assumes unit size is unrelated to content. When long units are also the units from a different source (as in Joshua, where the long chapters are mostly narrative and the short ones lists), the correction removes real heterogeneity along with the size effect, and adjusted SD looks tighter than the corpus is.</li>
<li>The chop test covers four corpora with one cut point each; each half stays in the corpus while its twin is tested, which may make the halves fit slightly better.</li>
<li>"Homogeneous" and "heterogeneous" are our labels from standard scholarship, not something the method proves.</li>
<li>The verbs-only and weighted runs used scratch scripts and a slightly different size adjustment; they are summarised, not regenerated here.</li>
<li>Nothing here changes the paper's method. The rejection bars in Table 3 are approximate: each real test adds the tested text to the corpus, and a member is tested against the corpus without itself.</li>
</ul>
<p class="m">Regenerate with <code>node tools/build-consistency.js</code> from the repo root. Hebrew text: Open Scriptures Hebrew Bible, CC BY.</p>
</body></html>`;
fs.writeFileSync('consistency.html', html);
console.error('wrote consistency.html');
