# Spec-brief ontwerpstap 7 — toegankelijkheid en catalogus

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). Bron: ASI 3.0.1-XSD, Information
Model (`info`), Implementation Guide (`impl` §3.7.10, §5 en bijlage A), Shared Vocabulary (`vocab`
§1.1.1) en de 1EdTech-specificatie *Support for SSML using the data-ssml property* 1.0 (juli 2024,
in `spec/sources.json` als `data-ssml`). Volledige lijst: `spec/coverage/catalog-toegankelijkheid.json`
(42 elementen). Regel-id's verwijzen naar [validatieregels.md](../../validatieregels.md).

Afbakening: dit gaat over wat de **auteur** vastlegt. Hoe een kandidaat ondersteuning krijgt, staat
in zijn PNP (Personal Needs and Preferences) en is aan de player; de editor maakt alleen de inhoud
en de haakjes. De toegankelijkheid van de editor zelf is een ander onderwerp (WCAG, agent
`toegankelijkheid`). AfA-metadata in het manifest hoort bij stap 10.

## 1. Catalogus: alternatieve inhoud per ondersteuning

Structuur (`info§5.29#Data_CatalogInfo` e.v.):

```
qti-catalog-info
  qti-catalog  @id (verplicht, xs:ID)                     ← waarnaar data-catalog-idref wijst
    qti-card  @support (verplicht)  @xml:lang
      óf:  qti-html-content?  qti-file-href*
      óf:  qti-card-entry+  @xml:lang  @default (false)  @data-*
             qti-html-content?  qti-file-href*
```

| Element | Attributen | specRef |
|---|---|---|
| `qti-catalog-info` | — | `info§5.29#Data_CatalogInfo` |
| `qti-catalog` | `id`! | `info§5.28#Data_Catalog` |
| `qti-card` | `support`! (15 vaste waarden of `ext:naam`), `xml:lang` | `info§5.26#Data_Card` |
| `qti-card-entry` | `xml:lang`, `default` (false), vrije `data-*` | `info§5.27#Data_CardEntry` |
| `qti-html-content` | `xml:lang`, `data-*`; inhoud: HTML (zonder QTI-elementen) en MathML | `info§5.63#Data_HTMLContent` |
| `qti-file-href` (op kaart) | `mime-type`!; inhoud: URI | `info§7.15#Derived_FileHrefCard` |

**Vaste supports** (`impl` bijlage A, `info§5.26.1`): additional-directions, audio-description,
braille, glossary-on-screen, high-contrast, keyboard-directions, keyword-translation,
linguistic-guidance, long-description, sign-language, simplified-language-portions,
simplified-graphics, spoken, tactile, transcript. Eigen supports als `ext:naam`.

**Waar `qti-catalog-info` kan staan**: in het item, de stimulus, feedback-blocks, modal feedback,
template-blocks, rubric blocks, PCI's en test feedback (11 plekken). Een catalog hoort bij het
document waarin hij staat.

**Verwijzen**: elk inhoudselement met `data-catalog-idref` wijst naar het `id` van een
`qti-catalog` (CAT-01, IDREF-01). Meerdere stukken tekst mogen naar dezelfde catalog wijzen
(bijv. elk voorkomen van een woord naar één glossary-catalog, `impl` §3.7.10.2).

Toepassingen die de UI herkenbaar moet maken (allemaal hetzelfde mechanisme):
- **Glossary**: een woord met `data-catalog-idref`, catalog met een kaart `glossary-on-screen`.
- **Keyword translation**: kaart `keyword-translation` met per taal een `qti-card-entry`
  (`xml:lang`).
- **Gebarentaal, audiodescriptie, transcript, lange beschrijving**: kaarten met een bestand
  (`qti-file-href` + `mime-type`) of HTML.
- **Vereenvoudigde taal, extra instructies, toetsenbordinstructies, braille, voorleestekst
  (`spoken`)**: kaarten met HTML.

Valkuilen:
- Catalog-inhoud is **sluimerend**: die wordt alleen getoond als de PNP of het toetsprogramma erom
  vraagt (`info§5.29`). De auteur ziet in een gewone preview dus niets; de editor moet per support
  kunnen voorvertonen.
- Per catalog één kaart per support; per kaart hoogstens één `default`-entry (CAT-02).
- Card-entries onderscheiden zich met `xml:lang` of eigen `data-*`-attributen (bijv.
  `data-video-label` in een voorbeeld van `impl`). Welke data-attributen een player begrijpt, legt
  de spec niet vast.
