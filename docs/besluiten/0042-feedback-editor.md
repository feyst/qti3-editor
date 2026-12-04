# 0042 — Feedback-editor (ontwerpstap 5)

Datum: 2026-12-04 · Status: besloten (team, op advies van de jury)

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
