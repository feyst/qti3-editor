# 06 — Teststrategie: bewaken dat de spec gehaald wordt

De vraag die de tests beantwoorden is niet "werkt de code?" maar "is wat we maken geldig,
volledig en getrouw QTI 3.0?". Eigenaar: `conformance-tester`, met de `qti-spec-analist` als
scheidsrechter over de verwachte uitkomsten.

## Lagen

1. **Schema-validatie (altijd).** Elke XML die de editor in welke test dan ook produceert,
   wordt gevalideerd tegen de officiële XSD. Eén ongeldige output = rode build.
2. **Round-trip-corpus.** Alle officiële 1EdTech-voorbeelden plus een eigen corpus:
   parse → serialize → semantisch vergelijken (canonieke XML). Plus property-based tests:
   willekeurig gegenereerde geldige modellen moeten round-trippen.
3. **Dekkingstest.** Leest de dekkingsmatrix (zie 04) en faalt als een XSD-element of
   -attribuut geen UI-locatie of geen test heeft.
4. **Response-processing-tests.** Voor elke template en elke operator uit de expressietaal:
   tabeltests met invoer → verwachte outcomes, afgeleid uit de spec-tekst. De preview
   gebruikt dezelfde engine, zodat de gebruiker ziet wat de score zou zijn.
5. **UI-tot-XML-tests (Playwright).** Per UI-control: instellen in de editor → opslaan →
   controleren dat precies het verwachte element/attribuut in de XML staat. Dit is de
   brug tussen "staat in de UI" en "komt in de spec-output".
6. **Interop-check.** Geproduceerde items laden in minstens één onafhankelijke QTI 3-player
   en controleren dat ze renderen en scoren zoals bedoeld.
7. **Toegankelijkheid.** axe-core in de Playwright-runs plus handmatige
   toetsenbord-/schermlezerchecks per ontwerpstap.
8. **Gebruikelijke tests.** Unit (Vitest), component, en een rooktest van de Tauri-build op
   Windows, macOS en Linux in CI. Playwright-e2e draait in Chromium én WebKit, omdat
   macOS en Linux de app in een WebKit-webview draaien. In WebKit draaien alleen de tests
   met de tag `@webkit`: de plekken waar WebKit eerder afweek (focus na een dialoog, menu's,
   caret en selectie, scrollen, slepen, de Citolab-speler, downloads, SVG).
9. **Begroting.** De hele suite blijft onder 10 minuten. E2e: hooguit 250 tests in Chromium
   (≤ 600 s testtijd) en 25 in WebKit (≤ 180 s testtijd; CI draait ze naast de langste job); `pnpm e2e:budget` telt ze en faalt erboven, in CI
   en in de controle van de lead. Een nieuwe e2e zegt wat alleen een echte browser laat
   zien; de rest hoort in Vitest. Geen synchrone child processes in `apps/web/e2e`
   (eslint).

## Afspraken

- Elke test die spec-gedrag vastlegt, verwijst naar de spec-paragraaf (`specRef`) in zijn
  naam of metadata.
- Bij twijfel over de interpretatie schrijft de tester de vraag op en beslist de
  spec-analist; het besluit komt in `docs/besluiten/`.
- Een bug in spec-conformiteit krijgt eerst een falende test, dan pas een fix.
