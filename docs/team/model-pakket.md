# Overdracht model-pakket

## Opdracht
Package-/CP-code in `packages/qti-model/src/cp/`: de gaten die ontwerper-c in stap 10 vond
(`docs/ontwerpen/10-pakketten-metadata/variant-c/rationale.md`, "Bevindingen voor het model", punt 1-7).
Niet committen (lead doet dat). `src/validation` is van model-validatie, test-session/readAs van model-dev.

## Klaar (getest in `packages/qti-model/test/package-api.test.ts`, 24 tests, XSD-gevalideerd)
1. `renameFile` / `removeFile` (`cp/package.ts`): href's in items, stimuli, tests, manifest (met `xml:base`)
   lopen mee; verplaatsen van een XML-document herschrijft zijn eigen relatieve verwijzingen alleen als de map
   verandert; `?query`/`#fragment` blijft; volgorde van bestanden blijft. `removeFile` verwijdert resource zonder
   file + dependencies erop, haalt `href` weg als het entry-bestand verdwijnt.
2. LOM/CSM-API (`cp/metadata.ts`): `readLom`, `applyLom`, `setLom`, `readLomRecords` (ook externe
   `resourcemetadata/xml`, ADR 0041 §3), `setExternalLom`, `readCurriculumStandards`,
   `setCurriculumStandards`. Per veld een `Localised` (taal -> tekst, sleutel `''` = geen taal; nooit een taal
   invullen, ADR 0038). Onbekende LOM-inhoud blijft staan. Alleen de velden uit `LomFields` zijn getypeerd.
3. `finalizePackage(pkg, { prune })` ruimt op: dependency op onbekende/niet meer gebruikte resource, file die
   ontbreekt of niet meer gebruikt wordt (href-bestand blijft), `webcontent` zonder gebruikers. Meldingen
   `cp.file-removed`, `cp.dependency-removed`, `cp.resource-removed` (info).
4. `refreshItemMetadata`: `manual.scoringMode` meegegeven (ook `[]`) is de hele set handmatige modi;
   `toolVendor: ''` verwijdert de vendor.
5. `writePackage({ pretty })` springt manifest/metadata/LOM/CSM in (`SerializeOptions.elementOnly` in
   `xml/serialize.ts`, `isManifestElementOnly` in `cp/manifest.ts`).
6. Vreemd element in `file/metadata` (andere namespace dan LOM/CSM/QTIM/cpext/xml) wordt niet geschreven, met
   waarschuwing `cp.file-metadata-dropped`; in het geheugen blijft het. `writeManifest(preserve)` schrijft het wel.
7. `documentReferences`: `template-location` (document), PCI `primary-path`/`fallback-path`/
   `primary-configuration`/`secondary-configuration`, `video@poster`, `a@href` (media).

8. (ontwerper-b) `repointReferences(pkg, from, to)`: verwijzingen naar een ander bestand laten wijzen; `writePackage`
   schrijft documenten met ASI 3.0.0-schemaLocation als 3.0.1 (melding `cp.upgraded.document-schema-location`,
   niet bij `cpVersion: 'preserve'`); `cp.packageMessagesEn` (`src/cp/messages.en.ts`, test dekt alle codes);
   zip-roundtriptest `packages/conformance/src/package-zip.test.ts` (conformance kreeg `@qti3-editor/platform`
   als devDependency; pnpm-lock.yaml gewijzigd).

9. Prestatie (brief stap 10, eis 6): `test/package-performance.test.ts`, pakket van 200 items, 10 stimuli, 150 media.
   Gemeten: lezen 15 ms, documenten parsen 10-20 ms, validatePackage 0,5-0,75 s, checkPackageSerializable 0,14 s,
   finalize 60 ms, schrijven 30 ms (ook pretty), heap +10..70 MB. Test faalt bij open+valideer > 6 s of opslaan > 9 s (3x doel).

10. Openen/opslaan via platform: `packages/platform` (web fs-access/download + Tauri, contracttests) bestond al.
   Nieuw: de brug in `qti-model/src/cp/package-data.ts`: `cp.openPackageData(data)` (pakket of los item/stimulus/test
   -> QtiPackage, los document in de root), `cp.toPackageData(pkg)` (finalize + write -> data voor `save`),
   `cp.singleDocumentData(pkg)` (voor opslaan als los .xml; zip-data in een xml-document geeft `invalid-package`).
   Tests: `packages/conformance/src/package-platform.test.ts` (native, fs-access, download). conformance-tsconfig
   kreeg lib DOM. Tauri op Linux: `cargo build --offline` slaagt, desktop-tests 8 groen.

11. CI-controle (zie eindrapport): licentiepoort JS `scripts/check-licenses.mjs` (`pnpm licenses:check`, in ci.yml web-job),
   Rust `apps/desktop/src-tauri/deny.toml` + job `rust-licenses` (cargo-deny, niet lokaal gedraaid), package-zip-test schrijft
   manifest en items naar `$QTI_ROUNDTRIP_OUT` zodat de Xerces-job ze ook valideert. Volledige `tauri build` op Linux slaagt
   (AppImage, deb, rpm). Open: Rust-notices (cargo-about) ontbreken in de bundel; `format:check` faalt op WIP-bestanden van anderen.

