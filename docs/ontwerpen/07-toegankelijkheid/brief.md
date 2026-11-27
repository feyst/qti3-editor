# Brief ontwerpstap 7 — toegankelijkheid en catalogus

## Uitgangspunten
- Stijl ADR 0031; schil ADR 0012; vlak ADR 0019 (er is al een Accessibility-tab in Properties en een
  "Simulate PNP"-keuze is besloten in ADR 0014); interacties 0023/0027/0032.
- Spec-keuzes: ADR 0014 (data-ssml in de UI, SSML-elementen lezen/bewaren/tonen; `xml:lang` en
  `default` op card-entries in het gewone pad), ADR 0015 (AfA-metadata in het manifest: lezen en
  bewaren), ADR 0016 (taalattributen), ADR 0019/ALT-01 (beschrijvingen), AUTH-09.
- **`spec-brief.md` in deze map is leidend**: catalog/card/card-entry met de 15 vaste supports,
  companion materials (calculator, rule, protractor, digital/physical material), ARIA, voorlezen
  (`data-qti-suppress-tts`, SSML, `data-ssml`), overige haken, PNP-relevante features.

## Wat het ontwerp moet regelen
1. **Alternatieve inhoud per ondersteuning** (catalogus): voor een stuk inhoud een gebarentaalvideo,
   braille, vereenvoudigde tekst, woordenlijst/glossary, vertaling (keyword translation), audio, enz.
   toevoegen — gekoppeld via `data-catalog-idref` — zonder dat de docent het catalogusmodel hoeft te
   kennen. Zien welke inhoud voor welke ondersteuning alternatieven heeft.
2. **Glossary en keyword translation** als gewone handeling op een geselecteerd woord.
3. **Voorlezen:** uitspraak (data-ssml: break, phoneme, prosody, say-as, sub), "niet voorlezen"
   (`data-qti-suppress-tts`), en controle hoe iets klinkt (TTS-voorbeeld in de browser/OS).
4. **ARIA** waar een auteur dat zinvol kan zetten (label, describedby, live, hidden), met de
   algemene attributenlaag voor de rest (ADR 0008: één generiek control per attribuut).
5. **Companion materials** op itemniveau: rekenmachine (soort), liniaal, gradenboog, digitaal en
   fysiek materiaal.
6. **Controle:** een "accessibility check" in de problemenlijst (AUTH-09, ALT-01, ontbrekende taal,
   catalogusverwijzing zonder kaart, enz.) en de **Simulate PNP**-preview die laat zien wat een
   kandidaat met een bepaald profiel ziet/hoort.

## Opleveren (in `variant-<x>/`, met `bron/`)
- `index.html`, paden: (1) een alinea een gebarentaalvideo als alternatief geven; (2) een woord in de
  glossary zetten met definitie; (3) uitspraak van een getal/afkorting aanpassen en beluisteren;
  (4) een decoratief plaatje markeren en een formule niet laten voorlezen; (5) rekenmachine (basis) als
  companion material; (6) Simulate PNP: "sign language + text-to-speech" en zien wat verandert.
- `kaart.md`, `rationale.md`.
