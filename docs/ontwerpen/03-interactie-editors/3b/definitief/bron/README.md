# Bron van 3b/definitief

`../index.html` is de samenvoeging van `part1.html` (kop, CSS, schil), `part2.js` (model, geometrie,
vel, pen) en `part3.js` (events, menu's, dialogen, Properties, Try it, XML, demo-inhoud).
Bewerk de delen en draai `./build.sh`.

Tests (Playwright uit de repo-root, `chromium` of `webkit` als argument; uitvoer in `out/`):

| Script | Wat |
|---|---|
| `test-adr0027.mjs` | 61 controles op de punten van ADR 0027 en jury.md; schrijft ook de tussenstand "zes ingevoegd, niets getekend" naar `out/` |
| `test-fill.mjs` | laden, *Fill in all six*, XML naar `out/fill.xml` |
| `test-paths-keyboard.mjs` | de zes paden + Try it, alleen toetsenbord; telt focus op `body` |
| `test-paths-mixed.mjs` | dezelfde paden met muis en toetsenbord, undo, soort wisselen, F8 |
| `test-mouse.mjs` | dubbelklik, hoek voor hoek, gebied/punt slepen, middenpunt |
| `test-rare-options.mjs` | default, ellipse, procenten, picture/object, grenzen, tweede object |
| `test-axe.mjs` | axe-core op 25 toestanden |

XML valideren: `node spec/tools/validate.mjs <bron>/out/*.xml` en `validate-xerces.mjs`.
