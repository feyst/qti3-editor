# Ontwerpvraag 12.2 · Een sectiebestand maken (variant A)

Status: voorstel van ontwerper-a, 2026-12-19. Prototype: [index.html](index.html), statisch,
vier toestanden.

## De vraag
Een toets kan een sectie uit een eigen bestand gebruiken (`qti-assessment-section-ref`, ADR 0046
§2). *Insert section from file…* voegt een bestaand sectiebestand in, en *Copy into this test* maakt
er weer een gewone sectie van. Twee dingen ontbreken nog:
- een sectiebestand **maken**;
- een sectiebestand **bewerken**. De rijen uit het bestand zijn in de toets alleen-lezen. De melding
  zegt "Change the file", maar in de pakketlijst is een sectiebestand een "other"-bestand dat niet
  opent.

Gevonden door ontwerper-d (stand 18-12, "Ontwerpvraag: een sectiebestand maken").

## Voor wie
Een sectie, bijvoorbeeld "Practice: fractions", wordt vaak in meer toetsen gebruikt: de jaartoets,
een oefentoets en een herkansing. Die gedeelde sectie wil de docent op één plek bijhouden. Hij kent
dit uit Word: in de overzichtsweergave van een *hoofddocument* maak je van een kop een
*subdocument* (*Create*), open je het (*Open Subdocument*) en maak je het weer gewoon (*Unlink*).

## Het ontwerp
**1. Maken vanuit een bestaande sectie (het gewone pad).** In de Outline staat in het rijmenu van
een sectie (Shift+F10, rechtsklik) **Move to its own file…**. Dat is Word's *Create subdocument*.
Het item hoort bij de soortspecifieke acties tussen *Open* en *Move up* (properties-opbouw §3.6).
- De dialoog heeft één veld, **File name**. Het staat vooraf ingevuld vanuit de titel
  ("practice.xml"), in de map van de toets.
- Er is één knop **Move**, met **Cancel** ernaast.
- Een waarschuwing staat er alleen als er iets verandert dat de docent niet ziet (zie
  "Wat verandert er onder water").
- Na *Move* blijft de rij op dezelfde plek. Ze wordt "Section file · practice.xml" en de kinderen
  worden alleen-lezen rijen, zoals bij een ingevoegd sectiebestand.
- De melding is "Practice is now in its own file, practice.xml. Ctrl+Z puts it back." Het is één
  stap in de undo.
- Het bestand wordt geschreven bij *Save*, net als een nieuw item in een pakket.

**2. Bewerken: Open the file.** In Properties van een sectiebestand en in het rijmenu staat **Open
the file**, Word's *Open Subdocument*. Dat opent een nieuwe tab "Practice — section file" met
dezelfde Outline als een toets, maar zonder parts en zonder toets-instellingen. De root is één
sectie.
- Een balk bovenaan zegt: "Section file practice.xml · used by 2 tests: … A change here changes
  every test that uses it", met *Show where it is used*.
- Opslaan schrijft het sectiebestand. Een open toetstab die het bestand gebruikt, toont de nieuwe
  rijen meteen.
- De melding "cannot be changed here" in de toets krijgt een knop *Open the file*.

**3. Een leeg sectiebestand.** De dialoog *Insert section from file…* krijgt een knop **New section
file…**. Die maakt een bestand met één lege sectie, voegt de verwijzing in en opent het bestand in
een tab. Een aparte ingang in *File › New* komt er niet bij: een sectiebestand bestaat alleen in
een toets.

**4. Terug: Copy into this test** (bestaat al) is Word's *Unlink*. Die naam blijft. Het bestand
blijft ook staan, want andere toetsen kunnen het gebruiken.

