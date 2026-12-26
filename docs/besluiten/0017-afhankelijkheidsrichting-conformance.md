# 0017 — Afhankelijkheidsrichting qti-model ↔ conformance

Datum: 2026-11-26 · Status: besloten (lead)

Audit 2026-12-26 (66da0455): geldt; aangevuld door ADR 0073; het ESLint-patroon `xmllintRunner` staat in `eslint.config.js`. Zie `docs/team/adr-audit-2026-12-26.md`.

- `packages/qti-model` importeert `@qti3-editor/conformance` nooit, ook niet in tests
  (geen cyclus in de Turborepo-graaf; het model blijft zonder testharnas bruikbaar).
- `packages/conformance` hangt af van `qti-model`. De koppeling van de RP-engine en de
  validatielaag aan de motor-onafhankelijke gevallen (`runRpCases(engine)`, corpus-runs) staat
  in tests in `packages/conformance`.
- Tests in `qti-model` koppelen zich aan matrixrijen via de naamconventie `[specRef] naam`,
  die de dekkingsscan herkent; `specTest()` is voor tests buiten `qti-model`.

## Aanvulling (2026-11-26): `packages/xmllint-runner`
xmllint-wasm start per aanroep een worker-thread en stopt die direct weer. Op Node 24 sloopt dat nu en
dan het hele proces met SIGSEGV (details en metingen: `docs/team/conformance-tester.md`). Daarom
draait xmllint in een kindproces dat na een crash opnieuw start, in een klein eigen package.

- `packages/xmllint-runner` (MIT, alleen Node, alleen voor tests en tools) hangt van niets in deze repo af:
  niet van `qti-model`, niet van `conformance`. De richting blijft dus eenrichtingsverkeer.
- Gebruikers: `packages/conformance`, `packages/qti-model/test` (devDependency) en
  `spec/tools/validate.mjs` (relatief pad). ADR 0017 verbiedt `qti-model` alleen `conformance`; de runner
  mag dus in de tests van `qti-model`.
- `packages/qti-model/src` importeert de runner nooit (productiecode, ook bedoeld voor web en Tauri).
  ESLint dwingt dat af (`eslint.config.js`, patroon `xmllintRunner`).
- Een crash die na drie pogingen blijft komen, geeft `XmllintCrashError` en laat de test falen; nooit een
  stil "ongeldig" of "geldig".
