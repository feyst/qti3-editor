# QTI 3 Editor

Word-achtige editor voor QTI 3.0-toetsmateriaal; web + Tauri (Windows, macOS, Linux).
Status: in ontwikkeling — zie `docs/status.md` en de ADR's in `docs/besluiten/`.

- Specs: `docs/specs/` (begin bij `README.md`). Besluiten: `docs/besluiten/`. Ontwerpen:
  `docs/ontwerpen/<stap>/`.
- Teamrollen en modelkeuze: `docs/specs/02-team.md`; agentdefinities in `.claude/agents/`.
- De officiële 1EdTech QTI 3.0-spec en XSD zijn de bron van waarheid, niet geheugen of
  aannames. Spec-vragen gaan naar `qti-spec-analist`.
- Elke QTI-output moet XSD-geldig zijn; elke spec-gedragstest verwijst naar een spec-paragraaf.
- UI: geen AI-/SaaS-uiterlijk (zie `docs/specs/01-visie-en-uitgangspunten.md`).
- Communicatie en docs in het Nederlands; code, identifiers en UI-teksten in het Engels.
  UI-teksten altijd via i18n-sleutels, nooit hardcoded.
- Licentie: eigen packages MIT, verspreide app GPL-3.0 vanwege Citolab (ADR 0003). GitHub + GitHub Actions.
