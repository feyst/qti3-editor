# bron — 3a definitief

`../index.html` is zelf de bron (geen bouwstap). Hier staan de tests om het prototype opnieuw te
controleren. Alles werkt met relatieve paden vanuit de repo; eerst `pnpm install` (Playwright en
axe komen uit `apps/web`).

| Bestand | Wat |
|---|---|
| `lib.mjs` | gedeelde hulp: statische server op `docs/`, Playwright/axe, tijdelijke uitvoermap, beide XSD-validators |
| `run3a.mjs` | alle paden (de acht uit de brief, associate, hottext, Try it), AUTH-11, axe op tien toestanden |
| `run3a-kb.mjs` | alleen toetsenbord: geen klik, geen programmatische focus of selectie |
| `run3a-conv.mjs` | alle elf omzettingen via de dialoog, XML na elke omzetting |
| `aria-snapshot.mjs` | drukt de toegankelijkheidsboom af (handmatig nakijken) |
| `test.mjs` | draait elke `run*.mjs` in Chromium en WebKit en valideert alle geschreven XML |

```sh
node docs/ontwerpen/03-interactie-editors/definitief/bron/test.mjs          # beide engines
node docs/ontwerpen/03-interactie-editors/definitief/bron/test.mjs webkit   # één engine
node docs/ontwerpen/03-interactie-editors/definitief/bron/run3a.mjs chromium  # één script, met log
```

Een run slaagt als elk script "BODY … 0" meldt (focus nooit op `body`), geen axe-toestand
overtredingen heeft, geen pad open blijft (○), er geen paginafouten zijn en beide validators
"0 invalid" zeggen.
