# Rationale — stap 11 preview en validatie, variant A "Try it like a student, with the receipt beside it"

## Voor wie
De docent die een vraag heeft gemaakt of geïmporteerd en twee dingen wil weten: *wat krijgt de leerling* en
*klopt het*. Die docent kent Word: de leesweergave om te zien hoe het eruit komt, de golflijnen en het
*Editor*-paneel met F8 om fouten één voor één weg te werken. Geen QTI-kennis nodig; wie die wel heeft
(toetsconstructeur) vindt de details één klik verder: regel-id, spec-paragraaf, alle variabelen, de trace.

## Het idee
Twee weergaven van hetzelfde item, met elk één paneel ernaast:

1. **Bewerken met Problems.** De pagina met golflijnen, rechts één probleem als kaart: wat, waar, de
   oplossing als knop, *Why?*. Daaronder de hele lijst, gegroepeerd per soort (Errors, Warnings, Found when
   trying, Updated to 3.0.1). F8 springt naar het volgende, de kaart krijgt focus, het element een kader.
   Na een oplossing gaat focus naar het volgende probleem en zegt de status hoeveel er over zijn. Zo werk je
   dertig meldingen weg zoals een spellingcontrole.
2. **Preview met een bonnetje.** Ctrl+F2 toont de vraag zoals de leerling hem krijgt (één player, dat staat
   erboven). Rechts *What happened*: per poging een bonnetje met het antwoord, de score, welke feedback
   verscheen en welke niet — met de reden in één regel ("needs FEEDBACK = CORRECT; FEEDBACK is WRONG") — en
   ingeklapt hoe de score tot stand kwam (de trace als zinnen) en alle waarden. De docent leest de bovenste
   regels, de constructeur klapt open.

De lagen komen samen: wat de preview op de achtergrond vindt (feedback die bij geen enkel antwoord
verschijnt, een constraint die niet haalbaar is, een custom operator) staat in dezelfde lijst onder *Found
when trying*, en een statische FB-01 die door proberen bevestigd wordt, krijgt dat erbij in plaats van een
tweede melding.

## Keuzes die de spec raken
- **Scenario als zin.** Een los item heeft geen item session control; de preview speelt het scenario van
  ADR 0015 en zegt het in één regel: "As a student: 1 attempt · feedback shown · review · solution". Alleen
  *Attempts* staat inline (die verander je het vaakst, pad 1); de rest zit in *Scenario…*, Simulate PNP in een
  eigen dialoog. Wijzigen start de preview opnieuw, want een sessie halverwege van regels wisselen bestaat niet
  in de spec.
- **Feedback die nooit verschijnt** wordt bepaald door het item te draaien met elk mogelijk antwoord (leeg,
  correct, elke keuze) en de doorsnede te nemen; `previewSignals` meldt per run. Zonder statische oorzaak
  (custom operator) geeft de kaart de oorzaak en *geen* fix: koppelen aan WRONG zou de fout verbergen.
- **Fixes zijn kleine, zichtbare wijzigingen** met Ctrl+Z, nooit stil. MINMAX-01 biedt eerst de fix die bij
  het antwoordtype past (bij één antwoord: minimum omlaag), anders ruil je MINMAX-01 in voor BIND-03.
  AUTH-16 vraagt de taal, raadt nooit (ADR 0043).
- **Vastzetten van een templatewaarde** draait een kopie van het item waarin die waarde de default is en niet
  getrokken wordt; de engine stopt dan na 100 pogingen (ADR 0014) en dat signaal staat boven het item én in
  Problems met de fix *Unlock A*.
- **Opslaan mag met errors, exporteren niet** (ADR 0013); Ctrl+S controleert alles en zegt dat.
- **3.0.0 → 3.0.1** is een eigen soort, niet een warning: er is niets mis, het verandert alleen bij opslaan.
- **Pakket**: geen 200 rijen in het zijpaneel, maar een blad (zoals een rapport in Word) dat alleen de items
  met problemen toont en kan groeperen per probleem; *Open* brengt je naar het item en zijn F8-lijst.

