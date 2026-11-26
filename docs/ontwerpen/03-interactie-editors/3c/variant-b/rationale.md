# Variant B (stap 3c) — rationale: "Wat de leerling inlevert, en wie het nakijkt"

Prototype: [index.html](index.html), met drie documenten in tabbladen:
- *Our neighbourhood*: slider, audio, tekening, upload;
- *Capitals (adaptive)*: de hintknop;
- *Saving up (imported)*: een PCI en een oude custom interaction.

Waar elk attribuut zit: [kaart.md](kaart.md). Bouwen en testen: [bron/](bron/).

## De richting

De zeven soorten in deze stap verschillen sterk, maar een docent stelt bij elk dezelfde twee
vragen:
- **wat krijg ik terug?**
- **wie kijkt het na?**

Bij choice of match is het antwoord vanzelfsprekend. Hier niet:
- een slider levert een getal;
- media levert een aantal keer afspelen;
- drawing en upload leveren een bestand;
- een hintknop levert ja of nee;
- een PCI levert wat de module bepaalt.

Daarom eindigt elk object in deze variant met dezelfde regel, in gewone taal:

> Students hand in: **one whole number from 0 to 100** · [vinkje] scored automatically · correct 65 ± 5
>
> Students hand in: **their drawing, as a picture file** · [persoon] scored by a person · up to 2 points

Daaronder ligt één keuze die voor alle soorten gelijk is: *Scored: Automatically / By a person /
By another system / Not scored*. Die keuze schrijft wat de spec daarvoor heeft, samenhangend
(brief punt 7):
- `external-scored` op een eigen outcome;
- `normal-maximum`;
- een `qti-rubric-block` voor de beoordelaar.

Het juiste antwoord staat, waar het bestaat, **op het object zelf**, zoals in 3a: je schuift de
slider naar 65 en drukt *Mark correct* (Ctrl+Enter).

Een PCI is een **dichte doos**: je stelt hem in, je ziet welke bestanden hij nodig heeft, en de
editor bewijst vóór het opslaan dat er niets anders verandert.

## Voor wie

- **De docent zonder QTI-kennis.**
  - Ziet bij een upload "one file: PDF document · scored by a person" en hoeft nooit
    `external-scored` of `application/pdf` te kennen.
  - Ziet bij een tekening meteen een vak *For the scorer* en weet daardoor dat er een mens aan te
    pas komt.
  - Zet een hint met één knop in de zin; de editor regelt feedback, adaptief en de response
    processing.
- **De toetsconstructeur.** Krijgt met *QTI names* alle attributen te zien. Ziet in de XML dat een
  tekening haar eigen outcome heeft, naast de automatische SCORE. Kan bij een PCI modules,
  configuratie, markup en variabelen controleren.
- **De beheerder van geïmporteerde PCI's.** Wil dat de editor niets kapotmaakt. Krijgt bij openen
  *Round trip: opened and written back unchanged*, en bij opslaan een diff van precies de regels
  die hij veranderde.

## Waarom zo

1. **De opbrengstregel is de 3a-voetregel, maar met een vaste vorm.** In 3a zei de voetregel "2
   correct · students pick up to 2". Hier is er vaak geen sleutel. Wat ervoor in de plaats komt,
   is wat de docent wél moet weten: wat er terugkomt en wie het beoordeelt. De regel staat ook in
   de `aria-label` van het object, dus een schermlezer hoort hem bij het bereiken van het object.

2. **Eén scoringskeuze voor alles wat niet automatisch kan.**
   - Een tekening of upload krijgt een **eigen outcome** (`SCORE_<antwoordnaam>`,
     `external-scored="human"`, `normal-maximum`). De gewone `SCORE` blijft van de response
     processing.
   - Zo staan een automatisch nagekeken slider en een door een mens beoordeelde tekening in één
     item, zonder dat de één de ander overschrijft. Het afleversysteem telt ze op; de editor zegt
     dat ("Its own score, set from outside the item").
   - *Automatically* is bij een bestand uitgeschakeld, met de reden.
   - Ontbreken de beoordelaarsinstructies, dan volgt een *Note* (AUTH-12): "scored by a person"
     zonder "waarop" levert ongelijke beoordeling op. Het is geen waarschuwing, omdat de spec het
     niet eist. Het rubric block krijgt altijd de verplichte `use="scoring"` én `view="scorer"`.

