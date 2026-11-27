# Brief ontwerpstap 10 — pakketten en metadata

## Uitgangspunten
- Stijl ADR 0031; schil ADR 0012 (pakketpaneel met filter, documenttabs, "Untitled package · Not
  saved yet"); stap 9 (stimuli als eigen resource met dependency).
- Spec-keuzes: **ADR 0006** (CP 3.0.1 schrijven, 3.0.0 en 3.0.1 lezen), **ADR 0009** (geen varianten),
  **ADR 0015** (AfA DRD lezen en bewaren, niet aanbieden; qtiMetadata wordt gegenereerd, alleen
  toolVendor en scoringMode human/externalmachine handmatig; gedeelde media als eigen resource).
- Engine: `readPackage`, `writePackage`, `createPackage`/`addItem`/`addStimulus`/`finalizePackage`,
  `writeManifest`, `upgradeManifest` en `validatePackage` uit `packages/qti-model` — geen eigen
  manifestlogica in het prototype.
- **`spec-brief.md` in deze map is leidend.**

## Wat het ontwerp moet regelen
1. **Het pakket als werkruimte:** items, toetsen, stimuli en media in één overzicht; bestanden
   toevoegen, hernoemen, verplaatsen en verwijderen zonder dat verwijzingen breken (href's en
   dependencies lopen mee). De docent ziet geen manifest, resources of dependencies tenzij hij ernaar
   vraagt.
2. **Ongebruikte en ontbrekende bestanden:** een bestand dat niets gebruikt (PKG-01) en een
   verwijzing naar een bestand dat er niet is (PKG-03, CAT-03, STIM-01) zichtbaar maken met een
   oplossing. Ontwerp ook het moment ertussen: een plaatje dat je toevoegt vóór je het in een vraag
   zet.
3. **Metadata in gewone taal:** titel, taal, trefwoorden, auteur/rechten, leerdoelen (CSM/CASE) per
   pakket en per item, met wat gegenereerd wordt (qtiMetadata, LOM-identifier/title/format) zichtbaar
   als "automatisch" en niet bewerkbaar. Meertalige metadata als één record per taal.
4. **Importeren:** een 3.0.0- of 3.0.1-pakket openen, met een verslag van wat is aangepast
   (`upgradeManifest`), wat bewaard blijft zonder UI (extensies, onbekende LOM, AfA DRD) en welke
   problemen er zijn; niet weigeren zolang het leesbaar is. Een los item openen en als pakket
   opslaan.
5. **Exporteren:** opslaan als zip met een controle vooraf (XSD + validatielaag over elk bestand) en
   een duidelijke keuze bij fouten (toch opslaan of eerst oplossen).
6. **Schaal:** een pakket met 200 items, 10 stimuli en 150 mediabestanden blijft overzichtelijk.

## Opleveren (in `variant-<x>/`, met `bron/`)
- `index.html`, paden: (1) een 3.0.0-pakket met 8 items openen en het importverslag lezen; (2) een
  plaatje hernoemen dat door drie items gebruikt wordt; (3) een ongebruikt bestand en een ontbrekend
  bestand vinden en oplossen; (4) titel, taal en een leerdoel (CASE-URI) aan een item geven en zien wat
  automatisch is; (5) het pakket exporteren met één fout en kiezen wat je doet; (6) een los item openen
  en als pakket opslaan.
- Manifest en items XSD-geldig met beide validators.
- `kaart.md`, `rationale.md`.