## Wat het opoffert
- **Geen naast-elkaar van bewerken en preview.** Je wisselt met Ctrl+F2. Wie bij elke tekstwijziging de
  leerlingweergave wil zien, moet heen en weer. Wel blijft de lijst met problemen in beide weergaven
  bijgewerkt en telt de statusbalk door.
- **Eén probleem tegelijk in het groot.** De lijst staat eronder, maar de kaart is de hoofdzaak; wie liever
  een tabel scant (alle 30 tegelijk met kolommen) krijgt dat alleen op pakketniveau.
- **Het bonnetje is tekst, geen tabel per voorbeeldleerling** zoals *Who sees what* (ADR 0042). Je ziet wat er
  bij *dit* antwoord gebeurde; voor "bij welke antwoorden" is de feedbacktabel van stap 5 de plek. De
  achtergrondcontrole dekt het gat voor FB-01.
- **Scenario-opties buiten Attempts zitten een dialoog diep.** Wie vaak met view of context werkt, klikt meer.
- **Geen tijd, geen adaptief voorbeeld, geen toetspreview** (ADR 0015 punt 2) in dit prototype.

## Bevindingen voor anderen
- **Model-dev:** `readAs` (ADR 0043) bestaat nog niet; *The voice reads* en de glossary zijn een stand-in in de
  pagina (catalog-kaarten `spoken` en `glossary-on-screen`, `data-qti-suppress-tts`). Bij de bouw één functie.
- **Model-dev:** er is geen functie voor een **geldig antwoord** (`info` §7.19.7). Het prototype telt alleen
  `min-choices`; de app heeft één functie nodig voor min-choices/associations/strings, `required`,
  `pattern-mask`, `match-min`, `min-plays`, die zegt welk attribuut faalde en welk `data-*-message` erbij hoort.
- **Model-dev:** `feedback-not-shown` komt per run; "nooit" vraagt de doorsnede over runs. Een optie
  `attempts` als *alternatieven* (elk antwoord een eigen run) in plaats van achter elkaar zou dat in de engine
  oplossen.
- **Model-dev:** `session.correctResponses` bevat alleen wat template processing zette, niet de
  `qti-correct-response` uit de declaratie; voor de solution-weergave haalt het prototype die zelf.
- **i18n:** de preview-signalen hebben codes (`preview.*`) maar nog geen Engelse teksten; de catalogustitels
  zijn Nederlands. Het prototype formuleert ze zelf (`RULE_TITLE`, `signalText`); in de app i18n-sleutels.
- **Model-dev:** `serializeItem` zet attributen alfabetisch; geen probleem voor geldigheid, wel voor diffs
  met de bron (round-trip-corpus).

## Getest
`node docs/ontwerpen/11-preview-validatie/variant-a/bron/test.mjs` draait drie scripts in Chromium en WebKit,
met het toetsenbord:
- `run11a.mjs` paden 1–3 (32 controles), `run11b.mjs` paden 4–6 (33 controles), `run11c.mjs` het pakket van
  200 items, het niet-voorvertoonbare item, menu's, help, *Show QTI* en F6 (15 controles);
- focus nooit op body, geen paginafouten, axe (WCAG 2.2 AA-tags) schoon in 18 toestanden per engine;
- de geschreven XML (8 bestanden per engine, 16 totaal) geldig in libxml2 en Xerces — ook het geïmporteerde
  item na de drie fixes (vóór de fixes is het in Xerces ongeldig door de IDREF's);
- `node bron/build.mjs --check`: `index.html` komt uit de bronnen.

Spec-paragrafen: info §2.2 (itemsessie), §2.5, §2.11.3.2, §5.37 (custom operator), §5.49/§5.52/§5.93
(feedback, `show-hide`), §5.150 (template constraint), §7.17, §7.19 (item session control, §7.19.7
validate-responses); impl §3.7 (catalog, PNP); regels FB-01, CAT-01, BIND-01/02/03, IDREF-01, MINMAX-01,
INLINE-01, PV-01, OUT-01, OUTCOME-01, AUTH-01/02/03/08/16, LANG-01, PREV-01/02/03; ADR 0001, 0005, 0006, 0007,
0013, 0014, 0015, 0034, 0042, 0043.