3. **Het juiste antwoord op het object.**
   - Slider: de schuif in de editor is de echte schuif. Pijltjes per stap, Home/End, en
     Ctrl+Enter markeert de waarde. Dat is *Mark correct* uit 3a, met hetzelfde toetsgebaar.
   - *Also accept ±* tekent een groene band en schrijft `qti-gte`/`qti-lte`. Dat raakt stap 4, en
     het veld zegt dat.

4. **Foutpreventie bij de grenzen.**
   - Slider: onder 0 wordt geweigerd met de reden (ADR 0011). "to" onder "from" wordt geweigerd
     (MINMAX-05). De stap moet groter dan 0 zijn.
   - Media: *at least* en *at most* bewegen samen (MINMAX-04).
   - `autostart` wordt altijd geschreven, omdat de spec er geen default voor heeft.

5. **De hintknop regelt de hele keten** (brief punt 5).
   - De knop komt in de zin, op de cursor. Zonder cursor in een zin is hij in de galerij
     uitgeschakeld, met de reden.
   - De popover vraagt alleen wat een docent weet: de knoptekst, wat er gebeurt (*Show a hint*), de
     hint zelf, of de leerling daarna nog mag antwoorden, en *Counts as an attempt* (ADR 0011;
     standaard uit voor een hint).
   - Daarachter maakt één transactie:
     - de boolean-declaratie;
     - een outcome `FEEDBACK`;
     - het feedbackblok met de hint (stap 5);
     - `adaptive="true"`;
     - de response processing die bij een druk op de knop de hint toont en anders nakijkt en
       `completionStatus` op `completed` zet.
   - *Try it* laat het hele verloop zien: hint, opnieuw antwoorden, score.

6. **PCI: de editor weet wat hij niet weet.**
   - Een PCI kan de editor niet tekenen. Op het vel staat daarom een dichte doos, met een
     schuine-strepenachtergrond als "niet de echte weergave". Erin staan:
     - het type in mensentaal ("fraction-grid from example.org");
     - de instellingen;
     - welke bestanden hij laadt;
     - de zin "Try it runs the module in the player".
   - Het paneel op het bureau (model C, zoals de picture editor uit 3b) maakt van de `data-*` een
     **formulier**: veldsoort geraden uit de waarde, gewijzigde rijen gemarkeerd met "was 2".
     Modulebestanden krijgen een status: *in the package*, *from the internet* (waarschuwing:
     afleversystemen kunnen dat blokkeren) of *not in the package*.
   - Markup en variabelen zijn te zien en te controleren (PCI-01/02/03). Markup bewerken mag, maar
     alleen well-formed.
   - **Lossless is aantoonbaar, niet beloofd.** Bij openen controleert de editor dat lezen en
     terugschrijven precies dezelfde tekst geeft. Bij opslaan toont hij welke regels veranderen,
     en hoeveel er gelijk blijven.
   - Dat is de ondergrens uit de brief ("lossless bewaren"), en tegelijk het antwoord op "hoe ziet
     een docent een PCI die de editor niet kan renderen".

7. **De oude custom interaction** is alleen te lezen: "kept exactly as imported", met *Show its
   XML*. Hij kan niet worden ingevoegd; nieuw werk is een PCI.

## Wat het opoffert

- **Twee scores in één item.** Een eigen outcome per door een mens beoordeelde interactie is
  zuiver, maar het totaal ontstaat pas in het afleversysteem. Wie één SCORE wil die alles omvat,
  moet in stap 4 een andere keuze maken. Het alternatief, `external-scored` op SCORE zelf, zou de
  automatische delen uitschakelen.
- **De hintknop maakt het hele item adaptief.** Dat is wat de spec vraagt om opnieuw te kunnen
  antwoorden. Een item met meerdere vragen gedraagt zich daardoor anders. De keuze staat daarom
  zichtbaar in de popover en in het item, en is uit te zetten.
- **Het PCI-formulier raadt de veldsoort.** Zonder beschrijving van de module (die de spec niet
  kent) is "60" een getal en "green" tekst. Een module met eigen betekenissen ("0.0,1.0") blijft
  een tekstveld. Een moduleleverancier kan later een beschrijving meeleveren; dat is niet
  ontworpen.
- **Media in Properties, niet op het vel.** Het atoom toont een speler en een feitenregel; alle
  instellingen staan in Properties. Dat is model C, en het is consistent, maar je ziet niet "op
  het vel" waar de ondertitels staan.
- **Een diff is technisch.** Voor de beheerder van PCI's is hij precies goed. Een docent ziet
  vooral "1 line changes; the other 43 lines stay exactly as they were".
