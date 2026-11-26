# Variant C (stap 3c) — rationale: "De zin is het formulier"

Prototype: [index.html](index.html), binnen de schil (ADR 0012) en het vlak (ADR 0019), volgens het
patroon van ADR 0023 en ADR 0027. Waar elk attribuut zit: [kaart.md](kaart.md). Bron en tests:
[bron/](bron/README.md).

## De richting

Deze zeven interacties hebben geen antwoorden om op te sommen en vaak geen juist antwoord. Wat ze
wel hebben, is **gedrag**: hoe vaak mag je luisteren, wat lever je in, wie kijkt het na, wat doet
de knop. Dat gedrag staat onder elke vraag als **één zin, waarin de woorden die je kunt wijzigen
velden zijn**:

> Students can play this [at most] [2] times and must play it at least [0] times. It starts [when
> they press play] and at the end it [stops]. The item records how often it was played (RESPONSE).

In 3a en 3b was de regel onder een vraag een samenvatting om te lezen ("1 correct · students pick
one"). Hier is die samenvatting het formulier. Properties houdt dezelfde instellingen en alle
zeldzame; de zin is de snelste weg, niet de enige.

Waar er wél iets op te sommen valt, zijn het **rijen**, zoals in 3a en 3b: ondertitels (met de
sleutelknop *Shown by default*), bestandstypen bij upload, en de instellingen van een PCI.

## Waarom niet de voor de hand liggende aanpak

De voor de hand liggende aanpak is: het object op het vel toont wat de leerling ziet, en alles wat
je instelt staat in Properties. Voor deze familie werkt dat slecht.

1. **Op het vel is dan niets te zien van wat ertoe doet.** Een audiospeler met `max-plays="2"` ziet
   er hetzelfde uit als één zonder. Een uploadknop toont niet dat alleen PDF mag. Een knop "Show
   hint" toont niet of hij een poging kost. De docent moet het paneel openen om te weten wat hij
   heeft gemaakt. De zin zet het op het vel, leesbaar voor een collega die het item naloopt.
2. **Een formulier met losse velden verbergt de samenhang.** `min-plays`, `max-plays`, `autostart`
   en `loop` zijn vier velden; samen zijn ze één afspraak met de leerling. In een zin lees je
   tegenstrijdigheden meteen ("at most 2 times and at least 3 times"), en de editor lost ze op
   waar ze ontstaan (het andere getal schuift mee, met een melding).
3. **De taal van de gebruiker.** De visie vraagt "Shuffle answers" in plaats van `shuffle`. Een zin
   dwingt dat af: er past geen attribuutnaam in. De QTI-naam staat in Properties.

## Voor wie

- **De docent.** Voegt een slider in, typt de vraag, leest de zin en vult vier getallen in. Of zet
  de duim met de pijltjes op de juiste waarde. Bij een upload kiest hij "PDF document" uit een
  lijst; de MIME-naam hoeft hij niet te kennen.
- **De toetsconstructeur.** Vindt elk attribuut in dezelfde vier secties, ziet waar een extern
  gescoorde vraag haar score laat, en beheert modules, markup en variabelen van een PCI.
- **De toetsenbord- en schermlezergebruiker.** De zin is een groep met gewone velden, elk met een
  naam ("Lowest value", "How it starts"). Tab loopt erdoorheen in leesvolgorde. De slider is een
  echte `role=slider`.

## Hoe het patroon van ADR 0023 en ADR 0027 is gevolgd

| Patroon | In 3c |
|---|---|
| Tabje, prompt, rijen, voetregel met *Try it* en *Done*, vier Properties-secties, tab Accessibility | Ongewijzigd. De samenvatting in de voetregel is de zin geworden. |
| Juiste antwoord op de plek waar het staat | Slider: de duim op de slider is de juiste waarde (pijltjes, slepen). Bij een bereik staat de band op de slider. |
| Sleutelknop op de rij, `Ctrl+Enter` | Media: *Shown by default* op een ondertitelrij |
| Rijen: `Enter` volgende, `Alt+Shift+↑/↓`, `Shift+F10` | Ondertitels, bestandstypen, PCI-instellingen |
| Gekoppelde grenzen, nooit ongeldig | Slider-einden, min/max plays; een slider gaat niet onder 0 (ADR 0011) |
| Declaratie afgeleid | Overal, behalve bij een PCI: daar kan de editor het niet weten |
| Model C voor complexe objecten | Alle zeven zijn atomen met echte velden. De knop is een inline atoom met popover (3a). |
| Plaatje nooit zonder beschrijving, geen "decoratief" (ADR 0027) | Drawing |
| Eén `role=status`, focus nooit op `body` | Ja |

## Waar het afwijkt, en waarom

1. **Velden in een zin op het vel.** In 3a en 3b staan instellingen als *Students pick* alleen in
   Properties. Hier staan de belangrijkste op het vel, omdat er anders niets te zien is (zie
   boven). De zin is een widget buiten de documenttekst, zoals de voetregel.
2. **Een keuzelijst in de zin verplaatst de focus nooit.** Met de pijltjes door een lijst lopen
   wijzigt de waarde meteen. Maakt een keuze een nieuw blok (de hint onder de knop), dan blijft de
   focus op de lijst en zegt de melding waar het blok staat.
3. **Extern scoren krijgt soms een eigen outcome.** `external-scored` staat op een outcome, niet op
   een interactie. Is de vraag de enige gescoorde in het item, dan is dat `SCORE`. Staan er ook
   vragen in die door regels worden gescoord, dan kan `SCORE` niet allebei zijn; de vraag krijgt
   `SCORE_<antwoordnaam>`. De zin toont de naam, en stap 4 bepaalt hoe het optelt. **Beslispunt.**
4. **Een juist bereik bij de slider is een regel, geen attribuut.** De zin biedt het aan omdat een
   docent het zo vraagt ("tussen 80 en 90 is goed"), en zegt in de melding dat dit een scoringsregel
   gebruikt. Stap 4 is de eigenaar van die regel.
5. **De PCI wordt niet in het model uitgeschreven maar als XML bewaard** en ter plekke gewijzigd.
   Zo blijft alles wat de editor niet kent precies staan. De prijs: de editor toont van een PCI
   alleen wat hij kan benoemen.

## Hoe een docent een PCI ziet die de editor niet kan tonen

- Een kaart met de **naam** van de soort (uit de modulelijst van het pakket; anders het laatste deel
  van de type-aanduiding), de type-aanduiding en de module(s).
- De zin "The editor cannot show this question type itself: the module draws it. Try it loads it in
  the player."
- De **instellingen als rijen**: dat is wat een docent van een PCI kan en mag veranderen.
- Een zin die zegt wat de vraag teruggeeft ("It hands back one name (RESPONSE)").
- **Save** zegt op een geopend bestand wat er veranderd is, attribuut voor attribuut. Daarmee kan
  de auteur zien dat de rest onaangeroerd is.

## Wat het opoffert

- **Een zin schaalt niet.** Vier tot zes velden passen; twintig niet. Daarom staan zeldzame
  instellingen alleen in Properties, en moet per interactie gekozen worden wat in de zin komt.
- **Vertalen is lastiger.** Woordvolgorde verschilt per taal; elk zinsdeel wordt een i18n-sleutel
  met plaatshouders, en een vertaler kan velden moeten omdraaien. Dat kost meer dan losse labels.
- **De zin maakt het object hoger** dan wat de leerling ziet (zoals de voetregel in 3a al deed).
- **Dubbele plek.** De instellingen van de zin staan ook in Properties. Dat is bewust (E4 uit 3a:
  dezelfde sleutel op meer plekken), maar het is meer om te bouwen en gelijk te houden.
- **De knop staat in het prototype op een eigen regel**, niet in een zin tussen de tekst.
- **PCI-instellingen zijn naam-waardeparen zonder hulp.** De editor weet niet welke namen een module
  kent of welke waarden mogen. Een module zou dat kunnen aanleveren; QTI regelt het niet.
- **Het prototype herbouwt het vel bij elke wijziging.** De focus wordt daarna teruggezet. In de
  bouw blijven de velden staan.

## Grens met andere stappen

- **Stap 4**: punten, regels, het bereik bij de slider, het aantal keer afspelen in een regel,
  optellen van eigen en externe scores, het juiste antwoord van een PCI.
- **Stap 5**: de feedback na de knop. Het prototype maakt alleen de eenvoudigste vorm (één blok, één
  regel) zodat pad 5 een geldig item oplevert.
- **Stap 6 en 7**: template- en contextvariabelen aanmaken; alternatieven voor drawing; catalogus.
- **Stap 10**: modules en mediabestanden aan het pakket toevoegen.

## Wat bewust niet gedaan is

- Geen eigen renderer voor PCI's en geen echte speler: *Try it* is nagebouwd.
- Geen bewerken van de verouderde custom interaction: alleen tonen en bewaren.
- Geen instellingen voor tekengereedschap bij drawing: QTI heeft ze niet.
- Geen wissel van soort: de dialoog zou alleen "not possible" tonen.
- De families uit 3a en 3b staan niet in de galerij. Niet in variant A of B gekeken.

## QTI-spec-paragrafen die geraakt zijn

`info§5.134` slider · `info§5.92` media · `info§5.44` drawing · `info§5.165` upload · `info§5.45`
end attempt · `info§5.36` custom · `info§5.106` PCI en `info§5.77` interaction modules ·
`info§4.5.10` external-scored · `info§5.120` rubric block · `impl§3.7.9.3` tracks · `impl§3.7.12`
PCI. Regels: MINMAX-04, MINMAX-05, BIND-01/02, ALT-01, AUTH-01, AUTH-08, AUTH-12, PCI-01/02/03,
LABEL-01. Besluiten: ADR 0010, 0011, 0013, 0023, 0024, 0027.

## Hoe getest

Playwright, headless **Chromium en WebKit**, 1320 × 1100. Scripts in `bron/`.

1. **`test-paths.mjs`: de zes paden en Try it, alleen met het toetsenbord** (509 aanslagen, geen
   muis, geen geprogrammeerde focus), 52 controles. Alle paden afgevinkt, 0 keer blijvend focus op
   `body`, geen consolefouten, in beide engines. Onder meer:
   - slider: stap 5 in de zin, juiste waarde met pijltjes en `Page Up`, getypte 83 springt naar 85,
     einden schuiven mee, bereik 80–90 als regel;
   - audio: ondertitels uit het pakket, hoogstens 2 keer, de derde keer geweigerd in Try it;
   - drawing: geen plaatje zonder beschrijving, AUTH-12 komt en gaat, eigen outcome;
   - upload: PDF uit de lijst, een PNG valt in Try it buiten de lijst;
   - knop: waarschuwing, adaptief maken, feedbackblok;
   - PCI: geopend bestand ongewijzigd in XML; één instelling gewijzigd; Save meldt precies die ene
     wijziging; boomvergelijking bevestigt dat alleen dat attribuut verschilt (commentaar, markup,
     modules, variabelen en declaratie staan er nog); fallback configuration; variabelen aan en uit;
     niet-welgevormde markup geweigerd.
2. **`test-extra.mjs`**, 21 controles: demo-inhoud, twee extern gescoorde vragen naast een regel,
   één extern gescoorde vraag alleen (`SCORE` zelf), de verouderde custom interaction ongewijzigd
   teruggeschreven, muis op de slider, decimale stap, `orientation`/`reverse`/`step-label`/
   beginwaarde, tweede ondertitel en standaard wisselen, video met `loop` en `coords`, een nieuwe
   PCI uit een module, en een geopend bestand met `fallback-configuration` (fout, `F8`, hernoemen).
3. **axe-core 4.14** op 25 toestanden per engine: geen overtredingen.
4. **XSD**: 14 XML-bestanden uit deze runs (alle paden, zeldzame opties, nieuwe en geopende PCI) zijn
   geldig volgens `spec/tools/validate.mjs` (libxml2) en `validate-xerces.mjs`.

**Tijdens het testen gevonden en hersteld:** de XML-declaratie die bij het terugschrijven van een
geopend bestand verdubbelde; focus die naar `body` viel als een wijziging het vel herbouwde terwijl
Tab onderweg was; en een keuzelijst die bij het bladeren de focus naar een nieuw blok verplaatste.

**Niet getest:** een echte schermlezer, Firefox, aanraakbediening, donker thema en contrastthema's,
vertaalde zinnen, en docenten.