## Wat verandert er onder water (en wat de dialoog daarover zegt)
- **Sprongen naar binnen.** Een toets mag naar de section-ref springen, niet naar secties daarbinnen
  (ADR 0046 §2, "treat referred sections as leaf nodes"). Een branch rule die naar zo'n binnensectie
  springt, gaat daarom naar het begin van de ref. De dialoog noemt het aantal en de naam: "1 jump
  goes to a section inside “Practice” (“Halves”). After the move it goes to the start of
  “Practice”."
- **Sprongen naar buiten.** Een regel in de sectie die naar een sectie van de toets springt (of
  `EXIT_TESTPART`), werkt alleen in deze toets. De dialoog zegt: "1 jump in “Practice” goes to
  “Challenge”. It only works in tests that have “Challenge”." De regel blijft staan.
- **Paden.** De `href` van elke item-ref wordt herschreven ten opzichte van het nieuwe bestand.
- **Pakket.** Er komt een resource `imsqti_section_xmlv3p0` met dependencies op de items. De
  toets-resource krijgt een dependency op de sectie (ADR 0046 §2, opslaan).
- **Identifiers.** De ref krijgt de identifier van de sectie. Het bestand houdt dezelfde. Zo blijven
  sectiescores (ADR 0037) en `section-identifier` in outcome processing kloppen. Komt de identifier
  al voor in een andere toets die het bestand gebruikt, dan doen TEST-04 en TEST-07 hun werk zoals bij
  invoegen.

## Waarom zo
- **Word-model.** *Create subdocument*, *Open Subdocument* en *Unlink* zijn precies deze drie
  gebaren. De docent maakt een bestand van iets wat hij al heeft. Hij hoeft niet eerst een leeg
  bestand te maken en de vragen te verhuizen.
- **Eén plek per handeling.** Het rijmenu volgt properties-opbouw §3.6. Properties toont de
  samenvatting met *Open the file* (§3.5: Properties toont, een eigen plek bewerkt).
- **Foutpreventie.** De dialoog noemt alleen de gevolgen die de docent niet ziet. Een sectie zonder
  sprongen krijgt een dialoog met één veld.

## Wat het opoffert
- **Geen bewerken in de toets zelf.** De rijen uit het bestand blijven alleen-lezen in de toets.
  Bewerken in de toets zou ongemerkt alle andere toetsen veranderen. De tab maakt dat zichtbaar.
- **Geen sectiebestand zonder toets.** *File › New* biedt het niet aan. Wie een bibliotheek van
  secties wil zonder toets, maakt eerst een toets. Dat is zeldzaam en houdt het menu klein.
- **De sprongen naar binnen gaan verloren** als precisie: na de move springt de regel naar het begin
  van de ref. De spec laat niet meer toe.

## QTI die het raakt
`qti-assessment-section-ref` (`identifier`, `href`; info§7.5); `qti-assessment-section` als root van
een bestand (impl§6.2.8, resourcetype `imsqti_section_xmlv3p0`); `qti-assessment-item-ref/@href`;
`qti-branch-rule/@target`; manifest-dependencies (ADR 0051); TEST-04, TEST-07.

## Open punt voor de spec-analist
Mag `section-identifier` in outcome processing (bijv. `qti-test-variables`) naar een sectie *binnen*
een section-ref wijzen? Of geldt daar ook "leaf node"? Het antwoord bepaalt of de dialoog een derde
waarschuwing nodig heeft.

## Wie het bouwt (voorstel)
- **model-pakket**: het model en het pakket. Dat zijn `moveSectionToFile` (href herschrijven, sprongen
  omzetten, identifiers), de nieuwe resource en de dependencies. Ze bouwen nu *Include from file*
  (ADR 0058) en daarna de werkbalk van de Outline. Dit raakt dezelfde code (`cp/`, section-ref).
- **model-pakket of de eigenaar van `test/`**: de UI. Het gaat om het rijmenu-item, de dialoog en de
  tab "section file". Die tab hergebruikt `TestView` met een sectie als root. Dat is het grootste
  stuk (omvang M) en kan apart.
- Volgorde: na *Include from file* en de werkbalk. Totale omvang: M.
