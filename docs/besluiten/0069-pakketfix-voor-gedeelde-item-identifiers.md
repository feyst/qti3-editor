# 0069 — Een pakketfix over meer bestanden: elke vraag krijgt de identifier van zijn verwijzing

Datum: 2026-12-23 · Status: aanvaard (2026-12-25; gebouwd: de pakketfix voor PKG-08). Voorstel: model-validatie; lead besliste 2026-12-23
dat de fix gebouwd wordt; architect-review verwerkt. Vult aan: ADR 0052 (fixes), ADR 0062 (undo van het pakket), regels PKG-08, TEST-10.

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Vraag

De officiële CAT-pakketten (CitoCat, EchoAdapt) openen met meldingen PKG-08 ("deze vraag heeft dezelfde identifier als …")
en TEST-10 ("de identifier van de verwijzing wijkt af van die van de vraag"), zonder herstelknop. In die pakketten
dragen negen vragen één identifier, terwijl elke verwijzing (`qti-assessment-item-ref`) een eigen identifier heeft, gelijk
aan de mapnaam van de vraag. TEST-10 kan niet in de toets worden opgelost: een verwijzing kan de identifier van haar
vraag niet nemen zonder dubbele identifiers in de toets (TEST-04). Het herstel zit in de vragen, dus in andere bestanden.

## Besluit

1. Een fix mag meer bestanden van het pakket wijzigen. `FixDef.runPackage(edit)` maakt de wijzigingen op kopieën die
   `edit(pad)` geeft; `applyFix` geeft ze terug als `FixResult.files` (pad naar bewerkt document) naast `document`
   (het document waarop de melding staat). `Fix.package` meldt aan de aanroeper dat de fix meer bestanden wijzigt. Het
   model schrijft niets weg.
2. De aanroeper schrijft `document` en `files` als één stap in het pakket. In de app doet `package/fixes.ts` dat in
   dezelfde `edit(...)` van het pakket als alle andere pakketacties, dus één Ctrl+Z-stap over alle bestanden (ADR 0062).
3. Eerste gebruiker: PKG-08, fix `use-ref-identifiers`, "Give each question the identifier of its reference". Elke vraag
   met precies één verwijzing in de toetsen van het pakket, waarvan de identifier afwijkt, krijgt die identifier. Een
   vraag met meer verwijzingen of zonder verwijzing blijft zoals ze is. De identifier in de metadata van de bron (PKG-04,
   `lom:general/identifier/entry`) volgt mee als hij gelijk was aan de oude. Verwijzingen heten zo, dus er verwijst niets
   naar de oude identifier van een vraag (items worden bij identifier alleen via de verwijzing aangesproken).
4. De fix wordt alleen aangeboden als het resultaat geldig is: de identifiers van alle vragen van het pakket zijn daarna
   verschillend (geen PKG-08 en geen nieuwe botsing). Zo niet, dan is er geen knop; de melding blijft het zeggen.
5. Alleen de melding van het manifest (PKG-08, "Not right yet") biedt de fix aan. In de kantlijn van een toets (TEST-10)
   kan het niet: die werkt op één document.

6. De verwijzingen worden gelezen in alle toetsen en losse sectiebestanden van het pakket; een gelijke verwijzings-identifier
   voor dezelfde vraag telt één keer.
7. Open tabs: de fix loopt via dezelfde pakketbewerking als alle andere (ADR 0062 §2d). Een vraag die in een tab openstaat
   doet mee zoals de tab hem nu heeft en krijgt de wijziging als stap van die pagina; een tab die dat niet kan (toets,
   gedeelde tekst) weigert de hele bewerking met de melding "open in a tab", dus er wordt geen werk overschreven.
8. Bewust ongewijzigd: de identifiers van resources en het manifest, branch-rules en variabelen in de toetsen (die
   verwijzen via de identifier van de verwijzing, die gelijk blijft) en CAT-data; alleen `qti-assessment-item/@identifier`
   en de gelijke `lom:entry` veranderen.
9. Eén toepassing lost alle PKG-08-meldingen van het pakket op; de resource-identifiers en `identifierref` blijven
   bewust gelijk, en de CAT-enginedata (`settings.data`) gebruikt de verwijzings-identifiers en sluit daarom aan.
10. De fix gebruikt voor de andere bestanden alleen de nieuwe identifier uit het model en zet die op de bytes die de
    pakketbewerking heeft (de stand van een open tab, ADR 0062 §2d), zodat onopgeslagen werk blijft staan. Bewezen in
    `pkg08OpenTab.test.ts` (nieuwe identifier in de tab, typwerk blijft, Ctrl+Z zet beide terug, na Opslaan geen PKG-08).

## Gevolgen

- Na de fix is er in beide CAT-pakketten geen PKG-08 en geen TEST-10 meer (test in `apps/web/src/shell/package/pkg08Fix.test.ts`
  en `packages/conformance/src/validation/qti2-corpus.test.ts`).
- Een open tab van een gewijzigde vraag volgt via dezelfde pakketstap als andere pakketacties.
- Vragen zonder verwijzing houden hun identifier (besluit 3); wat de docent ermee kan staat in de aanvulling hieronder.

## Aanvulling 2026-12-25: een vraag die geen toets gebruikt, en TEST-10

- Heeft het pakket een toets, dan meldt de paklijst bij elke vraag van het manifest die geen toets gebruikt, ook niet via een
  sectiebestand, "No test uses this item." Twee knoppen: "Add to the test…" ("Add to a test…" bij meer toetsen; opent de
  sectiekeuze van het menu in de boom) en "Delete from the package" (het bestand en de resource, één Ctrl+Z-stap).
- Het is een opmerking (note), geen fout of waarschuwing: het pakket is geldig (een itembank met een toets mag vragen over
  hebben), de export gaat door en de paklijst opent er niet vanzelf om. Zonder toets is er geen melding.
- Geen regel in de validatielaag en geen code in de catalogus: de spec eist dit niet. De paklijst stelt het zelf vast, zoals
  bij een vreemd element in `file/metadata`. Een variant van een andere vraag (CP 3.0.0) en een bestand buiten het manifest
  (PKG-01) krijgen de melding niet.
- TEST-10 in de paklijst en in het paneel Problems van de toets biedt de pakketfix wel aan (aangevuld 2026-12-25, triage C naar A). Alleen PKG-08 is niet genoeg: is
  de identifier van de vraag in de toets al die van een sectie, en delen geen twee vragen een identifier, dan is er geen
  PKG-08 en geen knop van TEST-10 zelf. In de paklijst staat bij TEST-10 daarom "Give each question the identifier of its
  reference" als die fix deze melding oplost, naast "Open the test" (in de toetsweergave onder de melding; `test/testProblemsFix.test.tsx`). De toets wijzigt niet, de vraag wel
  (`apps/web/src/shell/package/test10Fix.test.ts`). Een vraag met twee verwijzingen houdt haar identifier (besluit 3).
