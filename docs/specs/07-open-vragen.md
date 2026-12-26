# 07 — Open vragen aan de opdrachtgever

Beantwoorde vragen verhuizen naar `docs/besluiten/`. Alle vragen behalve 14 zijn beantwoord in
[0001](../besluiten/0001-uitgangspunten-opdrachtgever.md).

## Gebruikers en scope

1. **Wie is de primaire gebruiker?** Docenten zonder QTI-kennis, professionele
   toetsconstructeurs, of beide (met een "eenvoudig/expert"-modus)? Dit bepaalt veel
   UX-keuzes.
2. **Volgorde van oplevering.** Eerst items (met alle interacties) en daarna toetsen en
   pakketten, of vanaf het begin de hele keten in een dunne versie?
3. **QTI 2.1/2.2 importeren?** Veel bestaand materiaal is QTI 2.x. Importeren en omzetten
   naar QTI 3 is waardevol maar is een eigen project.
4. **Taal van de UI.** Alleen Nederlands, of Nederlands + Engels (i18n vanaf dag één)?
5. **Zijn er testgebruikers** (docenten) beschikbaar voor korte hardop-denk-tests?

## Techniek

6. **Preview-renderer.** Citolab `qti-components` gebruiken (open source, QTI 3, Nederlands)
   of een eigen renderer bouwen? Eigen is meer werk maar geeft volledige controle.
7. **UI-framework.** Voorkeur voor React, Svelte, Vue of geen voorkeur (architect adviseert)?
8. **Koppeling met andere systemen.** Alleen lokale bestanden/zip, of ook opslaan naar/laden
   uit een itembank of platform (bijv. via een API)?
9. **Code-ondertekening.** Is er een Windows-code-signing-certificaat en een Apple Developer-
   account (± €99/jaar, nodig voor notarisatie)? Zonder krijgen gebruikers
   waarschuwingen of kan macOS de app weigeren.
10. **CI en hosting.** GitHub of GitLab? Daar hangen de build-runners voor macOS/Windows aan.
11. **Rust-toolchain** installeren in WSL voor lokale Tauri-builds (Linux)? Mag het team dat
    zelf doen?
12. **Licentie.** Open source (welke licentie) of gesloten?

## Proces

13. **Hoe vaak wil je meekijken?** Na elke ontwerpstap een keuze voorleggen (zoals nu
    beschreven), of mag het team zelf kiezen en jij bekijkt het resultaat per mijlpaal?
14. **Budget aan tokens/tijd.** Drie ontwerpvarianten per stap × 12 stappen is fors. Mogen
    kleinere stappen met twee varianten toe?

## Vóór de repo publiek wordt

15. **Licentie van 1EdTech-afgeleid materiaal.** De 1EdTech-XSD's, specdocumenten en
    voorbeelden mogen niet in de repo (ze worden opgehaald door `spec/fetch.sh`). Open is of
    onze gegenereerde dekkingsmatrix (namen, typen, anchors, geen spec-tekst) een "derivative"
    is, en of niet-leden de voorbeelden in CI mogen gebruiken. Bevestigen, eventueel bij
    1EdTech, voordat de repo publiek wordt. Zie `docs/spec-inventaris.md`, twijfelpunten 1–2.
    - Niet alleen de dekkingsmatrix is van de XSD afgeleid, ook
      `packages/qti-model/src/generated/schema.ts`. Dat is circa 220 kB aan elementnamen,
      attribuutnamen, typen, enumeraties, verplichte velden en contentmodellen, zonder spec-tekst.
      Dit bestand zit in de repo én in de verspreide app (web en desktop). Het weegt daarom
      zwaarder dan de matrix, die alleen in de repo staat.
    - Uitweg als dat niet mag: geen gegenereerde tabel meeleveren. Bij de eerste start haalt de
      app de XSD's op bij 1EdTech, net als `spec/fetch.sh`, met een controle op de hash uit
      `spec/sources.lock.json`. Daarna maakt de app de tabel lokaal. Gevolgen:
      - de eerste start vraagt netwerk;
      - er is een foutpad nodig voor offline gebruik;
      - de generator moet in de app draaien in plaats van alleen bij de build.
    - **Beslist op 25-12-2026 door de opdrachtgever: openbaar is goed.** "Het is ook een abstractie ervan, dus dat
      is geen probleem." De matrix, `schema.ts` en `mathml.ts` blijven in de repo en in de app. De uitweg hierboven is
      niet nodig. De 1EdTech-voorbeelden in CI vallen ook onder het besluit: ze worden opgehaald en niet meegeleverd.
      Daar is dus niets voor nodig. Zie `docs/oplevering.md`, bijlage licentiefeiten.
