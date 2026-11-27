# bron — stap 7, variant A "Review, as in Word"

`../index.html` wordt gebouwd met `node build.mjs`; `node build.mjs --check` faalt als hij afwijkt. Relatieve paden
vanuit de repo; eerst `pnpm install` en `spec/fetch.sh`.

| Bestand | Wat |
|---|---|
| `shell.html` | schil en stijl (ADR 0031-tokens worden ingeplakt) |
| `app.js` | het prototype: de XML-DOM van het item als model, 1:1 gerenderd; Review-commando's, kantlijn, Accessibility-tab, check, Read aloud, Student profile |
| `samples/wind.xml` | het item dat de pagina opent (met een niet-beschreven plaatje, een formule, een SSML-sub en een bestaande long-description-kaart) |
| `make-media.mjs` | maakt `../media/sign-p1.webm` (getekende voorbeeldvideo, MediaRecorder in Chromium); eenmalig, het bestand blijft staan |
| `scripts/build-tokens.mjs`, `src/tokens/` | ongewijzigde kopie van `packages/ui/scripts/build-tokens.mjs`; `build.mjs` kopieert `00b-visuele-herziening/definitief/tokens.json` |
| `build.mjs` | bouwt `../index.html` (`--check`) met de lijst van pakketbestanden uit `../media` |
| `lib.mjs` | server op `docs/`, Playwright/axe, `OUTDIR`, beide validators, `canonical()`, `open()` met de vaste controles |
| `run7a.mjs` | paden 1–3 (gebarentaalvideo, glossary + vertaling, uitspraak + Listen + transcript) |
| `run7b.mjs` | paden 4–6 (check: decoratief, formule niet voorlezen; rekenmachine; studentpreview sign + TTS) |
| `run7c.mjs` | verliesvrij lezen, Accessibility-tab, alle ARIA, andere supports en verwijderen, glossary in kantlijn en preview, filter, alle materialen in vaste volgorde |
| `run7d.mjs` | donker thema en forced colors: axe op vel, check, Read aloud, dialoog, preview |
| `test.mjs` | draait elke `run*.mjs` in Chromium en WebKit en valideert alle geschreven XML |

```sh
node docs/ontwerpen/07-toegankelijkheid/variant-a/bron/build.mjs --check
node docs/ontwerpen/07-toegankelijkheid/variant-a/bron/test.mjs
```
