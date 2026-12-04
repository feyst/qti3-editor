# Variant C (stap 10) — rationale: de paklijst

Prototype: [index.html](index.html). Kaart: [kaart.md](kaart.md). Bron: [bron/](bron/README.md).

## Richting

Een docent kent geen manifest, resources of dependencies, maar wel een **paklijst**: wat zit er in
de doos, wat hoort bij wat, en wat staat er op het etiket. Het pakket krijgt daarom één eigen pagina,
de eerste tab, die het manifest in gewone taal ís:

1. **Arrival report** — wat de editor bij het openen heeft aangepast, wat hij bewaart zonder dat je
   het kunt bewerken, en wat nog niet klopt. Geen dialoog die je wegklikt: het blijft op de pagina
   staan tot je het wegzet, en is terug te halen.
2. **Label of the package** — titel, soort, taal, rechten, leerdoelen.
3. **Not right yet** — elke melding van de validatielaag als zin, met de oplossing als knop ernaast.
4. **Contents** — één regel per bestand, met erachter wie het gebruikt. Een regel klapt open tot zijn
   **etiket** (de metadata): links wat je invult, rechts wat de editor uit de vraag afleidt, met een
   slotje. Wat automatisch is, heeft geen veld.
5. **Send it** — controleren en opslaan als zip.

Er is geen aparte bestandsbeheerder, geen metadata-dialoog en geen importwizard. Hernoemen is `F2`
op de regel, zoals in een verkenner; de verwijzingen in de vragen lopen mee en de pagina zegt in
welke.

## Voor wie en waarom zo

- **De docent** ziet nooit het woord manifest, resource of dependency. "used by 3 questions: …" is
  de dependency; "Not used by anything" het weesbestand; "… is not in the package" de ontbrekende
  file. *QTI names* (ADR 0012) laat voor wie het wil de echte namen zien in Properties.
- **Het antwoord op "wat gebeurt er als ik dit hernoem of weggooi"** staat op de regel vóór je het
  doet. Verwijderen van iets dat gebruikt wordt vraagt eerst, met de namen van de vragen; `Ctrl+Z`
  zet het terug.
- **Automatisch en handmatig door elkaar** was het risico van de brief (14 qtim-elementen waarvan
  twee half handmatig). Twee kolommen met een vaste betekenis lossen dat op; wat de editor invult is
  tekst, geen uitgeschakeld veld.
- **65 LOM-elementen** passen niet op een formulier dat een docent nog leest. Zeven velden staan
  vast; de rest zit achter *Add a line…*, één menu per rubriek. Wat het QTI-profiel afraadt staat
  onderaan met die opmerking, en is wel te schrijven: de brief vraagt elk element.
- **Opslaan wordt nooit geblokkeerd** (ADR 0013): *Solve it first* is de standaard en brengt je naar
  de plek; *Save anyway* kan altijd en biedt aan het pakket als concept te markeren.
- **Schaal**: groepen klappen dicht boven 40 regels, *Find* en *Show* doen de rest. Getest met 200
  vragen, 10 gedeelde teksten en 150 mediabestanden.

## Wat het kost

- De paklijst is een lange pagina. Wie alleen een leerdoel wil toevoegen, moet de regel vinden; vanuit
  een open vraag gaat `Ctrl+Alt+L` er rechtstreeks heen.
- Het etiket toont één taal tegelijk; twee talen naast elkaar vergelijken kan niet.
- Mappen zijn geen boom. De indeling is naar soort, de map staat in de bestandsnaam. Wie in mappen
  denkt, mist dat; daar staat tegenover dat de groepen overeenkomen met wat een docent zoekt.
- Het pakketpaneel links (ADR 0012) en *Contents* tonen deels hetzelfde. Het paneel is om te
  navigeren, de paklijst om te beheren; de jury mag oordelen of dat te veel is.

## Niet gedaan

- AfA DRD en `cpext:variant` zijn niet te maken (ADR 0009, 0015); wel gelezen en benoemd.
- QTI 2.x-import (spec-brief §8) heeft geen UI.
- Een `dependency` met de hand toevoegen, slepen van bestanden en een echte zip inlezen: ontwerp
  staat in de kaart, niet in het prototype.
- Identifier van een resource bewerken en tabs sluiten.

## Bevindingen voor het model en de spec

