# Doorloop docs/testen.md stap 21-30, 26 december 2026 (66da0455)

H = moet opgelost zijn vóór de gebruikerstest, M = hinderlijk, L = klein.

Uitgevoerd door ontwerper-b, alleen op het web.

- **Build:** `vite build --mode e2e`, eerst van 387cc969 en daarna opnieuw van 66da0455, met Citolab 10.0.0-next.106.
- **Browser:** Chromium op 1280x720, bestuurd met een tijdelijk Playwright-script. Bij stap 30 ook op 900 px breed.
- **Bestanden:** het testgeheugen speelde het bestandssysteem; bestanden kiezen ging met `nextPick`. Het invoegvenster van stap 21 heeft een `<input type=file>`; dat bestand is via de file chooser van Playwright gekozen.
- **Pakket "rivers":** nagemaakt zoals het er na stap 1-12 uitziet: twee items, waarvan het eerste een plaatje heeft (`media/river.png`), en een toets met beide items.

Plaatjes staan in `doorloop-2026-12-26c/`.

## Per stap

| Stap | Wat ik zag |
|---|---|
| 21 Bestand invoegen | In orde. "Imported fragments/note.xml.", daarna Include. Op de pagina staat "Included file: ../fragments/note.xml". Rechts staan "What it shows: Extra text." en "Open the included file". In het tabblad note.xml " More." getypt: rechts staat dan "Extra text. More.". Ctrl+Z in note.xml geeft "Undone: typing or formatting." |
| 22 Ongedaan maken in het pakket | In orde. Plaatje verwijderd: "1 document uses this picture: Rivers of the Netherlands." en daarna "river.png deleted and taken out of 1 document. Ctrl+Z puts everything back." Het plaatje is ook uit het open item weg. Ctrl+Z in de paklijst geeft "Undone." en het plaatje staat weer in het pakket en in het item. Ook "Move to a folder…" op het tweede item met de toets open werkt: na opslaan staat in `tests/test.xml` `href="../extra/q2.xml"`, en na Ctrl+Z en opslaan weer `href="../items/q2.xml"`. |
| 23 Rechts naar links | In orde. De vraag loopt van rechts naar links en de editor blijft links-naar-rechts. Gespiegeld staan de panelen goed. Twee kanttekeningen: zie L1 (afstand bij Add answer, opgelost) en L2 (testen.md, aangepast). |
| 24 Alternatieven bij een gedeelde tekst | Met het pakket open: in orde. Eén Ctrl+Z haalt het alternatief weg ("Undone. Changed: Paragraph.") en Ctrl+Y zet het terug. Met niets open deed de tegel niets: zie M1 (opgelost). |
| 25 Alternatieven bij een pop-up | In orde. "Pop-up added under the page." Na Add zegt de app "Added: Simpler wording (paragraph 1). It is shown only to students whose profile asks for it." Bij een tweede keer staat het onder "Already here". Ctrl+Z geeft "Undone: a change outside the text (settings, scoring or catalog)." De tekst in testen.md week af: aangepast. |
| 26 Taal van de app | In orde. Nederlands (het staat in de lijst als "Nederlands — Dutch") wordt toegepast na herladen. Een nieuw item heeft `xml:lang="nl-NL"`. |
| 27 Export wacht op een to-do | In orde. Het plusje van het pakket, dan Short answer; in de marge staat "Give the correct answer.". Export opent "Fix these before exporting" met "To do: Give the correct answer. — Short answer 1". Ctrl+S bewaart wel: "1 to do · Saved". |
| 28 Plaatsen met klikken | In orde, ook met Citolab 106. In Airport Tags: label GLA, dan plek A geeft `GLA A`; nog eens klikken haalt het terug en het label is weer opgepakt. In Low-cost Flying geven twee plekken `A B`. Los geopend `graphic_gap_match.xml` op het web geeft per plaatje: "The editor cannot look next to a file that was opened on its own. Open the folder … or the package (.zip)". |
| 29 Try it met het toetsenbord | In orde. Spatie zegt "Picked up winter.", de pijltjes zeggen "Over Gap 2." / "Over Gap 1.". Tab zet het woord neer: "winter put in Gap 1." en het gat heet "Gap 1: winter". Enter zet een tweede woord neer: "spring put in Gap 2.". De schuif van Jedi Knights reageert op de pijltjes, PageUp, End en Home. Bahrain (volgorde): "Picked up …" en daarna "… put in Position 2.". |
| 30 F6 | In orde. De ring is: menu (File), tabbladen, pakketpaneel, importbalk ("Show details"), pagina, Properties, statusbalk, en dan weer menu. Op 900 px breed is de knoppenbalk van een nieuwe toets één regel (38 px) en stopt F6 er één keer. Shift+F6 gaat terug. |

## M

- **M1. (opgelost)** Op Start doet de tegel "Shared text" met niets open niets zichtbaars. Alleen een schermlezer hoort "Open a package first: the sheet shows the items of a package." Dat is een zin over het pakketblad, niet over de tegel; ADR 0057 §3 ging er nog van uit dat de tegel er niet was.
  - Nu maken de tegel en File › New › Shared text met niets open eerst een nieuw, leeg pakket, zoals Empty package doet. De gedeelde tekst staat dan meteen open, met de cursor erin.
  - Met losse, nog niet opgeslagen vragen blijft het zoals het was: eerst opslaan.
  - Vastgelegd in een aanvulling op ADR 0057. Test in `newSharedText.test.ts`. Plaatje: `24-tile-nothing-open.jpg`.

## L

- **L1. (opgelost)** In een rechts-naar-links-vraag zat "Add answer" tegen de samenvatting "Multiple choice, 2 correct · …" aan (`23-rtl.jpg`).
  - Oorzaak: de samenvatting staat in de taal van de app en houdt haar eigen richting, waardoor de marge aan het eind op de verkeerde kant viel.
  - De voetregel gebruikt nu een `column-gap`. E2e in `walkthrough-26.spec.ts`.
- **L2. (testen.md aangepast)** Stap 23 zei dat Arabisch en Hebreeuws nog niet in de talenlijst stonden. Ze staan er nu in, net als Perzisch. Testen.md laat nu de app-taal kiezen in plaats van de console te gebruiken.
- **L3. (testen.md aangepast)** In stap 25 wijkt de melding na Add af van testen.md; aangepast.
- **L4. (opgelost)** De Properties van een gedeelde tekst zeiden bij taal "Same as the item", ook al is het geen item (`24-tile-nothing-open.jpg`).
  - Nu staat er "Same as the shared text": een alinea neemt de `xml:lang` van de gedeelde tekst over (info§4.3).
  - In een opgenomen bestand staat er "Same as the text it is included in".
  - Tests in `shared/languageInherit.test.tsx` en `include/openIncluded.test.tsx`.
- **L5. (opgelost)** De preview van Airport Tags begon met drie zinnen over hoe deze player gebieden op een plaatje zet ("This player places areas and objects only on a picture in a form of its own. …"). Voor een docent is dat veel tekst boven de vraag.
  - De tekst komt uit de app (`preview.player.adjustedPicture`), niet uit het voorbeeldbestand.
  - Nu staat er: "The preview gives this player the picture in the form it needs. The question itself is not changed."
  - Aangepast in en, nl, de, fr en es; de andere talen houden hun langere vertaling.
  - E2e in `citolab-preview.spec.ts`.
