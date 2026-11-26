# bron — 3c variant A

`../index.html` wordt gebouwd met `node build.mjs` uit `shell.html` (schil en stijl, gebaseerd op 3b),
`app.js` (gedrag) en `pizza-shading.xml` (het "bestaande" PCI-item dat File › Open laadt; het wordt
ingebed, zodat de pagina ook zonder server werkt). `node build.mjs --check` faalt als `index.html`
afwijkt. Alles werkt met relatieve paden vanuit de repo; eerst `pnpm install`.

| Bestand | Wat |
|---|---|
| `shell.html`, `app.js`, `pizza-shading.xml`, `build.mjs` | bouwbron van `../index.html` |
| `lib.mjs` | statische server op `docs/`, Playwright/axe, tijdelijke uitvoermap, beide XSD-validators, `canonical()` (C14N met commentaar via xmllint-wasm, zoals `packages/conformance`) |
| `run3c.mjs` | de zes paden van de brief, toetsenbord-first; lossless-controle van het geopende PCI-item (C14N) |
| `run3c-extra.mjs` | elke zeldzame optie van familie 4 via de UI, gecontroleerd in de XML (exit 1 bij iets ontbrekends) |
| `test.mjs` | draait elke `run*.mjs` in Chromium en WebKit en valideert alle geschreven XML |

```sh
node docs/ontwerpen/03-interactie-editors/3c/variant-a/bron/build.mjs --check
node docs/ontwerpen/03-interactie-editors/3c/variant-a/bron/test.mjs
node docs/ontwerpen/03-interactie-editors/3c/variant-a/bron/run3c.mjs chromium   # één script, met log
```

`pizza-shading.xml` is met opzet ongeldig: het heeft `fallback-configuration` (zoals het officiële
voorbeeld `fractions_deps_2.xml`). Na *Change into secondary-configuration* is het geldig (ADR 0010).
