// Usage (from repo root): node tools/build-stats.js  -> writes data/stats.json
// Precomputes the internal-consistency summary (leave-one-out HC statistics) for every built-in corpus and for the two
// deliberately mixed references (P* + D*, P* + DtrH*), with and without the names/suffixes filter, so the app can show
// them without recomputing. Entries are keyed by a hash of the units' verse ranges, so a corpus whose units change is
// simply recomputed in the browser. Re-run after any change to the engine, data/corpora.json or the SZ/CAP constants. Each entry also holds the per-unit results (id, HC, p, tokens) for the HC strip plot.
const fs = require('fs'), S = require('../stylo.js');
const RAW = JSON.parse(fs.readFileSync('data/index.json')), base = JSON.parse(fs.readFileSync('data/corpora.json'));
const SZ = 1.47, CAP = [400, 1000]; // must match SZ and CAP in index.html (unit sizes are capped to the range the slope was measured on)
const adjHC = (x, t) => x - SZ * (Math.max(CAP[0], Math.min(CAP[1], t)) - 600) / 1000;
const HETREF = [['P* + D*', ['P', 'D']], ['P* + DtrH*', ['P', 'DtrH']]]; // must match HETREF in index.html
function masked() { const drop = new Set(RAW.features.map((f, i) => /^<N[pg]>$|^\[Sp/.test(f) ? i : -1).filter(i => i >= 0)), books = {};
  for (const b in RAW.books) { const o = {}; for (const v in RAW.books[b]) { const a = RAW.books[b][v], r = []; for (let i = 0; i < a.length; i += 2) if (!drop.has(a[i])) r.push(a[i], a[i + 1]); o[v] = r; } books[b] = o; }
  return { ...RAW, books }; }
// same hash as statKey() in index.html
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
const statKey = (ids, U) => fnv(JSON.stringify(ids.map(i => [U[i].ranges, !!U[i].ref])));
const mean = a => a.reduce((q, v) => q + v, 0) / a.length, sd = a => { const m = mean(a); return Math.sqrt(a.reduce((q, v) => q + (v - m) ** 2, 0) / (a.length - 1)); };
const r6 = x => Math.round(x * 1e6) / 1e6;
const out = { SZ, CAP: CAP.join('-'), built: new Date().toISOString().slice(0, 10), entries: {} };
for (const m of [0, 1]) { S.init(m ? masked() : RAW); const U = { ...S.chapterUnits(), ...base.units }, C = base.corpora;
  const sets = Object.entries(C).map(([k, c]) => [k, c.units]).concat(HETREF.map(([l, ks]) => [l, [...new Set(ks.flatMap(k => C[k].units))]]));
  for (const [k, ids] of sets) { const res = S.internal(ids, U).filter(x => x.r); if (res.length < 2) continue;
    const xs = res.map(x => x.r.x), ps = res.map(x => x.r.p), tk = res.map(x => S.ucount(U[x.id]).tokens), adj = xs.map((x, i) => adjHC(x, tk[i]));
    out.entries[m + '|' + statKey(ids, U)] = { label: k, n: res.length, tok: r6(mean(tk)), mean: r6(mean(xs)), adj: r6(mean(adj)), sd: r6(sd(xs)), asd: r6(sd(adj)), max: r6(Math.max(...xs)), r5: ps.filter(p => p <= .05).length, r10: ps.filter(p => p <= .10).length, u: res.map((x, i) => [x.id, Math.round(xs[i] * 1e4) / 1e4, Math.round(ps[i] * 1e5) / 1e5, tk[i]]) };
    console.error(m ? 'filtered' : 'all     ', k.padEnd(14), res.length, mean(xs).toFixed(2), mean(adj).toFixed(2)); } }
fs.writeFileSync('data/stats.json', JSON.stringify(out, null, 1) + '\n');
console.error('wrote data/stats.json,', Object.keys(out.entries).length, 'entries');
