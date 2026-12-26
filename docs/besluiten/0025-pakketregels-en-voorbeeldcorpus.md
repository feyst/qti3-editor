# 0025 — Pakketregels: ontbrekende bestanden, fallback-modules en het voorbeeldcorpus

Datum: 2026-11-26 · Status: besloten (spec-analist, op vraag van de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Sinds de corpustest de manifesten meeneemt, geven de officiële voorbeelden meldingen voor
PKG-01, PKG-02, PKG-03, PKG-04, STIM-01 en TEST-05. Bij het beoordelen kwamen drie vragen op
die de catalogus niet scherp beantwoordde.

1. **Een verwezen bestand dat nergens in het pakket staat.** In de catalogus stond dat dit
   onder PKG-01 valt (fout). PKG-01 controleerde echter alleen de `file`-elementen van het
   manifest, niet de verwijzingen uit de documenten. De implementatie meldde het daarom onder
   PKG-03, en dan als warning. Voorbeelden: `flickrMash.css` in BBQsTest en
   `apip_VE_IP_05_croc.png` in sharedStimulus. Impl §6.1 zegt over de resources: "the
   individual files, which MUST all be referenced in the Manifest which provide or support
   the use of the assessment content". Een bestand dat de inhoud nodig heeft maar dat
   ontbreekt, voldoet daar niet aan.
2. **`primary-path` dat bewust niet bestaat.** In `packaging/pci/src/fractions1.xml` staat
   `primary-path="modules/shadingXX.js"` met de opmerking "deliberately incorrect to
   demonstrate the use of the fallback-path". Info §7.17.3 bepaalt dat `fallback-path` wordt
   gebruikt "if the module can't be loaded from the primary location". De spec houdt dus
   rekening met een `primary-path` dat niet te laden is.
3. **Bestanden in een voorbeeldmap die niet bij het pakket horen**, zoals `README.md`. Impl
   §6.1 zegt: "All files in the Content Package other than the manifest must be referenced in
   a resource declaration." Voor een echt pakket is dat een harde eis.

## Besluit
- **Ontbrekend verwezen bestand: PKG-01, fout.** Elke relatieve verwijzing uit een
  QTI-document in het pakket moet naar een bestand in het pakket wijzen. Uitgezonderd zijn
  verwijzingen die een eigen regel al dekt, zodat niets dubbel gemeld wordt:
  - item-, section- en stimulus-refs (TEST-07, STIM-01);
  - `qti-file-href` en `qti-resource-icon` (CAT-03).

  PKG-03 gaat alleen nog over bestanden die wél in het pakket staan maar niet via file of
  dependency bereikbaar zijn (warning).
- **`primary-path` met `fallback-path` mag onbereikbaar zijn.** Dan moet `fallback-path`
  wel bestaan. Zonder `fallback-path` geldt de gewone regel.
- **PKG-01 blijft streng voor bestanden die in geen enkele resource staan.** Dat geldt ook
  voor een README. De editor schrijft zelf nooit zulke bestanden.
- **De corpustest bepaalt wat het pakket is.** Repo-documentatie, zoals `README.md` en
  `readme.md` in elke combinatie van hoofdletters en kleine letters, hoort niet bij het
  pakket. De test sluit die bestanden uit, net als `.DS_Store` en de zip in de root. Andere
  bestanden die niet in het manifest staan (losse items, scripts) blijven in de test staan:
  die zitten ook in de gepubliceerde zip, of horen er aantoonbaar bij.

## Ook beoordeeld (geen regelwijziging)
- **PKG-02 en STIM-01:** de BPIG-voorbeelden typeren `passages/unbelievableNight.xml` (root
  `qti-assessment-stimulus`) als `imsqti_test_xmlv3p0`. STIM-01 meldt het daarom als "geen
  stimulus-resource". Beide meldingen hebben dezelfde oorzaak, en het voorbeeld schendt de
  spec.
- **PKG-04:** md-bind §2.7.1.1 zegt "One of the values given for the identifier must have an
  entry that matches the identifier of the associated item, test or object bank". Volgens
  §2.7.1.2 "must" de titel gelijk zijn aan de `title`. Info §4.1.1 zegt hetzelfde over de
  identifier ("MUST be the same"). De regel klopt; de vier voorbeelden schenden de spec.
- **TEST-05:** info §5.159.5 zegt "adaptive items are not compatible with the simultaneous
  mode". Deze paragraaf is aan de specRef toegevoegd. De regel klopt; de voorbeelden
  schenden de spec.
- **AUTH-08 (auteursregel):** een feedbackblok met alleen een `qti-end-attempt-interaction`
  ("Show Solution") gold als leeg. Dat is niet terecht: de kandidaat ziet een knop. AUTH-08
  gebruikt nu dezelfde maatstaf als AUTH-07: interacties en `qti-printed-variable` tellen als
  inhoud.

## Gevolgen
- `spec/rules/catalog.json`: PKG-01, PKG-03, TEST-05 (specRef) en AUTH-08 zijn aangepast.
  `docs/validatieregels.md` is opnieuw gegenereerd.
- model-validatie (`packages/qti-model/src/validation/rules/package.ts` en `authoring.ts`):
  - PKG-01 krijgt een melding voor ontbrekende verwezen bestanden, met de uitzonderingen
    hierboven;
  - PKG-03 meldt alleen bestanden die in het pakket staan;
  - AUTH-08 telt interacties en `qti-printed-variable` mee als inhoud;
  - bij alle drie hoort een testgeval.
- conformance-tester: de corpustest sluit README-bestanden uit; de baseline wordt daarna
  herzien.

## Aanvulling 2026-12-04: een bestand dat over is blijft een fout (PKG-01)

**Vraag** (ontwerper, stap 10): PKG-01 meldt een bestand dat in geen enkele resource staat als
error. Voor een docent is dat "een bestand dat over is". Kan dat een warning worden?

**Wat de spec zegt.**
- `impl§6.1`: "Resources - the individual files, which MUST all be referenced in the Manifest which
  provide or support the use of the assessment content".
- `impl§6.1.1`: "All files in the Content Package other than the manifest must be referenced in a
  resource declaration."

Dat is een normatieve MUST, zonder uitzondering voor bestanden die niemand gebruikt. Een pakket met
zo'n bestand voldoet niet aan het QTI-profiel van Content Packaging. De XSD ziet dit niet (die kent
de zip niet), dus alleen PKG-01 vangt het.

