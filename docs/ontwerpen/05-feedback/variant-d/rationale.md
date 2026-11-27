# Rationale — stap 5 feedback, variant D "Who sees what"

## Het idee
Feedback is **voorwaardelijke tekst op het vel**, zoals een samenvoegregel in Word ("Als … dan deze tekst").
De docent schrijft hem op de plek waar de student hem leest en kiest de voorwaarde uit een lijst die uit het
item zelf komt. Daarnaast staat één tabel, **Who sees what**: rijen zijn de stukken feedback, kolommen zijn
voorbeeldleerlingen, en elke cel komt uit de echte item-sessie. Dat is "Voorbeeld van resultaten" uit
Word-samenvoegen: met ◀ ▶ door de ontvangers bladeren en zien wat ieder krijgt.

## Voor wie
Een docent die weet wat hij wil zeggen ("bij Venus: dat is de avondster") maar niet hoe QTI dat regelt. Hij
hoeft niets te weten van outcomes, marks of regels; hij moet wel kunnen controleren dat het klopt, en dat doet
de tabel. Voor wie wél regels schrijft is er de Rules-tab van stap 4, met een eigen feedbackgroep.

## Waarom zo
- **Eén handeling, overal dezelfde.** Ctrl+Shift+F werkt op een vraag, een antwoord, een alinea, een hintknop,
  in de Rules-tab. De dialoog vraagt twee dingen: *waar* (de plek bepaalt block, inline of pop-up) en *wanneer*
  (in gewone taal). Het pad "pop-up bij goed" kost: Ctrl+Shift+F, ↓↓, Tab, Enter, typen.
- **Plek = soort.** Een docent denkt niet in modal/block/inline maar in "onder de vraag", "bij dit antwoord", "als
  pop-up na inleveren". Die drie zinnen zijn de keuze; de QTI-naam staat in Properties.
- **Controle uit de bron, niet uit een redenering.** ADR 0019 leidde de Show-standen af uit het item. Deze variant
  laat de item-sessie (ADR 0033) elke voorbeeldleerling afspelen, ook over meerdere pogingen. Dus klopt de
  tabel ook bij de hint-guard van ADR 0029 §2b, bij "fout of leeg" en bij eigen regels, waar een afleiding zou
  moeten raden. Wat de tabel toont is wat een player doet.
- **De tabel is ook de lijst.** "Alle feedback in dit item met springen" (brief punt 6) en de Show-standen
  (punt 4) zijn hier hetzelfde ding: rijkop springt naar de feedback, kolomkop toont het vel als die leerling.
- **Eigen regels worden nooit herschreven.** In een item met eigen regels krijgt nieuwe feedback zijn regel
  achteraan, met melding en regelnummer; de Rules-tab heeft *Add a feedback rule* met een formule en de zin
  eronder (notatie van ADR 0034).
- **Wat de standaardlaag niet kan, zegt hij.** "After a wrong answer, let the student try again" staat gewoon in
  de When-lijst; kiezen maakt het item adaptief met eigen regels, en Problems toont ADAPT-01 met een snelle
  oplossing. Zo ziet een docent waar de grens ligt, in plaats van er niet achter te komen.

## Wat het opoffert
- **Ruimte.** Het onderpaneel kost ±250 px hoogte onder het vel. Het is te sluiten (×, View-menu), maar wie
  het sluit verliest de controle die het hart van deze variant is.
- **Voorbeeldleerlingen zijn een selectie.** De editor kiest ze uit het item (alles goed, per vraag fout, per
  antwoord, leeg, hintroutes). Een combinatie die niemand bedacht, staat er niet in; Try it › *Keep as example
  student* vult aan. Een cel zegt "voor deze leerling", niet "voor elke leerling".
- **Geen bewerken in de tabel.** De voorwaarde verander je in Properties of de dialoog, niet in een cel; een
  matrix waarin je vinkjes zet zou een eigen logica worden die QTI niet kent.
- **Formules alleen in Rules.** In de standaardlaag ziet de docent geen formule; wie meer wil, stapt over naar
  eigen regels (*Edit the rules myself…*), met de gevolgen van ADR 0029 §4.
- **Inline feedback midden in een zin** zit niet in het prototype (wel in de kaart); het prototype doet inline
  in antwoorden.

## Ontwerpkeuzes die het team kan overnemen of verwerpen
1. *Read it out when it appears* (`aria-live="polite"`) staat standaard aan op feedback in de tekst. Dat is een
   keuze van de editor, geen spec-eis; een player die feedback na inleveren op een nieuwe pagina toont heeft het
   niet nodig, maar het schaadt daar niet.
2. Het onthouden van *Where* gebeurt per document (alleen "under" en "pop-up").
3. Zelf een *Value* of *Feedback variable* typen in een standaarditem maakt de scoring "custom", met melding en
   Ctrl+Z. Zo blijven beide attributen volledig instelbaar zonder dat de standaardvorm stil afwijkt.

## Bevinding voor model-validatie
De catalogusregel **FB-01** (`identifier-never-set`) kijkt alleen naar toewijzingen die een constante zijn. De
vorm van ADR 0029 §2b (`FEEDBACK := qti-multiple(FEEDBACK, mark)`) valt daarbuiten: feedback met een mark die
geen regel ooit toevoegt, wordt niet gemeld. Het prototype vult dat aan in de editor (zelfde berichtsleutel), maar
de regel zelf hoort de base-values binnen `qti-multiple` mee te nemen. Reproductie: `run5b.mjs`, pad 3, "typing your
own value" (de melding komt uit de aanvulling).

## Getest
`bron/test.mjs`: vier scripts in Chromium en WebKit, alleen toetsenbord voor de paden; focus nooit op body;
axe schoon in alle staten, ook donker en forced colors; alle geschreven XML geldig in libxml2 en Xerces. De
uitkomsten per leerling komen uit `createItemSession` van `packages/qti-model`; ze komen overeen met de tabellen in
ADR 0029 (sessies A–C van het hint-voorbeeld).
