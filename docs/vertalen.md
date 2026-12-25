# Vertalen

Engels is de brontaal en de terugval. Een vertaling is een map
`packages/ui/src/i18n/locales/<code>/` met drie bestanden. De code is die uit
`packages/ui/src/i18n/languages.ts`; staat de taal daar al in, dan is de map alles. De app biedt een
taal aan zodra de map er is en laadt haar pas als ze gekozen wordt. Na het toevoegen van een map de
app opnieuw bouwen.

| Bestand | Vorm | Engelse bron | Invullingen |
| --- | --- | --- | --- |
| `common.json` | genest, zoals het Engelse bestand | `locales/en/common.json` | `{{naam}}`, `$t(...)` |
| `editor.json` | plat: sleutel → tekst | dump, zie hieronder | `{{naam}}` |
| `scoring.json` | plat: sleutel → tekst | dump, zie hieronder | `{naam}` (enkele accolades) |

De Engelse teksten van `editor` en `scoring` staan bij de code. Zo schrijf je ze naar een map:

```sh
cd apps/web
I18N_DUMP=/een/map pnpm exec vitest run translations
```

`locales/nl/` is een volledig voorbeeld van alle drie.

## Voor wie een Engelse tekst toevoegt of wijzigt

Schrijf alleen Engels en Nederlands (`locales/nl/`). De andere talen krijgen een vertaalronde en
tonen tot die tijd Engels; de test geeft daarvoor alleen een waarschuwing, geen rode test. Verandert
een wijziging de invullingen (`{{x}}`) van een bestaande tekst, haal dan die sleutel bij de andere
talen weg: een verkeerde invulling is in elke taal een fout.

## Toon

- Voor docenten: kort en zonder jargon. Spreek de lezer aan zoals gangbare software in jouw taal dat
  doet (Nederlands: "je"; Duits: "Sie"), en houd dat overal hetzelfde.
- Menu's en knoppen zoals in de tekstverwerker van jouw taal. Alleen een hoofdletter aan het begin,
  tenzij de taal anders voorschrijft.
- "Students" zijn leerlingen: het gewone woord voor wie de toets maakt op school, niet "kandidaat".
- De taal van de app is niet de taal van de toets (ADR 0038): inhoudstaal, voorbeelden van inhoud en
  taalnamen onder `props.languageOption` veranderen niet mee.

## Woordenlijst

| Engels | Nederlands | Toelichting |
| --- | --- | --- |
| item | item | de QTI-eenheid; kan meer vragen bevatten |
| question | vraag | |
| test, test part, section | toets, toetsdeel, sectie | |
| package, packing list | pakket, paklijst | |
| shared text | gedeelde tekst | QTI: stimulus |
| student | leerling | |
| answer, correct answer | antwoord, goed antwoord | |
| scoring, score | scoring, score | |
| outcome, variable, rule | uitkomst, variabele, regel | |
| preview, try it | voorbeeld, uitproberen | |
| to do | nog te doen | onaf werk, geen fout |
| problem, error, warning, tip | probleem, fout, waarschuwing, tip | |
| gap, hotspot, area | gat, hotspot, gebied | |
| check, export for delivery | controleren, exporteren voor afname | |
| draw, template | trekking, sjabloon | waarden die per leerling verschillen |
| screen reader, read aloud | schermlezer, voorlezen | |

## Niet vertalen

- QTI, XML, XSD, MathML, SSML, ARIA, PNP, CSS, HTML, APIP.
- Namen uit de code of het bestand: `qti-...`-elementen, attributen (`response-identifier`), waarden
  die letterlijk in een bestand staan, bestandsnamen, identificaties.
- Sneltoetsen (Ctrl+Z, Alt+Q) en productnamen (QTI 3 Editor, Citolab qti-components).

## Techniek

- Neem elke invulling ongewijzigd over, met dezelfde naam. `{{count}}` mag in een meervoudsvorm
  wegblijven als de taal het getal daar niet noemt.
- `$t(app.name)` verwijst naar een andere tekst; laat het staan.
- Meervoud: heeft het Engels `sleutel_one` naast `sleutel_other` (of naast `sleutel`), dan heeft jouw
  taal één tekst per categorie van `Intl.PluralRules`: `_zero`, `_one`, `_two`, `_few`, `_many`,
  `_other`. Staat in het Engels alleen `sleutel` naast `sleutel_one`, gebruik dan ook `sleutel` voor
  de vorm "other". Welke categorieën jouw taal heeft:

  ```sh
  node -p "new Intl.PluralRules('pl').resolvedOptions().pluralCategories"
  ```

  Arabisch heeft er zes, Pools vier, Japans alleen `other`. Ook een categorie die zelden voorkomt
  (`many` in het Frans) is verplicht; herhaal daar de vorm van `other`. Bij een andere tekst met
  `{{count}}` mag je die vormen toevoegen als jouw taal ze nodig heeft.
- Zinnen die uit stukken worden samengesteld (vooral in `scoring.json`): kies een vorm die ook na
  invullen klopt.
- Talen van rechts naar links (ar, he, fa): de app zet `dir="rtl"`; schrijf geen richtingtekens in de
  teksten, behalve waar een Latijnse naam anders verkeerd komt te staan. Het spiegelen van de
  interface is een aparte klus.

## Controleren

```sh
cd apps/web
pnpm exec vitest run translations
```

Voor `nl` eist de test alle drie de bestanden, elke sleutel en meervoudsvorm en geen onbekende
sleutels. Voor de andere talen zijn ontbrekende en onbekende sleutels een waarschuwing. In elke taal
zijn een lege tekst en een andere invulling dan in het Engels rood.

Controleer je eigen vertaling streng; dan is ook elke ontbrekende sleutel rood:

```sh
I18N_STRICT=de pnpm exec vitest run translations
```
