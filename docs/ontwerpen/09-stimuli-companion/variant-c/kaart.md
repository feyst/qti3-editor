# Variant C (stap 9) — kaart: waar zit elk element en attribuut van stimuli en companion materials

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron voor volledigheid:
[../spec-brief.md](../spec-brief.md).

## Leeswijzer

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Pakketpaneel** | links | *Questions* (met per vraag hoeveel gedeelde teksten en welke hulpmiddelen) en *Shared texts* (met "used by n questions"); filter; `Spatie` selecteert, `Shift+↓` een reeks, `Enter` opent |
| **Gedeeld gebied** | in het vel van een vraag | de stimulus zoals de leerling hem bij de vraag ziet, met het tabje "Shared text · The tide · used by 4 questions" en de zin "Shown [where …]" |
| **Erin stappen** | `Enter` op het gebied, of *Edit for all 4 questions* | de rest van de vraag dimt; een band noemt de titel en alle vragen die meeveranderen; `Esc` stapt eruit |
| **Shared text op zichzelf** | pakketpaneel, of *Open on its own* | de stimulus als eigen document, met de band "used by …" (elke vraag een link) |
| **Make shared text** | werkbalk, `Ctrl+Alt+H` | alinea's van een vraag worden een stimulus |
| **Insert shared text** | werkbalk, `Ctrl+Alt+I` | een bestaande stimulus in deze vraag |
| **Tools for these questions** | werkbalk, `Ctrl+Alt+T` | tabel: een rij per (geselecteerde) vraag, een kolom per hulpmiddel |
| **Problems** | onder het document | `validatePackage` + `checkSerializable` van het model over elk bestand en het manifest; knop bij de melding waar herstel kan |
| **Properties** | rechts | het formulier van de stimulus of van de vraag |
| **XML** | weergave | het bestand van het document; bij *Tools* het manifest |

## 1. De stimulus als eigen document

| Spec | Waar |
|---|---|
| `qti-assessment-stimulus` | ontstaat met *Make shared text* (titel in een dialoog); staat in het pakketpaneel onder *Shared texts* |
| `identifier` | uit de titel gemaakt; Properties › *Identifier* (uniek in het pakket) |
| `title` | dialoog; Properties › *Title* (leeg wordt geweigerd) |
| `xml:lang` | Properties › *Language* |
| `label`, `tool-name`, `tool-version` | Properties › *Author label* (de toolnaam gaat mee) |
| `data-*` | algemene attributenlaag (stap 2) |
| `qti-stimulus-body` | de tekst in het gedeelde gebied of in het eigen document: alinea's, tabellen (en in de bouw alle blokken van het vel behalve vragen) |
| – `id`, `class`, ARIA, `data-*` op de body (3.0.1) | Properties › *Attributes of the text as a whole…* |
| Geen interacties, feedback, template-inhoud, printed variables, rubric (ADR 0015) | het vel biedt ze in een gedeeld gebied niet aan; Properties › *Not in a shared text* zegt wat waar hoort |
| `qti-stylesheet` | Properties › *Only for this text › Style sheet*; de melding zegt dat hij alleen voor deze tekst geldt |
| `qti-catalog-info`, `data-catalog-idref` (CAT-01, CAT-03) | Properties › *Sign-language video* als voorbeeld; alle alternatieven van stap 7 werken in het gedeelde gebied en worden in de stimulus opgeslagen |
| Geen variabelen of scoring | het eigen document zegt het onder de tekst |

## 2. Koppelen aan items

