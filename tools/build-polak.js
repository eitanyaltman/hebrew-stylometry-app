// Usage (from repo root): node tools/build-polak.js /path/to/morphhb/wlc  -> writes data/polak.json
// Per-verse counts for the "Polak style" proxies, from the Open Scriptures Hebrew Bible morphology (CC BY).
// For each verse: [nouns, finite verbs, nominal verbs, words]
//   nouns         = noun (N*) and adjective (A*, incl. numerals) morphemes
//   finite verbs  = verb morphemes in perfect, sequential perfect, imperfect, wayyiqtol, cohortative, jussive,
//                   imperative or infinitive absolute
//   nominal verbs = participles (active and passive) and infinitives construct; the infinitive construct of
//                   amar (lemma 559, "lemor") is left out of both, as F. H. Polak does
//   words         = written words (<w> elements)
// NV = nouns / (nouns + verbs), NF = nominal / (finite + nominal): F. H. Polak, "The Oral and the Written",
// JANES 26 (1998) 59-105. Benchmarks are recomputed here with the same rules on Polak's own sample texts.
const fs = require('fs'), path = require('path');
const dir = process.argv[2];
if (!dir) { console.error('give the path to morphhb/wlc'); process.exit(1); }
const BOOKS = ['Gen','Exod','Lev','Num','Deut','Josh','Judg','Ruth','1Sam','2Sam','1Kgs','2Kgs','1Chr','2Chr','Ezra','Neh','Esth','Job','Ps','Prov','Eccl','Song','Isa','Jer','Lam','Ezek','Dan','Hos','Joel','Amos','Obad','Jonah','Mic','Nah','Hab','Zeph','Hag','Zech','Mal'];
const out = {};
for (const b of BOOKS) {
  const x = fs.readFileSync(path.join(dir, b + '.xml'), 'utf8'), bk = {};
  const vre = /<verse osisID="[^.]+\.(\d+)\.(\d+)"[^>]*>([\s\S]*?)<\/verse>/g;
  let m;
  while ((m = vre.exec(x))) {
    let n = 0, f = 0, nm = 0, w = 0;
    const wre = /<w\b([^>]*)>/g; let q;
    while ((q = wre.exec(m[3]))) {
      w++;
      const at = q[1], mo = (at.match(/morph="([^"]*)"/) || [])[1] || '', le = ((at.match(/lemma="([^"]*)"/) || [])[1] || '').split('/');
      for (const s of mo.slice(1).split('/')) {
        const p = s[0];
        if (p === 'N' || p === 'A') n++;
        else if (p === 'V') {
          const a = s[2];
          if (a === 'c' && le.includes('559')) continue;
          if (a === 'r' || a === 's' || a === 'c') nm++; else f++;
        }
      }
    }
    bk[m[1] + '.' + m[2]] = [n, f, nm, w];
  }
  out[b] = bk;
}
// benchmarks: Polak's sample texts (JANES 26, section 3c), recounted with the rules above
const rng = (b, spec) => spec.split(';').flatMap(part => {
  part = part.trim(); const ks = Object.keys(out[b]).map(k => k.split('.').map(Number));
  if (!part.includes(':')) { const [a, z] = part.split('-').map(Number); return ks.filter(([c]) => c >= a && c <= (z || a)); }
  const [s, e] = part.split('-'), [ca, va] = s.split(':').map(Number);
  const [cz, vz] = e === undefined ? [ca, va] : e.includes(':') ? e.split(':').map(Number) : [ca, +e];
  return ks.filter(([c, v]) => (c > ca || (c === ca && v >= va)) && (c < cz || (c === cz && v <= vz)));
}).map(([c, v]) => out[b][c + '.' + v]);
const G = [
  ['Classical', 'Polak 1998 classical stratum: Abraham, Jacob, Exodus, Samson, Saul-David, David court, Elijah, Elisha', [['Gen','12-13;15-16;18-22;24;27-33'],['Exod','2:1-6:1;7:14-11:10;14;15:22-27;17-19;24;32-33'],['Judg','13-16'],['1Sam','16-30'],['2Sam','7;11-15;17-19'],['1Kgs','17-22'],['2Kgs','2-10']], [0.612, 0.154]],
  ['Intricate classical', 'Polak 1998 intricate classical: Gen 2-4, Joseph, Judges heroes, Dan tale, Josh 2-11', [['Gen','2-4;40-45'],['Judg','3-4;6-9;11-12;17-18'],['Josh','2-11']], [0.656, 0.175]],
  ['Late pre-exilic/exilic', 'Polak 1998 late pre-exilic/exilic: Josh 22-24, 1-2 Kings sections, Jeremiah vita', [['Josh','22-24'],['1Kgs','9;11;15'],['2Kgs','11-16;20-25'],['Jer','26-28;32;36:1-43:7']], [0.724, 0.207]],
  ['Persian era', 'Polak 1998 Persian era: Ezra, Nehemiah 8-10, Daniel 1, Esther, 2 Chr 29-36', [['Ezra','1:1-4:5;8:1-10:19'],['Neh','7:72-10:1;10:29-11:3'],['Dan','1:1-2:3'],['Esth','1-10'],['2Chr','29-36']], [0.739, 0.326]],
];
const bench = G.map(([name, desc, parts, pub]) => { const s = [0, 0, 0, 0];
  for (const [b, spec] of parts) for (const a of rng(b, spec)) a.forEach((x, i) => s[i] += x);
  return { name, desc, nv: +(s[0] / (s[0] + s[1] + s[2])).toFixed(3), nf: +(s[2] / (s[1] + s[2])).toFixed(3), wf: +(s[3] / s[1]).toFixed(2), words: s[3], pub: { nv: pub[0], nf: pub[1] } }; });
bench.push({ name: 'Mesha stele', desc: 'Moabite, 9th century; Polak\'s own figures (not in the Open Scriptures data, so not recounted)', nv: 0.691, nf: 0.058, wf: null, words: null, pub: { nv: 0.691, nf: 0.058 }, polakOnly: true });
fs.writeFileSync('data/polak.json', JSON.stringify({ v: 1, fields: ['nouns', 'finite', 'nominal', 'words'], bench, books: out }));
for (const b of bench) console.log(b.name.padEnd(24), 'NV', b.nv, 'NF', b.nf, 'words/finite', b.wf, '(Polak', b.pub.nv, b.pub.nf + ')');
console.log('data/polak.json', fs.statSync('data/polak.json').size, 'bytes');
