# Brief ontwerpstap 0b — visuele herziening

## Aanleiding
De opdrachtgever vindt de huidige stijl (ADR 0005: warmgrijs, petrol, Source Serif) **te retro** en
vraagt om een **modernere uitstraling volgens hedendaagse designstandaarden, met een andere kleur
dan het bruin/warmgrijs**. Dit is een besluit van de opdrachtgever (ADR 0028) en gaat boven ADR 0005
voor kleur, typografie van de schil, vormen en diepte.

## Wat blijft (niet onderhandelbaar)
- Geen AI-/SaaS-uiterlijk (docs/specs/01): geen paarse/blauwe gradiënten, glow, glassmorphism,
  sparkles, emoji-iconen, blob-illustraties. Modern ≠ generiek.
- Functionele kleur: één accent voor selectie/focus/primaire actie; status­kleuren altijd met vorm +
  woord; contrast WCAG 2.2 AA (tekst ≥ 4,5, niet-tekst ≥ 3), forced colors en reduced motion blijven
  werken; focus visueel anders dan selectie.
- Dichtheid: het blijft een vakgereedschap met honderden instellingen; geen overmatige witruimte.
- Structuur en gedrag van schil (ADR 0012), vlak (ADR 0019) en interacties (ADR 0023/0027) blijven.
- Het **vel** (wat de kandidaat ziet) volgt de preview-renderer (ADR 0002 §8); de editor-schil
  eromheen is wat er verandert. Het itemfont mag heroverwogen worden als je het onderbouwt.

## Wat je ontwerpt
Een volledige nieuwe tokenset voor `packages/ui` (licht, donker, forced colors): kleur, typografie
(schil), radius, schaduw/elevatie, spacing, iconstijl, en de componentstijl van menubalk, werkbalk,
tabs, panelen, formuliervelden, knoppen, dialogen, problemenlijst, statusbalk en het objectkader op
het vel.

## Hoe
- Werk op de **echte app**: `pnpm --filter @qti3-editor/web dev` (of de e2e-build). Maak je variant
  als vervangende `tokens.json` + eventuele CSS-overrides in je eigen map, en laad die in de app via
  een lokale kopie (niet in `packages/ui` committen; de lead/frontend neemt de winnaar over).
- Lever schermafbeeldingen van de echte app in licht en donker: Start, een item met meerkeuzevraag
  geselecteerd + Properties, een open menu, de problemenlijst met fouten, een dialoog, smal scherm.

## Opleveren (in `variant-<x>/`)
- `tokens.json` + `overrides.css` (bruikbaar door `packages/ui/scripts/build-tokens.mjs`)
- `screenshots/` (bovenstaande schermen, licht + donker)
- `index.html`: een korte stijlpagina (kleuren met contrastwaarden, typografie, componenten)
- `rationale.md`: de richting in één zin, welke moderne standaarden je volgt (bijv. Fluent 2,
  Material 3, Apple HIG, Radix/Primer-achtige neutrals) en hoe je generiek/AI-uiterlijk vermijdt,
  plus de contrasttabel.