- **Niet gebouwd** (alleen beschreven):
  - een nieuwe PCI vanuit een module;
  - de knop om `fallback-configuration` om te zetten (ADR 0010);
  - een echte player in *Try it*;
  - de koppeling van extended text aan dezelfde scoringskeuze (3a toont "Scored by a person").

## Grens met stap 4 en 5

- **Stap 3** legt vast *wat* juist is (de sliderwaarde) en *wie* scoort.
- **Stap 4** gaat over de punten, deelscores, de tolerantie als regel en het optellen van menselijke
  en automatische scores.
- **Stap 5** gaat over de feedback.

De hintknop maakt in stap 3 al één feedbackblok; de rest van de feedbackontwerpen hoort bij stap 5
(*Feedback… (step 5)*).

## Regel voor de regelcatalogus

Het voorstel SCORER is opgenomen als **AUTH-12** (note): een interactie met een eigen outcome
`external-scored="human"` en zonder `qti-rubric-block use="scoring"`. De ernst is note, omdat de
spec het niet eist en het IG-voorbeeld ook geen rubric heeft. Het prototype toont het als *Note* in
Problems, zonder vlag op het object.

## Hoe getest

Headless **Chromium en WebKit** (Playwright 1.65, 1300 × 1000). [bron/paths.mjs](bron/paths.mjs)
loopt de zes paden door via de echte UI. Pad 1, 5 en 6 gaan alleen met het toetsenbord. Na de
stappen wordt gecontroleerd dat de focus niet op `body` staat. Resultaat: **52 van 52 controles
geslaagd in beide engines**, zonder consolefouten.

1. **Slider**
   - Galerij met het toetsenbord.
   - Range 0–100, stap 5. −10 wordt geweigerd met de reden (ADR 0011).
   - Enter op het object geeft de focus aan de schuif. Home + 13 × → en Ctrl+Enter geven correct 65.
   - ±5 geeft in de XML `qti-gte` 60 en `qti-lte` 70.
   - *Try it*: 100 geeft 0 van 1, de sleutel 1 van 1.
2. **Audio**
   - Interview uit het pakket. *At most…* geeft `max-plays="2"`.
   - Captions *English* (`label` op `track`); `autostart="false"` wordt geschreven.
   - *Try it*: na twee keer afspelen is de knop uit ("Played 2 of 2").
3. **Tekening**
   - Zonder beschrijving wordt de afbeelding geweigerd (ALT-01).
   - De plattegrond, met de focus daarna op *For the scorer*. Zonder instructies staat er een
     *Note* AUTH-12.
   - In de XML: `external-scored="human" normal-maximum="2"`, een rubric block met
     `use="scoring" view="scorer"` en `base-type="file"`. *Automatically* is uitgeschakeld.
4. **Upload**
   - PDF staat aangevinkt; `type="application/pdf"`.
   - *Try it*: `essay.docx` wordt geweigerd, `report.pdf` ingeleverd.
5. **Hintknop**
   - Tab met pijltjes, cursor in "Not sure?", galerij.
   - De popover opent met de focus op "Show hint"; de hint wordt getypt.
   - Esc gaat terug naar de knop in de tekst.
   - In de XML: `adaptive="true"`, `count-attempt="false"`, het feedbackblok HINT en
     `completionStatus`.
   - *Try it*: hint tonen, "you can still answer", daarna Lisbon geeft 1 van 1.
6. **PCI**
   - Bij openen geldt de round-trip: identieke tekst, in beide engines.
   - Enter op de doos, *Columns* 2 → 3.
   - Markup die niet well-formed is, wordt geweigerd; Esc breekt het bewerken af.
   - Ctrl+S toont een diff van precies één regel. Na *Save* verschilt het bestand in één regel van
     het origineel; het commentaar en de oude custom interaction blijven staan. Esc zet de focus
     terug op de doos.

**XML:** alle drie de documenten zijn na de paden **XSD-geldig** in libxml2
(`spec/tools/validate.mjs`) en Xerces (`validate-xerces.mjs`), uit beide engines.

**axe-core** (4.14) is schoon in 12 toestanden, in Chromium en WebKit:
- het begin en het gevulde document;
- Properties van slider, media en tekening;
- *Try it* van de slider;
- de galerij;
- het adaptieve document en de popover van de hintknop;
- het geïmporteerde document, het PCI-paneel en de opslaandialoog met de diff.

**Niet getest:**
- een echte schermlezer en Firefox;
- de toegankelijkheidsboom via CDP;
- echte audio, video en een echte PCI-player;
- het slepen van de slider met de muis (alleen het toetsenbord);
- de verticale slider (alleen de instelling).
