# Rationale — stap 7, variant A "Review, as in Word"

**Richting.** Een docent zoekt toegankelijkheid in Word op het tabblad **Review** (Controleren). Daar staan
Check Accessibility, Read Aloud, Translate en de opmerkingen in de kantlijn. Deze variant zet alles op dezelfde
plekken.
- Een alternatief voor een stuk inhoud is een "opmerking voor een bepaalde leerling": een ballon in de
  kantlijn bij dat stuk.
- Uitspraak en "niet voorlezen" zijn markeringen in de tekst.
- De controle is de checker van Word, met de oplossing bij elke melding.
- **Preview as a student** laat zien en horen wat een leerling met een bepaald profiel krijgt.

## Voor wie

Voor de docent die een item toegankelijker wil maken zonder het catalogusmodel te kennen. Hij hoeft niet te
weten dat een gebarentaalvideo een `qti-card support="sign-language"` in een `qti-catalog` is, waar het element
met `data-catalog-idref` naar wijst. Hij kiest "Sign language video" uit een lijst in gewone woorden en ziet een
ballon "Paragraph 1 · Sign language video".

Voor de specialist (toetsconstructeur, toegankelijkheidsdeskundige):
- de Accessibility-tab per element, met ARIA, content role en klassen;
- alle 46 ARIA-attributen;
- de vrije `data-*` op vertalingen;
- de check met regel-id's (View › Show QTI names in stap 2).

## Waarom zo

1. **Een bekende plek.** Review in Word is het tabblad voor "nakijken en verbeteren".
   - Read Aloud werkt met dezelfde toets (Ctrl+Alt+Space) en markeert wat het leest.
   - De checker heeft dezelfde opbouw: fouten, waarschuwingen, tips en "recommended actions".
   - De statusbalk zegt, zoals in Word, "Accessibility: Investigate".
   - Find (Ctrl+F) selecteert een woord, zodat alles ook zonder muis werkt.
2. **Alternatieven als opmerkingen.** De brief vraagt dat je ziet welke inhoud voor welke ondersteuning een
   alternatief heeft.
   - Ballonnen in de kantlijn zijn het model dat docenten kennen voor "iets dat bij deze alinea hoort maar niet
     in de tekst staat".
   - "Show only: Sign language video" is "laat alleen opmerkingen van één persoon zien".
   - Het overzicht in de check is de tabel ervan.
   - Sluimerende inhoud wordt zo toch zichtbaar, zonder dat het vel vol raakt.
3. **Eén vraag, één dialoog.** Alternative…, Glossary…, Translate word…, Pronunciation… en Do not read
   aloud… zijn elk één beslissing in gewone woorden. De editor maakt catalog, kaart, entry, span en
   attribuut, met de regels van de spec:
   - één kaart per support;
   - één default per kaart;
   - bestanden alleen uit het pakket;
   - `data-ssml` als geldige JSON;
   - de vaste volgorde van companion materials.

   Fouten die de spec verbiedt, kan de UI dus niet maken. De check vangt wat uit een bestand komt.
4. **Horen wat je instelt.** Uitspraak is pas goed als je het hoort.
   - De dialoog zegt "Will be read as: “kilometres per hour”" en heeft Listen en Listen as written.
   - Het Read aloud-venster toont altijd het transcript: wat gezegd wordt, wat wordt overgeslagen en
     waarom. Dat werkt ook als de browser geen stem heeft.
   - De stem van de browser is een benadering. De noot zegt wat alleen de player doet (fonetiek).
5. **Het DOM is het model.** Alle handelingen zijn kleine wijzigingen in de XML van het item.
   - Een onaangeraakt item wordt verliesvrij teruggeschreven.
   - SSML-elementen, `ext:`-supports, onbekende `data-*` en `qti-calculator-info` blijven staan, ook als de
     UI ze niet bewerkt.
6. **De studentpreview zegt wat er verandert.** Een profiel kiezen geeft een lijst, bijvoorbeeld:
   - "Sign language video for Paragraph 1";
   - "“km/h” is read as “kilometres per hour”";
   - "Read-aloud skips Formula".

   Daarnaast de weergave zoals de leerling hem krijgt (video, voorleesknoppen, klikbare glossarywoorden). Zo
   ziet de auteur het verschil zonder te vergelijken.

## Wat het opoffert

- **De kantlijn kost breedte.** Het vel en de ballonnen hebben samen ongeveer 990 px nodig. Op een smal
  scherm moet de kantlijn inklappen tot een teller per blok, zoals de "eenvoudige markering" van Word. Dat is
  niet uitgewerkt.
- **Alternatieven zitten achter een dialoog.** Wie veel kaarten maakt (een programma met vijf supports per
  alinea), klikt vaak Alternative…. Een tabelweergave "alle inhoud × alle supports om in te vullen" zou dan
  sneller zijn. Die tabel staat alleen als overzicht in de check.
- **Uitspraak alleen via `data-ssml`.** Dat zijn vijf functies (ADR 0014). Voor emphasis, voice of audio moet de
  auteur via More options. Wat uit een bestand komt blijft wel staan.
- **De voorleesstem van de browser is niet die van de player.** Fonetiek (IPA) en de meeste say-as-soorten kan
  een browserstem niet. Het transcript zegt dat eerlijk, maar wat je hoort is een benadering.
- **Een formule "niet voorlezen" maakt een span.** MathML kent geen `data-*`. De editor zet het attribuut daarom
  op een span eromheen; die span is extra in de XML.
- **Companion materials staan in een dialoog.** Een docent die alleen "rekenmachine mag" wil zeggen, opent
  Materials…. Stap 9 kan dat korter maken (bijvoorbeeld op toetsniveau).
- **Prototype.** In het prototype is typen geblokkeerd: tekst bewerken is stap 2. Bestanden toevoegen gaat
  via Media en is niet nagebouwd. De gebarentaalvideo is een getekende voorbeeldvideo (`bron/make-media.mjs`).

## Getest

`node bron/test.mjs` draait vier scripts in Chromium en WebKit, en bedient alles met het toetsenbord:
- de zes paden;
- de Accessibility-tab;
- alle ARIA-attributen;
- andere supports en verwijderen met Ctrl+Z;
- glossary in de kantlijn en de preview;
- het filter;
- alle materialen in de vaste volgorde;
- verliesvrij lezen;
- donker en forced colors.

Per engine 48 controles en 20 axe-staten, alles schoon, en de focus komt nooit op `body`. De zes geschreven
XML-bestanden zijn geldig in libxml2 en Xerces.
