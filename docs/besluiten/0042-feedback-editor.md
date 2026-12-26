# 0042 — Feedback-editor (ontwerpstap 5)

Datum: 2026-12-04 · Status: besloten (team, op advies van de jury)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, blind beoordeeld met spec-oordeel (`docs/ontwerpen/05-feedback/jury.md`):
D "Who sees what" 61/75, C "Schrijf het waar de leerling het ziet" 52, B "Feedback met een
wanneer-zin" 49. B viel af op XSD-ongeldige XML (lege identifier via *Something else*), eigen
mark-namen naast ADR 0029 §2b en ontbrekende template-omzetting.

## Keuze
Variant D: feedback toevoegen met **Ctrl+Shift+F** (of Insert › Feedback) via een dialoog *Where* /
*When* in gewone taal; controle met de tabel **Who sees what** (rij per feedback, kolom per
voorbeeldleerling, berekend door de item-sessie uit `packages/qti-model`); eigen regels als treegrid
met formule en zin (ADR 0034). Regelvorm volgens ADR 0029 §2a/§2b.

Overnemen uit C: de zin met velden op het object (*Shown [when/unless] [question 1] [is wrong], as a
[message]*), Enter naar het volgende antwoord bij *Inside every answer*, een eigen moment met een
**naam** en een **plek** bij eigen regels, tellers per kolom en FB-01 voor een rij zonder
voorbeeldleerling, *New example student…*.
Overnemen uit B: inklapbare banner met engine-waarden, vlaggen *Empty* en *Never shown* in de rijkop,
het korte pogingenlogboek in de statusmelding, de dialoog *What / After / Why* bij de overstap naar
eigen regels.

## Herstellen in D
1. **"Try again" (adaptief):** antwoordfeedback per poging opnieuw opbouwen; de vorm legt de
   spec-analist vast in ADR 0029. Voorbeeldleerling "wrong, then right" in de tabel.
2. Snelle oplossing voor ADAPT-01 biedt ook "na n pogingen" (`numAttempts`).
3. Geen identifiers in labels bij eigen regels; formulenotatie als ADR 0034.
4. Titel van een pop-up standaard leeg (inhoud in de taal van het item, geen UI-tekst).
5. Eén `role=status`; uitleg in dialogen via `aria-describedby`.
6. Per gekozen antwoord alleen bij identifier-responsen (ADR 0029 §2b, aangevuld 2026-12-04).
7. Blok in een keuze instelbaar in Properties › *Where and how*; contrast `.is-sel` in donker.

## Beslispunten
1. **"Fout" omvat "leeg"** standaard ("wrong or not answered"); kiest de auteur ook "not answered",
   dan wordt "wrong" "is answered wrong".
2. **Overstap naar eigen regels:** alleen het scoringsdeel wordt van de auteur; de feedbackgroep blijft
   beheerd (model B), met de meldingen van D.
3. **Controle:** de tabel Who sees what is de kern; Show as/Try it lezen uit dezelfde sessie.
4. **`aria-live="polite"`** standaard op block en inline feedback, instelbaar in Properties ›
   Accessibility.
5. **Per gekozen antwoord buiten identifier-responsen:** uitgeschakeld met reden.
6. **Namen van marks:** die van ADR 0029 §2b.

## Gevolgen
- Bouw in `packages/editor`/`apps/web` na de scoring-editor (ADR 0034); één engine voor tabel, Try it
  en scoring.
- Spec-analist: vorm voor "try again" in ADR 0029.

## Aanvulling 2026-12-11: de pop-up (`qti-modal-feedback`) heeft een eigen bewerkplek

**Probleem.** `qti-modal-feedback` is een kind van het item, buiten `qti-item-body`. De pagina toont
het dus niet, en de gekozen variant D noemt alleen "pop-up" als *Where*. Zonder eigen plek konden
titel, tekst en voorwaarde van een pop-up nergens bewerkt worden (info§5.93; 6 dekkingsrijen).

**Besluit.** Een paneel **Pop-ups after submitting** onder de pagina, naast de Draws-tabel (ADR
0045), alleen zichtbaar als het item een pop-up heeft.
- **Toevoegen:** Ctrl+Shift+F › *Where* › *In a pop-up after submitting* (of Insert › Feedback ›
  Feedback after answering); *When* is dezelfde lijst als bij een blok (right / wrong or not
  answered / not answered, per vraag). De focus gaat naar de tekst van de nieuwe pop-up.
- **Per pop-up:** *When* (de mark `identifier`; een eigen waarde staat als "Own condition: x"),
  *Title* (leeg = geen `title`, het attribuut is optioneel, besluit 4 van deze ADR), *Text* (de
  inhoud van `qti-content-body`, in dezelfde paginabewerker als een feedbackblok), *When it applies* (`show-hide`,
  altijd geschreven), *Feedback variable* (`outcome-identifier`, standaard FEEDBACK) en *Remove*.
- **Rijke inhoud** (aanvulling 2026-12-25, info§5.93): de tekst is een pagina met dezelfde regels
  als een feedbackblok, zonder vragen, feedback en instructies (`use` `modalFeedback`). Zolang de
  cursor erin staat, werken Insert, Format en Undo daarop. Wat de pagina niet kent, blijft staan
  zoals het is; stijlbestand en catalogus van de pop-up blijven ongemoeid.
- **Schrijven:** elke wijziging gaat door `pageHost.editItem` en daarna `writeItem`, zodat de mark
  zijn outcome en regel krijgt (ADR 0029 §2b) en een template-item standaardvorm wordt. Een
  tekstveld schrijft bij verlaten van het veld (en voor Save), niet per toets.
- **Regels:** `feedbackMarks` en de declaratie-stap van `syncFeedbackRules` lopen ook over
  `qti-modal-feedback`.

**Niet gebouwd.** `data-*` en andere uitbreidingsattributen van de pop-up; undo van een wijziging
in het paneel vanuit de pagina (komt met de itemStep-lus voor wijzigingen buiten de body).

Control-ids: `feedback.modal.when`, `.title`, `.showHide`, `.outcome`.
