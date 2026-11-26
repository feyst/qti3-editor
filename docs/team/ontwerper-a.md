# Overdracht ontwerper-a

Stand: 2026-11-26. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
1. **Klaar: ontwerpstap 0b (visuele herziening) als variant A.** Brief:
   `docs/ontwerpen/00b-visuele-herziening/brief.md`, ADR 0028. Werk op de echte app, lever in
   `docs/ontwerpen/00b-visuele-herziening/variant-a/`. Niet in B/C kijken. Richting in drie zinnen
   rapporteren. Niet committen.
2. **Daarna terug naar ontwerpstap 3c** (slider, media, drawing, upload, end attempt, custom, PCI)
   als variant A in `docs/ontwerpen/03-interactie-editors/3c/variant-a/` (brief `brief-3c.md`,
   `spec-brief.md` familie 4, patroon ADR 0023 en 0027). Richting in drie zinnen rapporteren.

## Klaar
- **0b variant A "De Office-familie"** in `docs/ontwerpen/00b-visuele-herziening/variant-a/`:
  `tokens.json` (bron), `overrides.css`, `index.html` (stijlpagina, gegenereerd), `rationale.md`
  (met contrasttabel), `screenshots/` (13: zes schermen × licht/donker + geforceerde kleuren), en
  `bron/` (ongewijzigde `build-tokens.mjs`, `contrast.mjs`, `capture.mjs`, `build-stylepage.mjs`,
  README). Contrast 47/47, axe schoon op alle 13 app-schermen en de stijlpagina. Gerapporteerd.
  Gevonden app-gebreken (in overrides opgelost, gemeld): `.qe-shell`-grid vult de hoogte niet,
  `.qe-doctab-wrap` zonder stijl, velden en foutvlag op het vel volgen in donker de schil-tokens,
  objectlabel onzichtbaar in geforceerde kleuren.
- 3a definitief en 3b variant A, met `bron/`-mappen (gecommit door de lead).
- 3c, deels (zie Bezig):
  - `3c/variant-a/media/`: `garden-plan.svg`, `birds.wav` (2 s), `birds-nl.vtt`, `birds-en.vtt`.
  - `3c/variant-a/bron/`: `shell.html` (schil van 3b + 3c-stijl en -iconen), `app.js` (gedrag),
    `build.mjs` (bouwt `../index.html` en zet `pizza-shading.xml` erin), `pizza-shading.xml` (het
    "bestaande" PCI-item: modules, data-instellingen, markup, template- en contextvariabele,
    stylesheet, een oude `qti-custom-interaction` met eigen namespace, en `fallback-configuration`
    zoals in het officiële voorbeeld), `lib.mjs` (kent ook .wav/.vtt/.xml), `test.mjs`, `run3c.mjs`.
  - `3c/variant-a/index.html` is gebouwd (`node bron/build.mjs`).
  - Richting 3c: "Elk object zegt wat de editor weet": vier documenttabs (*Plants and light*:
    slider + audio; *School garden plan*: drawing + upload, extern beoordeeld met rubric;
    *Who planted it?*: adaptief, end attempt "Show hint" met hintblok, FEEDBACK en RP in één stap;
    *Sharing a pizza*: via File › Open, PCI als model C met instellingen in Properties, oude custom
    interaction ongewijzigd bewaard). De slider op het vel is de sleutel (één waarde of een bereik).
  - Proef-XML met alle familie-4-elementen is XSD-geldig in beide validators (o.a. `audio` met
    `source`/`track` en `controls="true"`, `qti-rubric-block view="scorer"`, `external-scored`,
    `qti-context-declaration` vóór de response-declaraties). `pizza-shading.xml` is alleen ongeldig
    door `fallback-configuration`; na omzetting geldig.
  - `run3c.mjs` in Chromium: alle zeven vinkjes, axe schoon in alle toestanden, 0 paginafouten.

## Bezig (3c, onaf)
- **Bevinding 1, Enter in een dialoog:** Enter op een keuzerondje of veld activeerde de
  standaardknop niet (toetsenbordlacune). **Hersteld** in `dialog()`: Enter buiten knop/textarea/
  select/file = OK.
- **Bevinding 2, focus op body na het wijzigen van de stap** (Properties › *In steps of*, daarna
  Tab): het `change`-event vuurt terwijl de focus het paneel verlaat; het object wordt opnieuw
  getekend en Properties opnieuw opgebouwd, en het volgende veld verdwijnt. Poging: `S.leavingProps`
  (focusout op `aside.props`) laat `renderProps(true)` met rust. **Nog niet opgelost**: de test
  meldt nog steeds BODY bij "step 5", en ook na het wijzigen van een PCI-instelling ("columns 6").
  Volgende poging: in die handlers `rerender(o)` uitstellen tot na de focusverplaatsing
  (`setTimeout`) en dan de focus op het veld met hetzelfde id terugzetten; of Properties nooit
  opnieuw opbouwen vanuit een change-handler.
- **Lossless-test voor de geopende PCI faalt** op bytes: XMLSerializer zet attributen op één regel,
  schrijft `<span></span>` als `<span/>`, en geeft zelf al een XML-declaratie (die
  `serializeOpened()` er nog eens vóór zet: bug, eerst herstellen). Het project vergelijkt
  round-trips met **C14N** (`packages/conformance/src/canonical.ts`). Keuze nog te maken: (a) de
  test vergelijkt C14N van origineel-plus-bedoelde-wijzigingen met C14N van het resultaat, of (b)
  byte-behoud via tekstpatches op de bron (alleen voor attribuutwijzigingen haalbaar). Voorkeur:
  (a), en in de rationale eerlijk zeggen dat opmaak binnen starttags niet bewaard blijft.
- Nog niet gedaan: WebKit-run, `node bron/test.mjs`, XSD-validatie van de 3c-XML via de runner,
  `kaart.md`, `rationale.md`, rapport (drie zinnen) aan de lead.

## Volgende stap
Nu 3c: bevinding 2 oplossen, de XML-declaratiebug en de
lossless-vergelijking (C14N), beide engines, kaart en rationale, rapport.