- `qti-html-content` accepteert alleen HTML en MathML, **geen** printed variables, interacties of
  feedback.
- Bestanden op kaarten moeten in het pakket zitten (CAT-03).
- Het Information Model noemt het taalattribuut `language`; in de XML is het `xml:lang` (zelfde
  patroon als op het item).

## 2. Companion materials
`qti-companion-materials-info` in het item (`info§5.33#Data_CompanionMaterialsInfo`), in deze
volgorde:

| Element | Inhoud | specRef |
|---|---|---|
| `qti-calculator*` | `qti-calculator-type` (basic, standard, scientific, graphing), `qti-description` (tekst, verplicht), `qti-calculator-info?` (`qti-file-href` + `qti-resource-icon?`, `@mime-type`, `@label`) | `info§5.24#Data_Calculator` |
| `qti-rule*` (liniaal) | `qti-description`, dan `qti-rule-system-si` of `-us`: `qti-minimum-length` (geheel getal, **zonder** `@unit`: "using the units defined for the major increments", `info§5.127.1`/`§5.164.1`), `qti-minor-increment?` en `qti-major-increment`, elk met verplichte `@unit` (SI: Millimeter, Centimeter, Meter, Kilometer; US: Inch, Foot, Yard, Mile) | `info§5.126#Data_Rule` |
| `qti-protractor*` (gradenboog) | `qti-description`, dan `qti-increment-si` (unit Radian) of `qti-increment-us` (Degree, Minute, Second), met minor?/major increment | `info§5.110#Data_Protractor` |
| `qti-digital-material*` | `qti-file-href` + `qti-resource-icon?`, `@mime-type`, `@label` | `info§5.80#Data_ItemFileInfo` |
| `qti-physical-material*` | vrije tekst (bijv. "kladpapier") | `info§5.33.5` |
| eigen elementen | elementen in een andere namespace, strikt gevalideerd | `info§5.33` |

Valkuilen: de volgorde ligt vast (eerst rekenmachines, dan linialen, …); bij een liniaal is de
eenheid per increment verplicht; bestanden en iconen moeten in het pakket zitten (CAT-03). Stimuli
hebben geen companion materials. Stap 9 gaat dieper in op companion materials; deze stap legt
alleen vast wat er bestaat.

## 3. ARIA
Op vrijwel alle inhouds- en interactie-elementen (stap 2, groep J): `role` (74 vaste rollen) en
46 `aria-*`-attributen (`info§5.2#Data_ARIABase`, `info§2.13.3`). Eén generiek paneel (ADR 0008).

