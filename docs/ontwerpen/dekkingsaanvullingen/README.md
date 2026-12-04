# Dekkingsaanvullingen (audit punten 1–5)

Kleine aanvullingen op de besloten ontwerpen, zodat elke QTI-optie uit de dekkingsaudit
(`../dekkingsaudit.md`) een plek in de UI heeft ("alles via de UI"). Per punt: het kaartfragment, het
toetsenbordpad, de XML en een klikbaar fragment in `index.html` (stijl ADR 0031).

- Prototype: `index.html` (gebouwd uit `bron/` met `node bron/build.mjs`).
- Test: `node bron/test.mjs`. Draait `bron/run.mjs` in Chromium en WebKit en valideert alle geschreven XML
  met libxml2 en Xerces.
- Referentie-XML: `xml/`, geschreven door de Chromium-run. Uitgangsitems staan in `bron/samples/f1–f5.xml`.

UI-teksten zijn Engels, zoals in de app. In de bouw gaan ze via i18n-sleutels.

---

## 1 · Embedded object: `object` + `param` (stap 2, ADR 0019)

**Kaartfragment.** Vervang in S2 §E de rij "`object` — alleen lezen en bewaren" door de volgende rijen.

| QTI | UI |
|---|---|
| `object` (`data`, `type`, `width`, `height`) | *Insert › More › Embedded object (old)…*: File, Type (MIME, ingevuld uit de bestandsextensie), Width, Height, Text if it cannot be shown (de flow-inhoud). Op het vel staat het als blok met een tab "Embedded object". Properties bewerkt dezelfde velden live; *Remove object*. |
| `param` (`name`, `value`, `valuetype`, `type`) | Tabel *Parameters* in de dialoog en in Properties: Name, Value, Kind (*Text* = `DATA`, *File or address* = `REF`) en Type. Type is alleen actief bij `REF`. Daarnaast *Add parameter* en ×. |
| Plaatsing | `object` is **inline** in de XSD. Het staat daarom in een eigen `<p>`, net als een plaatje. Bij *Remove* verdwijnt die lege `<p>` ook. |

Controles voordat er geschreven wordt:
- Type volgt `MimeTypeDType`.
- Width en Height volgen `LengthDType` (`[0-9]+%?`).
- Elke parameter heeft een naam.

**Toetsenbordpad.**
1. F10, dan Enter (Insert).
2. ↓↓↓ naar More, dan → (submenu).
3. ↓↓ naar *Embedded object (old)…*, dan Enter. De dialoog opent op File.
4. *Add parameter*: naam, Tab, waarde. Een tweede parameter met Kind = *File or address* en Type.
5. Enter (Insert). De focus komt op het object en Properties opent.

**XML.** `xml/object.xml`:
```xml
<p><object data="media/circle.ggb" type="application/vnd.geogebra.file" width="400" height="300"><param name="showToolBar" value="false" valuetype="DATA"/><param name="settings" value="media/circle-settings.xml" valuetype="REF" type="application/xml"/><p>Open circle.ggb in GeoGebra to see the figure.</p></object></p>
```
**Spec.** XSD `object`/`param`; info §7.29 (`param`).

## 2 · Custom operator (stap 4, ADR 0034)

**Kaartfragment.** Vervang in S4 §4G de alleen-lezen-rij door de volgende rijen.

| QTI | UI |
|---|---|
| `qti-custom-operator` | *Insert function* (Shift+F3) › *G. Extension* › *Custom operator*. Daarna *Function arguments*: Class, Definition (adres) en *Values it receives* (één formule per rij). In de formulebalk staat `CUSTOM(args…, class: x, definition: "…")` (`fn.js`); typen daar werkt ook. |
| Vrije attributen (`extensionNamespaceLax`) | Tabel *Extra settings (other namespace)*: Namespace, Name, Value. In de regelrij staat "(+n extra setting)". Typen in de formulebalk laat ze staan. |
| Preview | Notitie bij de rij: "the preview cannot run this (PREV-03)". |

