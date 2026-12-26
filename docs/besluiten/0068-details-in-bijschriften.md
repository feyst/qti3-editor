# 0068 — Blokinhoud (details) in bijschriften; prompt en keuzes blijven alleen-lezen

Datum: 2026-12-23 · Status: aanvaard (architect, 2026-12-23). Voorstel: frontend-editor.

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig; de e2e-verwijzing is gesnoeid (081abdda). Zie `docs/team/adr-audit-2026-12-26.md`.

Vervangt het concept `concept-details-in-tekstvelden.md` van frontend-editor (verwijderd op
2026-12-25; staat in de git-geschiedenis): de vraag, de bevindingen en de keuze staan hieronder.

## Vraag
Mag `details` (Collapsible text) staan in `figcaption`, `caption` van een tabel, `qti-prompt` en `qti-simple-choice`,
en gaat er iets verloren als een item dat bevat wordt geopend?

## Wat de spec zegt
`DetailsDType` mag volgens de ASI 3.0.1-XSD in de inhoud van alle vier de elementen (info§5.42; figcaption in
BaseHTML5Flow, caption, Prompt, SimpleChoice). `caption` en `figcaption` nemen dezelfde flow-inhoud als een `td`.

## Bevinding: er ging niets verloren
Test `packages/editor/test/detailsInTextFields.test.ts`: een item met `details` in elk van de vier velden komt
ongewijzigd en XSD-geldig terug. In `figcaption` en `caption` werd `details` een `opaque_inline`-atoom, in `qti-prompt`
en `qti-simple-choice` een alleen-lezen veld met de XML bewaard. Alleen niet bewerkbaar.

## Besluit
1. **Niveau A (stand van nu)** blijft: Collapsible text gaat in blokcontexten.
2. **Niveau B voor `figcaption` en `caption`.** Het editorschema geeft beide `content: 'flow+'` (was `inline*`).
   Tekst die direct in het element staat, wordt gelezen als impliciete alinea (`implicit: true`, dezelfde regel als in
   een tabelcel of `dd`) en teruggeschreven als kale tekst. Een bijschrift met `<p>` houdt de `<p>`. Geen heuristiek:
   de vorm waarin het is gelezen is de vorm waarin het wordt geschreven; een nieuw bijschrift is kaal. Tekst naast
   `details` (voor, tussen of na) blijft naast `details` staan. De regel dat twee impliciete alinea's na elkaar niet
   beide kaal kunnen worden geschreven geldt ook hier (de tweede wordt `<p>`).
3. **Geen vragen in een bijschrift (besluit lead).** De XSD staat een interactie in `caption` en `figcaption` toe,
   maar spelers tonen die daar onvoorspelbaar en een docent bedoelt het nooit. Insert > Question weigert in een
   bijschrift (`editor.page.insert.reason.questionInCaption`, regel NEST-01), met als alternatief na de tabel of figuur.
   Andere flow (lijsten, details, afbeeldingen) mag wel. Een geïmporteerd item dat er toch een heeft, blijft ongewijzigd
   staan en krijgt een waarschuwing in de probleemlijst (authoring-regel, te bouwen door model-dev).
4. **Weigertekst van Collapsible text.** `editor.page.more.reason.collapsibleNotHere` is een beperking van de editor,
   geen bewering over de standaard: de standaard staat `details` in caption, figcaption, prompt en simple-choice toe,
   alleen een kop niet (HTMLTextDType). De tekst luidt "cannot go here in the editor yet" (de UI is Engelstalig, er is
   geen Nederlandse locale).
5. **Properties.** Met de cursor in een bijschrift staat "Caption" in de lijst "Set attributes of", naast "Paragraph":
   id, class, lang en de andere gedeelde attributen van het bijschrift blijven bereikbaar, zoals bij cellen.
6. **Gevolgen.** `collapsiblePlace` en `tablePlace` raadplegen de XSD (`allowsChild`): Collapsible text krijgt een plek
   in een bijschrift. Invoegregel `inCaption` geldt alleen nog voor `summary`; in een bijschrift mag alles wat de XSD
   in een `td` toelaat. Eigenschappen > Caption blijft alleen voor een bijschrift van één alinea platte tekst
   (`captionIsPlain`), anders weigert het zoals eerder.
7. **`qti-prompt` en `qti-simple-choice` blijven alleen-lezen** zodra de inhoud meer is dan platte tekst. Er komt geen
   geneste editor: die raakt Tab-volgorde, toegankelijkheid en alle soorten interacties, en weegt niet op tegen een
   zeldzaam geval. Het veld zegt waarom het niet te bewerken is (`editor.interaction.richReadOnly`, als `title`) en
   wijst naar de XML-weergave, de route om het toch aan te passen. Heroverwegen als docenten erom vragen.

## Tests
`captionForms.test.ts`: tien vormen in `figcaption` en in `caption`, byte-voor-byte gelijk na openen en schrijven en
XSD-geldig (kaal, kaal met mark, `<p>`, `<p id>`, leeg, alleen details, tekst en details, tekst-details-tekst,
alinea en details, twee alinea's). `format/more.test.ts`: Collapsible text in een bijschrift. `insertRules.test.ts`: geen
vraag in een bijschrift. e2e `shared-attributes.spec.ts` (gesnoeid in 081abdda): de attributen van het bijschrift via "Set attributes of".
De regel van de waarschuwing volgt de byte-voor-byte-regel van ADR 0013 (schrijf terug wat er stond): de vorm-vlag is
neutraal volgens de spec.