12. (ontwerper-d) `cp.retargetReference(doc, documentPath, oldPath, newPath)` en `cp.removeReferences(doc, documentPath, targetPath)`
   (`cp/package.ts`, per document, ter plekke; verwijderen houdt het item XSD-geldig). `cp.variant-dropped` geeft ook
   `variants`, `variantOf` en `fields` (DRD-waarden) mee; `packageMessagesEn` bijgewerkt.

13. Rust-notices: `apps/desktop/src-tauri/about.toml`, `about.hbs`, `THIRD-PARTY-NOTICES-RUST.txt` (cargo-about 0.9.3, lokaal
   geinstalleerd; `pnpm notices:rust`), als resources en als los bestand in deb (`/usr/share/doc/qti-3-editor`, ook `copyright`),
   rpm (`/usr/share/licenses/qti-3-editor`) en AppImage; CI-stap in job `rust-licenses` (diff). Volledige `tauri build` slaagt.
   Cargo.toml heeft de licentie-uitleg als commentaar.
14. Talenlijst (ADR 0051 §3): `cp/languages.ts`: `languagesUsed`, `packageLanguagesUsed`, `resourceLanguagesUsed`, `languageGap`,
   `languageList`. TODO model-validatie: PKG-06 (`validation/rules/package.ts`, `languagesIn` + vergelijking) en de fix laten
   deze functies gebruiken.
15. Vreemd element in `file/metadata` (ADR 0051 C4): writePackage laat het nu staan en meldt error `cp.file-metadata-foreign`
   (export blokkeren); `foreignFileMetadata: 'drop'` laat het weg met waarschuwing; `findForeignFileMetadata` /
   `removeForeignFileMetadata` voor de Remove-actie.

## Bewust niet
- De standaardwaarden van `primary-configuration`/`secondary-configuration` (modules/module_resolution.js) worden
  niet gevolgd; alleen wat is geschreven telt.
- Geen i18n-teksten voor de nieuwe `cp.*`-codes (UI-laag).
- Geen verplaatsen van een hele map; `renameFile` werkt per bestand.

## Stand van de checks (2026-12-04)
- Lint op `src/cp`, `src/xml`, `test/package-api.test.ts`: schoon. Typecheck qti-model: schoon behalve
  `src/validation/rules/authoring.ts` en `test/validation/single-cause.test.ts` (model-validatie, WIP).
- qti-model: 1449 groen, 2 rood in `test/validation/catalog.test.ts` (PKG-06 nog niet in catalogus/cases; model-validatie).
- conformance: 2793 groen, 1 skipped. `validate.mjs` en `validate-xerces.mjs`: manifest met LOM/CSM/pretty en
  hernoemd bestand geldig (cp-3.0.1).

## Volgende stap
Niets open binnen de opdracht. UI-laag (ontwerper-c/frontend) kan `renameFile`, `removeFile`, `setLom`,
`readLomRecords`, `setCurriculumStandards` gebruiken; i18n-teksten voor de nieuwe `cp.*`-codes ontbreken nog.


## Bijgewerkt: pakketbouw-steun (ADR 0050/0051)
- Klaar: `src/cp/filenames.ts` (`checkFileName`, `renameFileChecked`: extensie vast, verboden tekens/hoofdletterbotsing geweigerd, spatie = waarschuwing + koppelteken-voorstel, %20 in alle verwijzingen) en `src/cp/bulk.ts` (`setLomForRows`, `setManualMetadataForRows`, `lomValueGroups`), tests in `test/package-bulk.test.ts`. `baseOf` in `package.ts` nu geexporteerd. Model-dev doet Make shared text, make a copy, Point to, Mark as a draft.
- Volgende stap: afstemmen met model-dev als die `package.ts`/`metadata.ts` raakt.

## Stand: punt 12 en atomische app-data (worktree, patch)
- Worktree `<scratchpad>/wt-p12` (op 652a4ea), patch `<scratchpad>/patches/model-pakket-p12.patch`. Nieuw: `cp/package-props.ts` (`setPackageProperties`, `setResourceType`, `moveFileToResource`, `removeOrganizations`), tests `test/package-props.test.ts` (9, XSD); exports en `cp.*`-teksten in `cp/index.ts`/`messages.en.ts` (raakt bestanden die blok 2 ook aanpast: mogelijk een kleine merge).
- Platform/Rust: recent-lijst, `package.zip`, `intermediates.json` en `meta.json` van herstelkopieën via `writeFileAtomic(path, data, 'appData')`; Rust `base`-header met pad-controle (`app_data_relative`); ADR 0004 aanvulling bijgewerkt. `xml:base` bewust niet.