**Toetsenbordpad.**
1. Kies de formulebalk en druk Shift+F3.
2. In de lijst Group: End (G. Extension), dan Enter. *Function arguments* opent op Class.
3. Vul Class en Definition in en *Add extra setting* (naam, Tab, waarde).
4. Enter.

Een class met een spatie wordt geweigerd; de focus komt dan op Class.

**XML.** `xml/custom-operator.xml`:
```xml
<qti-custom-operator class="fuzzyMatch" definition="https://example.org/operators/fuzzy-match" xmlns:ext="https://example.org/ns/fuzzy" ext:threshold="0.8"><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/><qti-base-value base-type="string">nl</qti-base-value></qti-custom-operator>
```
**Spec.** info §5.37 (`qti-custom-operator`); stap 11 PREV-03.

## 3 · Custom interaction (stap 3c, ADR 0047)

**Kaartfragment.** Vervang in S3c de kaart "Outdated custom question, niet te maken of te wijzigen" door de volgende rijen.

| QTI | UI |
|---|---|
| Maken | *Insert › More › Custom interaction (deprecated)…*. De dialoog vraagt:<br>- Answer name (`response-identifier`, standaard RESPONSE; een dubbele naam wordt geweigerd)<br>- *The answer is* (cardinality: single, multiple, ordered of record)<br>- *Kind of value* (base-type; uit bij record, met uitleg)<br>- Class<br>- **XML source**<br>- *Attributes from other tools*<br>Er komt een `qti-response-declaration` bij, vóór de outcome-declaraties (XSD-volgorde). |
| XML source (`xs:any ##any lax`) | Een tekstveld met monospace en zonder spellingcontrole. Elke namespace mag; elementen zonder prefix zijn QTI. Het veld moet well-formed zijn. Is het dat niet, dan: "Not well-formed XML (line n): check that every tag is closed and every prefix is declared." De focus komt dan op het veld en het item verandert niet. Daarna volgt de gewone XSD-controle (lax). |
| Vrije attributen | Tabel *Attributes from other tools*: Namespace, Name, Value. Het prefix is `ext` (net als bij punt 2). |
| Vaste melding | "Deprecated in QTI 3; most players cannot show this. Use a portable custom interaction (PCI) instead." Deze staat in de beschrijving van de dialoog, op het vel en in Properties. Er is geen omzetting naar PCI. Lezen en bewaren blijft verliesvrij. |
| Bewerken | Properties: dezelfde velden. Answer name is alleen-lezen; hernoemen gaat via de gewone *Rename* van de variabele. Wijzigingen gelden pas na *Apply*, zodat een half getypte bron het item niet breekt. *Remove* haalt de interactie en haar response-declaratie weg. |
| Preview | Niet voorvertoonbaar (PREV-03). |

**Toetsenbordpad.**
1. F10, dan Enter (Insert).
2. ↓↓↓, dan → (More).
3. ↓↓ naar *Custom interaction (deprecated)…*, dan Enter. De dialoog opent op Answer name.
4. Kies cardinality en kind of value. Plak of typ de bron. *Add attribute*.
5. Enter (Insert). De focus komt op de interactie en Properties opent.

In Properties: pas de bron aan en druk Enter op *Apply*. Een kapotte bron wordt geweigerd; de focus blijft dan in het veld.

**XML.** `xml/custom-interaction.xml`:
```xml
<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="point"/>
…
<qti-custom-interaction response-identifier="RESPONSE" class="graphTool" xmlns:ext="https://example.org/ns/geo" ext:gridSize="10"><geo:graph xmlns:geo="https://example.org/ns/geo" axis="xy" width="400">
  <geo:line from="0,0" to="5,10"/>
</geo:graph></qti-custom-interaction>
```
**Spec.** info §5.36 (`qti-custom-interaction`); XSD `BaseSequenceFull` en `xs:any ##any lax`; ADR 0047.

## 4 · Template file location (stap 4, ADR 0034)

**Kaartfragment.** S4 §3, Points-tab bij standaardscoring.