| Spec | Waar |
|---|---|
| `qti-assessment-stimulus-ref` `identifier`, `href`, `title` | *Make shared text* (de vraag zelf), *Use in more questions…* (vinklijst op het gebied of in het eigen document), *Insert shared text* (in een vraag) |
| Meerdere stimuli in één item | *Insert shared text* nogmaals; elk een eigen gebied |
| Dezelfde stimulus twee keer in één item (STIM-01) | wordt niet aangeboden; bij herstellen geweigerd |
| De plaats: `div` met `data-stimulus-idref` en `class="qti-shared-stimulus"` | de zin op het gebied: *Shown [here, above what follows]* |
| – links of rechts van de vraag | *[to the left / to the right of the question]*: `qti-layout-row` met twee kolommen (ADR 0040, `impl` §3.7.7); de lege docking-`div` staat in de ene kolom, de hele rest van het item body in de andere. Properties › *Width of the shared text*: 6/6 (standaard), 4/8, 5/7, 7/5, 8/4, en wat een player zonder lay-out toont (links: boven, rechts: onder de vraag) |
| – de player beslist | *[where the test player decides]*: alleen de verwijzing, geen `div` |
| Welke items een stimulus gebruiken | het tabje van het gebied, de band bij bewerken, de band van het eigen document, het pakketpaneel, Properties › *Used by* |
| Waarschuwing vóór een wijziging die alle items raakt | de knop heet *Edit for all 4 questions*; bij instappen noemt de band de vier; bij de eerste toetsaanslag zegt de statusregel het nog eens |
| Uit een vraag halen | *Remove from this question* of `Delete` op het gebied; de stimulus blijft in het pakket |
| Resource `imsqti_stimulus_xmlv3p0` en dependency (PKG-03) | de editor houdt het manifest bij (`addStimulus`, `finalizePackage` van het model); Properties › *File*, *Package list* |
| Items van één stimulus bij elkaar in een toets | Properties › *Used by* verwijst naar een sectie in stap 8 |

## 3. Companion materials over items heen

| Spec | Waar |
|---|---|
| `qti-companion-materials-info` per item | tabel *Tools*: één rij per vraag. Zonder selectie alle vragen, met een selectie in het pakketpaneel alleen die. |
| `qti-calculator` · `qti-calculator-type` · `qti-description` | kolom *Calculator* (none / basic / standard / scientific / graphing); de beschrijving wordt meegeschreven |
| `qti-rule`, `qti-protractor` | kolommen *Ruler*, *Protractor* (aan/uit; soort en schaalverdeling per vraag in stap 7) |
| `qti-digital-material` (`qti-file-href`, `mime-type`, `label`) | kolom *Formula sheet*; het bestand komt één keer in het pakket (CAT-03) |
| `qti-physical-material` | kolom *On the desk* (tekst) |
| `qti-calculator-info`, `qti-resource-icon`, eigen elementen | per vraag (stap 7); gelezen en bewaard |
| Voor een reeks hetzelfde | de zin boven de tabel: "Give all 5 questions: [a scientific calculator] [Give it] · [a ruler] [a protractor] [the formula sheet]" |
| Zien waar ze afwijken | een afwijkende cel is gemarkeerd; onder de tabel "1 cell differs from the other questions" |
| Gelijk trekken | *Make the same* in de cel, *Make them all the same* onder de tabel |
| Niets stil overschrijven | "Give it" slaat een vraag met een andere rekenmachine over en zegt dat |
| Vaste volgorde in het bestand | de editor schrijft rekenmachine, liniaal, gradenboog, bestand, fysiek |
| Op toetsniveau bestaat het niet (ADR 0015) | dezelfde tabel, voor de vragen van een toets (stap 8) |
| PNP `calculator-on-screen` | Properties bij *Tools* |

## 4. Controle

| Regel | Voorkomen | In Problems (tekst van het model) | Herstel |
|---|---|---|---|
| STIM-01 | de editor maakt de resource en de verwijzing | "The stimulus … is not a resource of its own in the package." | *Choose the shared text…* → het gebied met de lijst en *Use it*, of *remove the link* |
| PKG-03 | `finalizePackage` na elke wijziging | "The resource … uses …, which is not one of its files or dependencies." | *Add it to the list of the package* |
| PKG-01 (bestand in geen resource) | een bestand gaat pas het pakket in als iets het gebruikt | — | — |
| CAT-01, CAT-03 | catalog en bestand horen bij de stimulus | van het model | — |
| IDREF-01, EXT-01 | — | van het model | — |

`F8` opent het bestand van het volgende probleem en zet de focus op de plek.
