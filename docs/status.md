# Stand van het team — 2026-11-26, 10:37

Alle teammates stopten tegelijk op de gebruikslimiet (reset 14:10). Niets is gecommit.
Bij hervatten: elk teamlid met SendMessage op naam hervatten met de "Volgende stap" hieronder.

## Ontwerpstappen

| Stap | Stand |
|---|---|
| 0 Visuele richtlijn | Besloten (ADR 0005); definitief in `docs/ontwerpen/00-visuele-richtlijn/definitief/` |
| 1 Applicatieschil | Besloten (ADR 0012/0013); definitief + `schil.md`; a11y-herstel B1–B5 verwerkt door ontwerper-b |
| 2 Item-documentvlak | Besloten (ADR 0019): variant A + overnames. Volgende: ontwerper-a werkt af in `definitief/` (+ bouwspec `vlak.md`); schermlezer-spike |
| 3 Interactie-editors | Opgesplitst in 3a (patroon + keuze/tekst), 3b (grafisch), 3c (overig). UX-brief 3a klaar: `docs/ontwerpen/03-interactie-editors/brief.md`. Volgende: drie ontwerpers op 3a |
| 4–11 | Spec-briefs klaar (`docs/ontwerpen/0N-*/spec-brief.md`), ADR 0014/0015; UX-briefs nog niet geschreven |

Anonimisering stap 2 (alleen voor de lead): ontwerp-1 = A, ontwerp-2 = B, ontwerp-3 = C.

## Per teamlid: volgende stap

| Teamlid | Laatst bekend | Volgende stap |
|---|---|---|
| jury | Stap 2 klaar | Wacht op stap 3 |
| ontwerper-a | Stap 2 gewonnen | Afwerken volgens ADR 0019 in `docs/ontwerpen/02-item-documentvlak/definitief/` (index.html, kaart.md, vlak.md als bouwspec); daarna variant A van stap 3a |
| ontwerper-c | Stap 2 opgeleverd | Stap 3a variant C |
| ontwerper-b | Schil-a11y-herstel klaar; vroeg toegankelijkheid om herbeoordeling | Stap 3a variant B |
| toegankelijkheid | Schil-review + stap-2-check klaar | Herbeoordeling schil na herstel door ontwerper-b; afwijking `label.chk` (target-size) beoordelen |
| frontend-schil | Bezig met de schil in `packages/ui` + `apps/web`; schreef e2e-suite | Stubs `apps/web/src/platform/{web,tauri}` vervangen door `packages/platform` (`openFiles`), lint (43 fouten in shell) en typecheck groen, a11y-wijzigingen schil.md verwerken, rapporteren |
| frontend-platform | Klaar (96 + 8 tests), `granted_paths` i.p.v. persisted-scope (ADR 0004-aanvulling) | Rust-glue compileren zodra systeemlibs er zijn; daarna bedrading met frontend-schil ondersteunen |
| model-dev | RP-engine draait: 1053/1054 gevallen; 1 geval botste met spec → arbitrage: engine had gelijk (ADR 0018, Arbitrages) | Lintfouten `src/rp/operators.ts`, adapter opleveren, rapporteren |
| model-validatie | Bezig met `src/validation/` | Afmaken + rapporteren |
| conformance-tester | 229 tests groen; ADR 0018 verwerkt (78 gevallen) | Geval `outcome-without-default` aanpassen (→ 0); INF-integer/float-kwestie aan spec-analist; 64/65 als RP-02-validatietests; engine koppelen in `src/rp/rp.test.ts`; toets-/template-RP-gevallen + seed |
| spec-analist | Xerces-validator klaar; steekproef RP-cases 0,9% fout; arbitrage gedaan | Scheidsrechter blijven; INF-vraag beslissen |
| architect | ESLint-grens ADR 0017 expliciet; `tsconfig.node.json` DOM | CI-job `conformance-xerces` toevoegen |

## Openstaand bij de opdrachtgever
- ~~Linux-systeemlibs voor Tauri~~ — geïnstalleerd; `cargo check` en `cargo test` (7 tests) groen om 10:4x.
- Pushen naar een (privé) GitHub-repo — voor CI-builds op Windows/macOS.
- Eerste commit.
- Vraag 15 (licentie matrix) en 16 (melden bij 1EdTech) in `docs/specs/07-open-vragen.md`.
