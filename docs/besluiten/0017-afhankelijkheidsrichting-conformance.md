# 0017 — Afhankelijkheidsrichting qti-model ↔ conformance

Datum: 2026-11-26 · Status: besloten (lead)

- `packages/qti-model` importeert `@qti3-editor/conformance` nooit, ook niet in tests
  (geen cyclus in de Turborepo-graaf; het model blijft zonder testharnas bruikbaar).
- `packages/conformance` hangt af van `qti-model`. De koppeling van de RP-engine en de
  validatielaag aan de motor-onafhankelijke gevallen (`runRpCases(engine)`, corpus-runs) staat
  in tests in `packages/conformance`.
- Tests in `qti-model` koppelen zich aan matrixrijen via de naamconventie `[specRef] naam`,
  die de dekkingsscan herkent; `specTest()` is voor tests buiten `qti-model`.
