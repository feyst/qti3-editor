# bron — 3b variant A

`../index.html` wordt gebouwd met `node build.mjs` uit `shell.html` (opmaak en stijl, de schil van
3a) en `app.js` (gedrag); `node build.mjs --check` faalt als hij afwijkt. Hier staan ook de tests om het prototype opnieuw te
controleren. Alles werkt met relatieve paden vanuit de repo; eerst `pnpm install` (Playwright en
axe komen uit `apps/web`).

| Bestand | Wat |
|---|---|
| `lib.mjs` | gedeelde hulp: statische server op `docs/`, Playwright/axe, tijdelijke uitvoermap, beide XSD-validators |
| `run3b.mjs` | de zes paden uit de brief met het toetsenbord, Try it binnen en buiten, wisselen + Ctrl+Z, axe op negen toestanden |
| `run3b-extra.mjs` | muis (slepen, handvatten, polygoon met dubbelklik), whole picture, procenten, laatste gebied, schalen, AUTH-11 |
| `build.mjs`, `shell.html`, `app.js` | bouwbron van `../index.html` |
| `test.mjs` | draait elke `run*.mjs` in Chromium en WebKit en valideert alle geschreven XML |

```sh
node docs/ontwerpen/03-interactie-editors/3b/variant-a/bron/test.mjs          # beide engines
node docs/ontwerpen/03-interactie-editors/3b/variant-a/bron/test.mjs webkit   # één engine
node docs/ontwerpen/03-interactie-editors/3b/variant-a/bron/run3b.mjs chromium  # één script, met log
```

Een run slaagt als elk script "BODY … 0" meldt (focus nooit op `body`), geen axe-toestand
overtredingen heeft, geen pad open blijft (○), er geen paginafouten zijn en beide validators
"0 invalid" zeggen.