Valkuilen:
- `role` op `source` mag niet, op `h1` alleen heading/tab/presentation (ARIA-01/02).
- `aria-describedby`, `aria-labelledby`, `aria-controls`, `aria-owns` en `aria-flowto` zijn
  IDREFS (lijst van id's), `aria-activedescendant`, `aria-errormessage` en `aria-details` IDREF;
  ze moeten allemaal naar bestaande id's wijzen (IDREF-01). Onze XSD-validator controleert dat
  niet, de validatielaag wel.
- Op lege elementen heet het sneltoetsattribuut `aria-keyshorts` (ADR 0011: niet aanbieden).
- **`data-qti-aria-*`** (`vocab§1.1.1.4`) is de uitwijkmogelijkheid voor ARIA-attributen die de XSD
  op een element niet kent of die nieuwer zijn dan QTI: `data-qti-aria-<naam>`.
- **`data-qti-a11y-content-role`** (`vocab§1.1.1.5`) markeert toegankelijkheidsinhoud met de
  waarden `screen-reader-orientation` en `long-description`.

## 4. Voorlezen (spoken) en SSML
Drie mechanismen (`impl` §5), alle drie in de inhoud:

| Mechanisme | Wat | specRef |
|---|---|---|
| `data-qti-suppress-tts` | niet voorlezen: `computer-read-aloud`, `screen-reader` of `all`. Is **niet** visueel verbergen; kinderen mogen de ouder niet tegenspreken | `info§5.20.9`, `vocab§1.1.1.3` |
| SSML-elementen | `ssml:speak`, `p`, `s`, `say-as`, `phoneme`, `sub`, `voice`, `emphasis`, `break`, `prosody`, `mark`, `audio` in de tekst (namespace `http://www.w3.org/2001/10/synthesis`, inhoud volgens SSML 1.1) | `info§2.13.2#SSML` |
| `data-ssml` | **JSON** met hoogstens: `break` (`strength` none…x-strong, default medium; of `time`), `phoneme` (`ph`, `alphabet` ipa/x-sampa, `type` default/ruby), `prosody` (`rate`: x-slow…x-fast/default, of een percentage), `say-as` (`interpret-as`: cardinal, characters, date, ordinal, telephone, time), `sub` (`alias`, verplicht) | `info§5.20.10`, data-ssml 1.0 §2 |
| voorleestekst via catalog | kaart met support `spoken` | `impl` §5.2 |

Valkuilen:
- `data-ssml` is JSON in een XML-attribuut; de spec staat vier manieren van escapen toe en een
  player mag er geen voorkeur aan geven. De editor moet het bij lezen alle vier accepteren en
  schrijft één vorm (SSML-01).
- `data-ssml` dekt maar vijf SSML-functies; SSML-elementen dekken er twaalf. Een UI die "uitspraak"
  aanbiedt moet kiezen (open punt 1).
- Volgens `impl` §5 ondersteunen schermlezers `data-qti-suppress-tts` niet uit zichzelf; het werkt
  alleen via de player.

## 5. Overige toegankelijkheidshaken in de inhoud
- `alt` op `img` (verplicht), `hotspot-label` op hotspots, `object-label` op gap-images,
  `longdesc` op `img`, `track` met `kind` captions/subtitles/descriptions bij video (stap 2/3).
- `qti-keyword-emphasis` (klasse, `vocab§1.1.1.1`): woorden die alleen voor kandidaten met de PNP-
  support keyword-emphasis worden benadrukt.
- `qti-visually-hidden` (klasse): niet zichtbaar, wel voor hulpmiddelen; anders dan `qti-hidden`.
- `lang`/`xml:lang` en `dir` per element (stap 2), ruby voor uitspraak bij Oost-Aziatische tekst.

## 6. PNP: wat voor de auteur relevant is
Het QTI 3-profiel van PNP 3.0 (`impl` bijlage A) kent ruim 40 supports. Voor de editor tellen
alleen die waarvoor de auteur inhoud levert:

| PNP-support | Wat de auteur levert |
|---|---|
| de 15 kaart-supports (glossary-on-screen, keyword-translation, sign-language, …) | catalog-kaarten (§1) |
| keyword-emphasis | klasse `qti-keyword-emphasis` |
| spoken (reading-type screen-reader / computer-read-aloud) | `data-qti-suppress-tts`, SSML, `data-ssml`, kaart `spoken` |
| calculator-on-screen (met calculator-type) | `qti-calculator` in companion materials |
| alternative-text, long-description | `alt`, `longdesc`, kaart `long-description`, `data-qti-a11y-content-role` |
| captions, transcript, audio-description | `track`, kaarten |
| answer-masking, magnification, text-appearance, line-reader, layout-single-column, additional-testing-time, enz. | **niets**: puur player- of programma-instelling |

Een PNP-bestand zelf (namespace `imsafa3p0pnp_v1p0`, XSD `pnp-3.0` in `spec/sources.json`) maakt
de editor niet; het is kandidaatgegeven.

## Validatieregels die deze stap raakt
CAT-01, CAT-02, CAT-03, SSML-01, ARIA-01, ARIA-02, IDREF-01, EXT-01 (`data-*`-namen), LABEL-01.

## Open punten
Alle open punten hieronder zijn besloten volgens het advies in [ADR 0014](../../besluiten/0014-spec-onduidelijkheden-ronde-2.md).
1. **SSML-elementen of `data-ssml`.** Beide zijn normatief; ze overlappen voor uitspraak (sub,
   phoneme, say-as, break, prosody). Advies: de UI biedt uitspraakhulp aan via `data-ssml` (raakt de
   zichtbare tekst niet, eenvoudig te bewerken) en leest en bewaart SSML-elementen; volledige
   SSML-elementbewerking alleen via More options / Alt+Q (ADR 0012; de XML-weergave is alleen-lezen).
2. **Welke `data-*`-attributen op card-entries** de UI aanbiedt. De spec laat dat vrij en noemt
   alleen `xml:lang` expliciet. Advies: `xml:lang` en `default` in het gewone pad, vrije
   `data-*` als sleutel-waardelijst.
3. **Voorvertonen van sluimerende inhoud.** De spec zegt niets over authoring-preview. Advies: de
   preview krijgt een keuze "simuleer PNP" met de supports uit §6, zodat de auteur ziet wat een
   kandidaat met die support krijgt.
