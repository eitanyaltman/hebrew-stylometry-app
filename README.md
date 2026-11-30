# Hebrew Stylometry (Higher Criticism)

Static web app reproducing the method of Faigenbaum-Golovin et al. (PLOS ONE 2025). Data: Open Scriptures Hebrew Bible (CC BY), https://github.com/openscriptures/morphhb

Built-in corpora live in `data/corpora.json`; the verse index is `data/index.json`.

## V2
- Pre-built unit for every chapter of Genesis–2 Kings, grouped by book; a "Custom" group holds units built from partial chapters.
- Unit builder: type ranges or pick verses from a book → chapter → verse tree; Preview Hebrew.
- `validation.html`: results versus the paper. Regenerate with `node tools/build-validation.js` (run from the repo root).
- `faq.html`: FAQ and the list of validation notes (hand-written).
- `data/stats.json`: precomputed internal-consistency summaries for the built-in corpora and the two mixed references (P* + D*, P* + DtrH*), with and without the names filter, so the internal consistency table and chart open instantly. Regenerate with `node tools/build-stats.js` (about 6 seconds) after changing `data/corpora.json` or the engine; a corpus whose units changed is just recomputed in the browser.
- `consistency.html`: validation note 2, what makes a good corpus (mean HC, SD, internal rejections, size adjustment). Regenerate with `node tools/build-consistency.js` (about 10 seconds).
- Add more books to the unit tree by extending `BOOKS` in `stylo.js`.
- Corpora (V2j): a corpus is a named group of units. Tick Ground Truth Corpus (GTC) in the Corpus builder (needs 5 testable units, 5,000 tokens, 250 tokens per unit) to use it as a reference; every corpus gets the same tests (internal consistency, compare to the GTCs, HC discrepancy); a GTC is also a column in the comparison tables and in the unit test. This replaces the separate Sections of V2d; saved sections are converted to non-GTC corpora automatically. Units over 1,200 tokens show a warning.