Het prototype gebruikt `readPackage`, `writePackage`, `createPackage`, `addItem`, `addStimulus`,
`addResource`, `finalizePackage`, `upgradeManifest`, `refreshItemMetadata`, `deriveQtiMetadata` en
`validatePackage`. Waar het eigen code nodig had, staat hieronder.

**model-dev**

1. Er is geen `renameFile` en geen `removeFile`. Voorstel met signatuur en gedrag in
   `bron/engine-entry.ts`; `xml:base` is daarin maar minimaal behandeld.
2. Er is geen API om LOM of CSM te lezen of te schrijven, en geen manier om de metadata van een
   resource of van het manifest te zetten. `bron/label.js` doet het nu zelf (alleen `minimalLom`
   komt uit het model).
3. `finalizePackage` voegt toe maar ruimt niets op: een `file` of `dependency` die niet meer klopt
   blijft staan.
4. `refreshItemMetadata` behoudt een handmatige `scoringMode`, waardoor je hem niet meer kwijtraakt.
   Omweg: eerst de oude `qtiMetadata` weghalen.
5. `writePackage({pretty})` springt de inhoud van manifest en metadata niet in.
6. Een element uit een vreemde namespace in `file/metadata` overleeft de round-trip en maakt de
   output XSD-ongeldig (strikte wildcard), terwijl een extensie in LOM wel mag.
7. `documentReferences` ziet `template-location` en PCI-modules niet.

**model-validatie**

8. `validatePackage` meldt XML die geen QTI is (LOM-bestand, usage data) als XSD-fout wanneer je het
   als `documents` meegeeft. Het prototype geeft alleen items, toetsen en stimuli door.
9. `cp.metadata-differs` meldt ook een `toolName` die wel in de metadata staat maar niet in het item.

**spec-analist / architect**

10. ADR 0015 zegt dat AfA DRD "bewaard" blijft, maar in 3.0.1 kan het alleen in `cpext:variant`
    staan, en dat schrijven we niet. Het blijft dus alleen in het geheugen. Het verslag zegt dat
    eerlijk; de ADR zou het ook moeten zeggen.
    **Besloten** (ADR 0015, aanvulling 2026-12-04): niet schrijven, geen uitwijk; melding bij openen
    en per bestand in het opslagverslag. Zo gebouwd.
11. Meertalige LOM is besloten in ADR 0041 en zo gebouwd: één `lom` met per veld een `string` per
    taal, `general/language` één waarde per taal; de UI toont één etiket per taal. Losse
    `resourcemetadata/xml`-bestanden worden gelezen en blijven in dat bestand tot je *Bring it into
    this label* kiest; dan verdwijnen het bestand, zijn resource en de dependency erop (`impl` §6.3:
    één van de twee manieren per resource).
12. De taal van het pakket wordt nooit geraden (ADR 0038): staat hij niet in het manifest, dan is
    het de `xml:lang` van de vragen; hebben die er ook geen, dan blijft `general/language` weg en
    zegt het etiket "Not stated". Het model heeft nog geen regel die dat meldt (model-validatie).

## Spec-paragrafen

Zoals in de spec-brief: Implementation Guide `impl` §6 (pakket, manifest, resources;
`impl§6#h.5esb962k7g83`), §6.3 (externe metadata), §6.4 (CSM, `impl§6.4#h.efymfq62blg8`), §6.7
(veiligheid bij import), §5 (AfA DRD, `impl§5#h.gio2zmx6d5zb`, alleen lezen); Metadata `md` §2.3
(`qtiMetadata`, `md§2.3#RootClasses`) en §2.7 (LOM-profiel, `md§2.7#LOM`); de XSD's van CP 3.0.1
(schrijven) en 3.0.0 (lezen). Regels PKG-01 t/m PKG-05, IDREF-01, STIM-01, TEST-07, CAT-03, AUTH-11.

## Getest

- `test-paths.mjs`: de zes paden alleen met het toetsenbord, in Chromium en WebKit; na elke stap
  staat de focus op een element, nooit op de body.
- `test-extra.mjs`: axe (WCAG 2.2 AA) op elke toestand in beide engines, zonder bevindingen; plus
  etiket van het pakket, extra regels, tweede taal, etiket uit een eigen bestand, verplaatsen,
  verwijderen en terugzetten, bestanden toevoegen, filters, XML-weergave, meer vragen tegelijk, het
  grote pakket en de losse vraag.
- Elk manifest en elk QTI-document uit de opgeslagen zips: geldig volgens `validate.mjs` en
  `validate-xerces.mjs` (70 bestanden).
