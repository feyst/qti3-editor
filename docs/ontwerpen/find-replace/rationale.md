# Find en Replace — ontwerp

Prototype: `index.html` (statisch, klikbaar; open het bestand en druk Ctrl+F). Bouwer:
frontend-editor. De zoek-API van het model legt de architect vast in een ADR; wat de UI daarvan
nodig heeft staat in §8.

## 1 · In één zin

Zoeken is een **balk boven het vel**, niet een zwevend venster: de treffer blijft altijd in beeld,
de balk zegt "3 of 12" en waar de treffer staat, en F3 werkt ook als de balk dicht is.

Voor wie: de docent die in een item of een heel pakket een woord, een naam of een spelfout wil
vinden en vervangen, zoals in Word.

## 2 · Waarom een balk en geen venster

- Een zwevend venster staat op de tekst waarin je zoekt. In Word sleep je het weg; met het
  toetsenbord kan dat niet. De balk dekt nooit een treffer af (WCAG 2.2 SC 2.4.11, Focus Not
  Obscured).
- De app heeft dit patroon al: tijdelijke modi staan als balk boven het vel (*Read aloud*,
  `properties-opbouw.md` §T3). Find sluit daarop aan, met dezelfde regels: Esc sluit, de balk zit
  in de F6-ring, de focus gaat terug naar waar de auteur was.
- Het blijft een dialoog voor hulptechnologie: `role="dialog"`, `aria-modal="false"`, met de naam
  "Find". Niet-modaal, zodat de auteur tussendoor in de tekst kan typen (klik of F6) en met F3
  verder zoekt.
- Wat het opoffert: de tabbladen *Find* / *Replace* / *Go To* van Word. *Replace* is hier één
  knop die een tweede regel opent (Ctrl+H opent hem direct). *Go To* komt er niet; Ctrl+G is al
  *Make gap* (ADR 0023).

## 3 · Toetsen en menu

| Handeling | Windows/Linux, web | macOS | Menu |
|---|---|---|---|
| Find… | Ctrl+F | ⌘F | Edit › Find… |
| Find next | F3, of Enter in het zoekveld | F3 | Edit › Find next |
| Find previous | Ctrl+Shift+G, of Shift+Enter in het zoekveld | ⇧⌘G | Edit › Find previous |
| Replace… | Ctrl+H; in de browser Ctrl+Shift+H | ⌃H | Edit › Replace… |
| Find in the whole package… | Alt+Shift+F | ⇧⌃F | Edit › Find in the whole package… |
| Sluiten | Esc | Esc | knop ✕ ("Close Find") |
| Vervangen en door | Enter in *Replace with* | idem | knop *Replace* |

- Alle vijf komen in de sneltoetstabel (`packages/ui/src/keys/keymap.ts`); Ctrl+F, Ctrl+H, F3,
  Ctrl+Shift+G en Alt+Shift+F zijn daar vrij. Shift+F3 is in de regeltabel al *Insert function*
  (zoals Excel) en de sneltoetstabel staat één betekenis per toets toe; Find previous is daarom
  Ctrl+Shift+G, zoals in browsers en macOS (besluit lead). Shift+F4 viel af: in Word is dat
  *Repeat Find* vooruit. Een browser houdt Ctrl+H voor zijn geschiedenis (de
  keymap-controle keurt hem daar af); op het web is Replace daarom Ctrl+Shift+H en kreeg zoeken
  in het pakket een eigen toets. ⌘G (Word voor Mac: Find next) is al *Make gap*,
  daarom ook op de Mac F3.
- **Web:** Ctrl+F opent onze balk. Staat de focus al in het zoekveld, dan laat een tweede Ctrl+F
  de browser zijn eigen zoekfunctie openen. Zo blijft die bereikbaar en zit niemand vast.
- Is er tekst geselecteerd (één regel), dan staat die bij Ctrl+F al in het zoekveld, geselecteerd.
- F3 met dichte balk zoekt verder op de laatste zoekterm en opent de balk; zonder zoekterm doet
  het hetzelfde als Ctrl+F.

## 4 · Waar je zoekt

### De keuze *Look in*

- **This question** (standaard; heet naar het document: *This shared text*, *This test*).
- **The whole package**: alle items, gedeelde teksten en toetsen in het pakket, ook de niet
  geopende. De treffers staan dan ook als lijst links onder de pakketboom (§6).
- Geen "selectie" als bereik in de eerste versie; zie §9.

### Wat meedoet (alles wat een mens las of schreef)

- Lopende tekst op het vel: alinea's, koppen, lijsten, tabellen, de vraag (prompt), antwoorden en
  opties, labels, feedback (blok, inline en pop-up), instructies (rubric), tekst in template-blokken.
- Tekst die in Properties staat: titel van het item, beschrijving van een plaatje (alt), tooltip
  (title), `aria-label`, placeholder van een invulveld, de eigen meldingen (`data-*-message`),
  alternatieven en glossarium uit de catalogus.
