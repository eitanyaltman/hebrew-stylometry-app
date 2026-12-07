// Usage (from repo root): node tools/build-featpos.js /path/to/morphhb/wlc  -> writes data/featpos.json
// Part of speech for each lemma feature of data/index.json, from the Open Scriptures Hebrew Bible morphology (CC BY):
// every morpheme carrying a Strong's number is counted under its morphology code's first letter
// (V verb, N noun, A adjective, R preposition, C conjunction, D adverb, T particle, P pronoun, S suffix),
// and the feature gets the letter it has most often. Used only to group words in the "Distinctive words" view;
// the statistics never use it. Prefix letters, pronoun suffixes, <Np>, <Ng> and compound-name parts are labelled in the app.
const fs = require('fs'), path = require('path');
const dir = process.argv[2];
if (!dir) { console.error('give the path to morphhb/wlc'); process.exit(1); }
const feats = JSON.parse(fs.readFileSync('data/index.json', 'utf8')).features;
const want = new Set(feats.filter(f => /^\d+$/.test(f)));
const cnt = {};
for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.xml'))) {
  const x = fs.readFileSync(path.join(dir, file), 'utf8'), wre = /<w\b([^>]*)>/g; let q;
  while ((q = wre.exec(x))) {
    const at = q[1], mo = ((at.match(/morph="([^"]*)"/) || [])[1] || '').slice(1).split('/'),
      le = ((at.match(/lemma="([^"]*)"/) || [])[1] || '').split('/');
    // a trailing pronoun suffix has its own morph segment but no lemma piece, so align from the start
    le.forEach((l, i) => { const id = (/^\d+/.exec(l) || [])[0], p = (mo[i] || '')[0];
      if (id && want.has(id) && p) { const c = cnt[id] || (cnt[id] = {}); c[p] = (c[p] || 0) + 1; } });
  }
}
const out = {};
for (const id of want) { const c = cnt[id]; if (!c) continue; let best = null, n = 0, tot = 0;
  for (const p in c) { tot += c[p]; if (c[p] > n) { n = c[p]; best = p; } }
  out[id] = best; }
fs.writeFileSync('data/featpos.json', JSON.stringify({ v: 1, source: 'Open Scriptures Hebrew Bible morphology (morphhb), CC BY; majority part of speech per Strong\'s number', pos: out }));
const tally = {}; for (const id in out) tally[out[id]] = (tally[out[id]] || 0) + 1;
console.log(Object.keys(out).length, 'of', want.size, 'lemma features labelled:', JSON.stringify(tally));
