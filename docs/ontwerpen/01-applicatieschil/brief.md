# Brief ontwerpstap 1 — applicatieschil

## Uitgangspunten
- Visuele stijl ligt vast: ADR 0005 + `docs/ontwerpen/00-visuele-richtlijn/variant-b/` (de
  definitieve versie verschijnt in `../00-visuele-richtlijn/definitief/`; gebruik die zodra hij
  er is). Deze stap gaat over **structuur en gedrag**, niet over kleur of font.
- Gebruikers: docenten (eenvoudig pad) én toetsconstructeurs (alles bereikbaar). UI in het
  Engels. Web + desktop (Windows, macOS, Linux).

## Wat de schil moet regelen
1. **Commandostructuur.** Lint, menubalk + werkbalk, of iets anders — en waarom. Laat zien hoe
   *alle* functiegroepen een plek krijgen (zie lijst hieronder) zonder het gewone pad te
   verzwaren. Platformconventies (macOS-appmenu, Alt-mnemonics op Windows/Linux, Ctrl/Cmd).
2. **Projectmodel en navigatie.** Een gebruiker werkt aan een *pakket* (content package) met
   items, stimuli, toetsen en media. Hoe zie je wat erin zit, open je meerdere documenten
   (tabs?), maak je iets nieuws aan, en hoe verhoudt een los item zich tot een pakket?
3. **Panelen.** Eigenschappen (volgt de selectie), problemenlijst, documentoverzicht/outline,
   eventueel declaraties/variabelen. Indeling, in- en uitklappen, wat zie je standaard.
4. **Eenvoudig en expert.** Hoe werken de twee modi (of is het één UI met progressieve
   onthulling)? Wat ziet een docent wel en niet; hoe vindt een expert alles terug?
5. **Preview.** Hoe wissel je tussen bewerken en kandidaatweergave (incl. antwoord geven en
   de score zien)? Naast elkaar, wisselen, apart venster?
6. **Opslaan en openen, web én desktop.** Desktop: bestanden/mappen en .zip. Web in
   Chromium: File System Access (terugschrijven naar map). Web in Firefox/Safari: geen
   terugschrijven, alleen downloaden als zip — ontwerp die flow zo dat gebruikers geen werk
   verliezen (ADR 0004). Onopgeslagen wijzigingen, herstel na crash.
7. **Eerste gebruik en lege staat.** Wat ziet iemand bij de eerste start; hoe maakt een docent
   binnen een minuut zijn eerste vraag? Geen illustraties met blobs.
8. **Validatie in de schil.** Problemenlijst als spellingcontrole (F8), status in statusbalk.

## Functiegroepen die een plek moeten krijgen (volledigheid)
Item-inhoud en opmaak · media/MathML/tabellen · alle 21+ interacties en PCI · response- en
outcome-declaraties · scoring (templates én vrije response processing) · feedback (modal,
block, inline) · template-variabelen en template processing · rubric blocks ·
toegankelijkheid/catalog/ARIA/SSML · stylesheets en shared-vocabulary-klassen · stimuli ·
companion materials · toets-samensteller (testParts, secties, selectie, ordening,
tijdslimieten, item-session-control, branching, precondities, outcome processing,
test-feedback) · metadata · pakket importeren/exporteren · XML-weergave (alleen-lezen of
bewerkbaar?) · instellingen · help.

## Opleveren (in `variant-<x>/`)
- `index.html`: klikbaar statisch prototype van het hele venster met het gewone pad:
  starten → nieuw item → tekst + meerkeuzevraag invoegen → juiste antwoord aanwijzen →
  preview → opslaan (desktop én web-Firefox-flow).
- `kaart.md`: per functiegroep hierboven waar die zit (menu/lint-pad, paneel, dialoog).
- `rationale.md`: voor wie, waarom zo, wat het opoffert.