**Besluit.**
1. **Ernst blijft error; de catalogus verandert niet.** Een warning zou zeggen dat het pakket
   conform is, en dat is het niet.
2. **De woorden zijn vrij.** De melding mag voor de docent zeggen "dit bestand is over: niets
   gebruikt het en het staat niet op de lijst van het pakket". De ernst en de spec-verwijzing
   (`impl§6.1`) blijven zichtbaar bij *Why*.
3. **Twee oplossingen, allebei spec-geldig:**
   - *Keep it in the package*: een eigen resource met `href` en `file` voor dat bestand, type
     `webcontent` (een stylesheet `css3`/`css2`, een uitspraaklijst `pls`; `impl§6.2` en de enumeratie van
     `resource/@type` in de CP 3.0.1-XSD). De editor
     controleert niet of iets het gebruikt: dat is geen eis.
   - *Remove it*: het bestand gaat uit het pakket.
4. **Niet stil oplossen.** Bij openen en opslaan kiest de editor niet zelf tussen bewaren en
   weghalen. Weghalen kost inhoud. Toevoegen verandert wat het pakket declareert. Opslaan met deze
   fout gaat zoals elke open fout (ADR 0013).
5. **De editor maakt dit nooit zelf.** Een bestand dat de auteur toevoegt, krijgt meteen een
   resource (zoals de drie ontwerpen van stap 10 doen). De melding komt dus alleen bij pakketten
   van elders.

Geen wijziging voor de varianten `file-missing` en `referenced-file-missing` van PKG-01.