| QTI | UI |
|---|---|
| `qti-response-processing/@template-location` | Knop *More* (aria-expanded) › *Template file location*, met drie keuzes:<br>- *None*<br>- *A copy in this package (rptemplates/match_correct.xml)*<br>- *Another address…* (tekstveld; een adres met spaties wordt geweigerd)<br>Bij de lokale kopie komt het bestand in het pakket als "RP template". Uitleg: "Players that know the template ignore this." |

**Toetsenbordpad.** Tab naar *More* en druk Enter; de focus komt op Template file location. Kies met ↓, en bij *Another address…* volgt Tab naar het veld.

**XML.** `xml/template-location.xml`:
```xml
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml" template-location="rptemplates/match_correct.xml"/>
```
**Spec.** info §4.6.2 (`template-location`: alternatief, meestal relatief adres; bekende templates
negeren het); impl §3.2.22.

## 5 · Loop op het mediabestand (stap 3c, ADR 0032)

**Kaartfragment.** S3c, mediavraag › Properties › Look.

| QTI | UI |
|---|---|
| `audio/@loop`, `video/@loop` binnen `qti-media-interaction` | Selectievakje *Loop the file itself*. Het schrijft `loop="loop"`, in dezelfde vorm als `controls="controls"`. |
| Conflict met `qti-media-interaction/@loop` | Wijkt de interactie af ("at the end it stops"), dan verschijnt een melding: "The question says it stops at the end. Players that follow the question ignore the file's own loop…". Fix: *Let the question start again too* zet `loop="true"` op de interactie. Zijn ze gelijk, dan staat er: "Same as the question: at the end it starts again (still at most 2 plays)." |

**Toetsenbordpad.** Tab naar *Loop the file itself* en druk Spatie; de melding verschijnt (role=status). Tab naar *Let the question start again too* en druk Enter; de focus komt op de zin-keuze "at the end it starts again".

**XML.** De conflictstand staat in `xml/media-loop-conflict.xml`, de opgeloste stand in `xml/media-loop.xml`:
```xml
<qti-media-interaction response-identifier="RESPONSE" autostart="false" max-plays="2" loop="true">…<audio src="media/fragment.mp3" controls="controls" loop="loop"/></qti-media-interaction>
```
**Spec.** info §5.92 (`qti-media-interaction`, `loop`); HTML5 `audio`/`video` in de XSD.

---

## Bevindingen voor de bouw en de andere stappen
1. **`object` is inline.** Direct in `qti-item-body` is het XSD-ongeldig; beide validators weigeren het.
   Het ontwerp van stap 2 zet het daarom in een eigen alinea, net als een plaatje. Pas de S2-kaart (§E) daarop aan.
2. **Waarschuwingsregel voorgesteld** (voor de spec-analist en de catalogus): `loop` op het mediabestand
   terwijl `qti-media-interaction/@loop` false is. Ernst: waarschuwing. Uitleg: players kunnen verschillen.
3. **Kopie van het template in het pakket** krijgt het resourcetype `imsqti_rptemplate_xmlv3p0` in het
   manifest (stap 10).
4. Custom interaction: de **Answer name** van een bestaande interactie wijzigt alleen via de gewone
   hernoem-actie, zodat verwijzingen in regels meegaan.

## Wat bewust niet
- Geen omzetting van een custom interaction naar een PCI (ADR 0047).
- Geen eigen preview voor custom operator of custom interaction: PREV-03 blijft.
- Geen syntaxkleuring in de XML-bron. Een gewoon tekstveld volstaat voor dit zeldzame geval.
- Punten 6–9 en de doubt-rijen horen hier niet bij (ADR 0046, stap 10, spec-analist).

## Hoe getest
`node bron/test.mjs`, laatste run op 2026-12-04:
- Chromium en WebKit: ok, met 33 controles en 11 axe-standen per engine.
- Focus valt na geen enkele toets op body.
- WebKit apart nog twee keer gedraaid: 0 fouten.
- 12 geschreven XML-bestanden: alle geldig in libxml2 én Xerces.
- De vijf uitgangsitems in `bron/samples/`: ook geldig in beide validators.