- Toets: titels van toets, delen en secties, en instructies.
- **Wel gevonden, niet vervangen:** goede antwoorden van een tekstvraag (*Accepted answers*) en
  andere waarden die de score bepalen. De treffer telt mee en wordt getoond; *Replace* is daar uit
  en *Replace all* slaat hem over en zegt dat ("2 not replaced: accepted answers stay as they are").
- **Niet doorzocht:** identifiers, klassen, bestandsnamen en adressen, scoringsregels. Daarvoor is
  de XML-weergave (zie hieronder).

### Per weergave

| Weergave | Find | Replace | Hoe een treffer eruitziet |
|---|---|---|---|
| Page (item, gedeelde tekst) | ja | ja | gemarkeerd op het vel; de huidige met een dichte lijn eromheen |
| Structure | ja | ja | rijen met een treffer hebben dezelfde markering als op het vel; de huidige treffer selecteert zijn rij; geen tellers per rij (besluit lead, 2026-12-19). Gebouwd: de rij krijgt de markering van het vel (achtergrond, stippellijn; de huidige een doorlopende lijn) én het woord *Found* (*Found: this result*), zodat het niet op kleur leunt; een treffer in een vraag of feedbackblok markeert die rij en *Item text* erboven; Replace werkt via het model |
| Test | ja | ja | de rij in de outline; tekst in Properties gemarkeerd |
| XML | ja, in de brontekst zelf | ja | selectie in de bron; *Look in* is uit, de balk heet "Find in XML" |
| Scoring | ja | nee | de rij; goede antwoorden zijn alleen-vinden |
| Preview | nee | nee | Ctrl+F zegt: "Find works on the page. Press Esc to go back." |
| Package (paklijst) | ja, *Look in* staat vast op het pakket | ja | de lijst links |

### Een treffer die niet op het vel staat

- **In Properties** (bijvoorbeeld alt-tekst): het object wordt op het vel geselecteerd, Properties
  toont het veld en markeert daar de treffer. De focus blijft in de balk. De balk zegt
  "2 of 5. Description of the picture, in Properties."
- **In iets dat nu verborgen is** (feedback bij *Show as: Student*, een ingeklapt kader): Find zet
  voor die treffer *Show hidden* aan (ADR 0052, plak 4b) of klapt het kader open, en zegt het:
  "Shown for this result; hidden for the student." Bij sluiten gaat het terug.
- **In een ander document** (pakket): het document opent als tab en de treffer is geselecteerd.

## 5 · De balk

Eerste regel: *Find* [veld] [↑ Previous result] [↓ Next result] **3 of 12** … [Replace] [✕].
Tweede regel (na *Replace* of Ctrl+H): *Replace with* [veld] [Replace] [Replace all].
Derde regel: ☐ *Match case* ☐ *Whole words only* · *Look in* [This question ▾].
Vierde regel: wat Find het laatst zei, in woorden.

- Zoeken gebeurt tijdens het typen. Er is geen knop "Find".
- Geen reguliere expressies en geen jokertekens in de eerste versie (docenten). De opties zijn
  een rij; een derde vinkje past er later bij.
- Zoeken gaat over opmaak heen: "foto**synthese**" is één treffer. Vervangen houdt de opmaak van
  het eerste teken van de treffer, zoals Word. Een treffer loopt niet over een alineagrens of over
  een object in de tekst (invulveld, formule, plaatje).
- **Volgorde: de leesvolgorde van het vel** (besluit lead), zoals een Word-gebruiker verwacht, en
  niet de volgorde van het XML. Wat niet op het vel staat (een correct antwoord, pop-up feedback)
  komt achteraan. De engine levert de treffers al zo (`pageFind`).
- Alle treffers zijn gemarkeerd (achtergrond en stippellijn); de huidige heeft daarbij een dichte
  lijn eromheen. Het verschil hangt dus niet alleen aan kleur (SC 1.4.1), en de markering haalt
  3:1 tegen het vel (SC 1.4.11).
- De knoppen ↑ en ↓ hebben een naam ("Previous result", "Next result") en `aria-keyshortcuts`.
  Zonder treffers zijn ze uit.
- Geen treffers: de teller wordt "No results" (vet, foutkleur, en het woord zelf), het veld
  blijft bruikbaar.

## 6 · Zoeken in het hele pakket

