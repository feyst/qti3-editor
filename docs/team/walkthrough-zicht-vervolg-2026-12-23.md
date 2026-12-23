# Vervolg op de zicht-doorloop (23 dec 2026)


- K6 is vertraging, geen verouderde stand: de controle loopt achter de invoer aan (debounce van 300 ms). Gemeten:
  na het markeren staat de marge nog 0 ms op "Mark the correct answer", na 300 ms is ze weg en meldt de
  statusbalk "No problems". Test `apps/web/e2e/mark-correct-todo.spec.ts` wacht op die toestand.
- K4 is opgelost: een keuzelijst in Properties heeft de volle breedte van de kolom, het label staat erboven
  (`packages/ui/src/styles/shell.css`, `.qe-prop:has(> .qe-prop-control > select)`). Hetzelfde als de afgekapte
  selects in WebKit.
- K8 (toetsenbordstap): na "Export for delivery…" staat een balk met bestandsnaam en plaats, op de desktop met
  "Show in folder" (Rust-commando `show_in_folder`, alleen binnen de fs-scope en bestaande bestanden); de zin
  wordt ook aangekondigd. `apps/web/src/shell/ExportBar.tsx`.
