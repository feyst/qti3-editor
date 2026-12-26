# 0016 — Taalattributen en vet/cursief in inhoud

Datum: 2026-11-26 · Status: besloten (team, op advies van de spec-analist)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: spec-vragen uit ontwerpstap 2.

## 1. `lang` en `xml:lang`

**Wat de spec zegt.** Op 117 inhouds- en interactie-elementen bestaan beide attributen. Het
Information Model noemt `lang` "the preferred approach" (`info§5.20.3#DataCharacteristic_BaseSequenceXBase.Attr_lang`)
en `xml:lang` (in het IM "language") "deprecated: instead, the 'lang' characteristic SHOULD be used"
(`info§5.20.4#DataCharacteristic_BaseSequenceXBase.Attr_language`). Zeven elementen hebben alleen
`xml:lang`: `qti-assessment-item`, `qti-item-body`, `qti-assessment-stimulus`, `qti-printed-variable`,
`qti-card`, `qti-card-entry`, `qti-html-content`. De spec zegt **niet** welke waarde geldt als beide
verschillen.

| Vraag | Besluit |
|---|---|
| Schrijven | Op elementen die `lang` hebben schrijft de editor alleen `lang`; `xml:lang` alleen op de zeven elementen die geen `lang` kennen. Nooit beide tegelijk vanuit de UI. |
| Lezen, één van beide | Die waarde geldt. |
| Lezen, beide gelijk | Bewaren zoals gelezen. |
| Lezen, beide verschillend | `lang` geldt in de editor (volgens de SHOULD van het IM); beide blijven bewaard en de problemenlijst geeft een waarschuwing. Pas als de auteur de taal van dat element wijzigt, schrijft de editor alleen `lang` en vervalt `xml:lang`, met melding. |
| Lege waarde | `lang=""` betekent "taal onbekend" en is geldig; de UI biedt het aan als "Unknown". |

Toelichting: dat `lang` wint bij verschil is een interpretatie, geen spec-eis. Players die de inhoud
als XML verwerken kunnen `xml:lang` voorrang geven. Daarom de waarschuwing en geen stille correctie.
Regel voor de validatielaag: LANG-01 (warning).

## 2. Vet en cursief: `strong`/`em` of `b`/`i`

**Wat de spec zegt.** De QTI-HTML-subset bevat alle vier (`b`, `i`, `strong`, `em`, alle van type
`HTMLTextDType`, `info§5.64#Data_HTMLText`) en geeft ze geen eigen QTI-betekenis; de betekenis komt
uit HTML. Daarnaast heeft de Shared Vocabulary de presentatieklassen `qti-italic` en `qti-underline`
(`vocab§1.1.2`) en, apart daarvan, `qti-keyword-emphasis` voor nadruk die alleen bij de PNP-support
keyword-emphasis verschijnt (`vocab§1.1.1.1`).

| Vraag | Besluit |
|---|---|
| Standaard voor de knoppen Bold/Italic (Ctrl+B/I) | `strong` en `em`. In toetsvragen markeert vet of cursief vrijwel altijd nadruk ("welke is **niet** juist"); dat is de HTML-betekenis van `strong`/`em`, en hulpmiddelen die nadruk doorgeven doen dat alleen bij `strong`/`em`. |
| `b`, `i`, `qti-italic` in gelezen inhoud | Ongewijzigd bewaren en tonen als vet/cursief; geen automatische omzetting. |
| `b`/`i` expliciet aanbieden | Niet in de werkbalk; wel via More options / Alt+Q op naam (ADR 0012, progressieve onthulling), bijv. voor titels of termen in een andere taal, waar HTML `i` voorschrijft. |
| Keyword emphasis | Een aparte functie die `class="qti-keyword-emphasis"` zet; niet hetzelfde als Bold. |
| Onderstrepen | Via `span class="qti-underline"` (er is geen `u` in de subset; zie de brief van stap 2). |

## Gevolgen
- Regel LANG-01 in `spec/rules/catalog.json` (verschillende `lang` en `xml:lang` op één element ⇒
  warning).
- Plakken uit Word/browser: `b` → `strong`, `i` → `em` alleen bij plakken van buiten, niet bij
  QTI-import.