- De treffers staan links onder de boom als **Found in the package**: per document een kop met
  het aantal ("Light and growth · 3"), daaronder per treffer de plek ("Question", "Accepted
  answer") en een regel tekst eromheen, met de treffer onderstreept en vet.
- Een treffer kiezen opent het document en selecteert de treffer. F3 loopt door de hele lijst,
  over documenten heen; de teller telt over het pakket ("7 of 15").
- **Replace all** in het pakket vraagt eerst: een dialoog met per document een vinkje en het
  aantal, en de knop "Replace 14 in 3 documents". De focus staat op *Cancel* (de veilige keuze,
  `properties-opbouw.md` §3.2). Wat niet vervangen wordt, staat erbij.
- Na afloop: "14 replaced in 3 documents. Ctrl+Z restores them." Ctrl+Z direct daarna, met de
  focus nog in de balk of in de lijst, neemt de stap terug (besluit lead: dat verwacht een
  Word-gebruiker). Dat geldt zolang er sindsdien niets anders is gebeurd; typt de auteur eerst in
  een veld van de balk, dan is Ctrl+Z daar weer van dat veld. Later kan de stap terug via de
  paklijst (de geschiedenis van het pakket, ADR 0062). Hetzelfde geldt voor Replace in één vraag.
- In het pakket telt ook de titel van een document mee (de naam in de boom). In één vraag niet:
  de titel staat daar in Properties en niet op het vel.
- Staat er geen vel vooraan (een toets, de paklijst), dan staat de balk boven die weergave, zodat
  zoeken in het pakket overal werkt.
- **Eén undo-stap voor de hele actie** (besluit lead, 2026-12-19), zoals in Word: Ctrl+Z zet alle
  geraakte documenten terug, ook die niet open zijn. Het is één bewerking in het pakket, via
  `replaceMatches` (ADR 0061). Er opent geen tab voor een document dat dicht was; de paklijst toont
  het als gewijzigd.

## 7 · Wat Find zegt (live-regio)

Eén `role="status"` (polite) voor alles; de vierde regel van de balk toont dezelfde woorden, zodat
ziende en niet-ziende gebruikers hetzelfde krijgen.

| Moment | Tekst |
|---|---|
| Typen stopt (500 ms), of F3 | "3 of 12. Feedback, wrong answer." |
| Treffer in Properties | "2 of 5. Description of the picture, in Properties." |
| Pakket | "7 of 15. Question, in Light and growth." |
| Voorbij de laatste | "Back at the first result. 1 of 12. Title." |
| Voor de eerste | "On to the last result. 12 of 12. …" |
| Niets gevonden | "No results for “leef” in this question." |
| Replace | "Replaced. 3 of 11. …" of "Replaced. No more results." |
| Replace all | "12 replaced. Ctrl+Z restores them." (pakket: "14 replaced in 3 documents. Ctrl+Z restores them.") |
| Overgeslagen | "… 2 not replaced: accepted answers stay as they are." |
| Ctrl+Z | "Undone: Replace." (toegankelijkheid.md P2-1) |

- Per letter wordt niets gezegd; alleen de eindstand na 500 ms.
- De teller naast het veld is `aria-describedby` van het zoekveld, zodat een schermlezer hem ook
  leest bij terugkeer in het veld.
- Focus: Ctrl+F zet de focus in het zoekveld (inhoud geselecteerd). Volgende en vorige verplaatsen
  de focus niet; de treffer scrolt in beeld. Esc sluit de balk, haalt de markeringen weg en zet de
  focus terug op het vel met de laatste treffer geselecteerd, zoals Word.
- Tab-volgorde: veld, ↑, ↓, Replace, ✕, (Replace with, Replace, Replace all,) Match case, Whole
  words only, Look in. Alle doelen zijn minstens 24 px (SC 2.5.8).

## 8 · Wat de UI van het model nodig heeft

- Treffers in documentvolgorde, elk met: document, pad naar het onderdeel, bereik in de tekst,
  soort plek (lopende tekst, attribuut met naam, alleen-vinden) en een stukje tekst ervoor en erna.
  Dat laatste moet zonder geopende editor te berekenen zijn (pakketlijst).
- Opties: hoofdletters, hele woorden; witruimte in de XML telt als één spatie.
- Vervangen: één treffer of een lijst treffers; één undo-stap per actie (in één document, of
  over het pakket); terug komt wat is overgeslagen en waarom.
- Opnieuw tellen na een bewerking moet goedkoop zijn (de teller loopt mee tijdens het typen in het
  document).

## 9 · Bewust niet, en open

- **Niet:** reguliere expressies, jokertekens, zoeken op opmaak, *Go To*, zoeken in de Preview,
  een bereik "alleen de selectie", zoekgeschiedenis.
- **Besloten (lead, 2026-12-19):** *Replace all* in het pakket is één undo-stap voor alle
  documenten (§6), en de Structure-weergave markeert rijen met een treffer zoals het vel (§4).
- **Model:** ADR 0061 (architect) volgt dit ontwerp: treffers `text`, `attribute` en `readonly`,
  elk met index, href, pad, bereik en tekst ervoor en erna; reguliere expressies zitten in de
  API, niet in de UI.

## 10 · Woorden (via i18n, Engels)

Find… · Find next · Find previous · Replace… · Find in the whole package… · Find · Replace with ·
Replace · Replace all · Previous result · Next result · Close Find · Match case · Whole words only ·
Look in · This question / This shared text / This test · The whole package · No results ·
{{n}} of {{count}} · Found in the package · Replace in the whole package · Cancel.
Volgens de woordenlijst: *Replace* (niet Change), *Close* voor de balk (V7), geen identifiers in
de teksten.