16. **Melden bij 1EdTech** (externe communicatie, alleen met akkoord): fouten in de XSD en
    ingebedde Schematron (`aria-keyshorts`, niet-negatieve slider-grenzen, typfouten in
    regels, `fallback-configuration`), `target-value` van match tables (ADR 0014), en uit
    ronde 3 (ADR 0015): tegenstrijdige eis aan het identifier van een item-ref (gelijk aan het
    item versus vrij per verwijzing), "interacties" in een stimulus body (Information Model ja,
    XSD nee), AfA DRD-metadata die in een CP 3.0.1-manifest niet uit te drukken is,
    `schemaversion` 3.0.0 (Implementation Guide) versus 3.0.1 (CP 3.0.1-XSD), en afwijkende
    resource-typenamen (`imsqti_responseprocessing_xmlv3p0`/`imsqti_usagedata_xmlv3p0` in het
    Implementation Guide versus `imsqti_resprocessing_xmlv3p0`/`qtiusagedata/xml` in de XSD).
    Uit de RP-interpretaties (ADR 0018): ±INF als uitkomst van `qti-round`/`qti-truncate` terwijl het
    resultaat integer is, het omgekeerde interval bij relatieve tolerantie met negatieve waarden,
    de vage operandvolgorde in de beschrijving van `qti-substring` (§5.139.2), en het ontbrekende
    scheidingsteken voor twee `tolerance`-waarden.
    Uit de toetsinterpretaties (ADR 0021): of de deelverzameling van `qti-number-correct` e.d. alleen
    geselecteerde items bevat, of `weight-identifier` op `qti-outcome-maximum`/`-minimum` de
    normal-maximum/-minimum weegt (de tekst noemt alleen variabelewaarden), en of een item zonder
    responsvariabelen meetelt in `qti-number-correct` (letterlijk wel, voor nul variabelen).
    Op `track` botst de QTI-betekenis van `label` (authoring-label, met de eis van `tool-name`)
    met de HTML-betekenis (zichtbare naam van het ondertitelspoor); besloten in ADR 0024, blijft op de 1EdTech-lijst. Letterlijk schond
    `audio-video.xml` daardoor LABEL-01.
    Gap match en graphic gap match hebben `max-associations` met default 1, terwijl de
    klassebeschrijving de grens van het aantal gaps laat afhangen; 12 officiële voorbeelden laten
    het attribuut weg (ADR 0026: bij lezen geldt het aantal gaps, de editor schrijft het expliciet).
    Item-sessie (ADR 0033): of `count-attempt="false"` meetelt voor numAttempts/max-attempts
    (§5.45.3/§2.2.2.2 laten het open), en het verschil tussen §2.5 ("reset to default or NULL") en
    §2.2.2.3 ("numeric initialized to 0").
    Mediaspeler-vocabulaire (VOCAB-01): of `data-qti-media-player-controls` één waarde of een lijst is,
    of seconden in pause-delay/-duration decimalen mogen hebben, en de koppen in vocab §1.2.11.2–4 die
    de namen zonder `data-` noemen (ADR 0047: wij schrijven de `data-`-vorm en lezen beide).
    Item-sessie (ADR 0033, aanvulling 2026-12-04): of feedback tussen pogingen getoond wordt bij
    `max-attempts="0"` (§7.19.1 noemt alleen "greater than 1"); wij lezen ja.
    Kaart `spoken` (ADR 0039, aanvulling): aanvulling (impl §5.2.7.6) of alternatief (§5.2.8.3)?
    De XML onderscheidt het niet; wij lezen alternatief.
    LOM (ADR 0038, aanvulling): of `general/language` een taal mag bevatten die geen document in het
    pakket gebruikt (`md§2.7.1.3` eist een waarde per gebruikte taal en zegt niets over extra waarden).
    Printed variable (ADR 0035): de opmaak van een float zonder `format` is niet vastgelegd (`%g`
    verliest cijfers; wij schrijven de kortste exacte vorm).
    Toetsexpressies (ADR 0036): of een item dat door een pre-condition of branch rule is overgeslagen
    (wel geselecteerd, nooit getoond) meetelt in `qti-outcome-maximum`/`-minimum` en `qti-number-selected`;
    wij lezen letterlijk: ja, waardoor het maximum hoger is dan wat de kandidaat kon halen.
    Branch rules (ADR 0037): wat "the current section" is bij `EXIT_SECTION` in een branch rule op een
    sectie (§5.23.1); wij lezen de omvattende sectie, en bij een sectie direct in het test part niets.
    Lijst in `docs/spec-inventaris.md` en ADR 0007/0010/0011/0014/0015/0018/0021.
