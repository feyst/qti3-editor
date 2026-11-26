# Bron van 3c/variant-c

`../index.html` = `shell.html` (kop, CSS en schil; gemaakt uit `3b/definitief/bron/part1.html`) +
`app.js`. Bewerk die twee en draai `./build.sh`.

| Script | Wat |
|---|---|
| `test-paths.mjs` | de zes paden van `brief-3c.md` en Try it, alleen met het toetsenbord; regels (MINMAX-04/05, AUTH-12), XML per pad, lossless-vergelijking van de PCI |
| `test-extra.mjs` | demo-inhoud, zeldzame opties, muis op de slider, nieuwe PCI, `fallback-configuration` (ADR 0010), axe-core op 25 toestanden |

Beide: `node <script> [chromium|webkit]`; uitvoer (XML, schermafbeeldingen) in `out/`, dat niet
gecommit wordt. XML valideren vanuit de repo-root:
`node spec/tools/validate.mjs <bron>/out` en `node spec/tools/validate-xerces.mjs <bron>/out`.
