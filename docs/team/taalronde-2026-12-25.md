# Taalronde de/fr/es — 25 december 2026

Uitgevoerd door spec-analist op main 8dc7e35a. De web-build (`vite build --mode e2e`) liep in
Chromium op 1366×800, met browsertaal de-DE, fr-FR en es-ES. Testen.md stap 1–20 is per taal
doorlopen: start, item, alle menu's, Vraag invoegen, meerkeuze met goed antwoord, Afbeelding,
Tabel met eigenschappen, Scoring met punten, Preview, Nieuw in dit pakket (kort antwoord),
toets met Items toevoegen en Check, Opslaan, import van hottext.xml met details, import van het
CAT-pakket, Zoeken en vervangen, Ongedaan maken, Check, export geblokkeerd, sluiten met
wijzigingen, Instellingen en herstel na een crash.

Per scherm zijn de zichtbare teksten vergeleken met dezelfde run in het Engels. Een script
markeerde knoppen en labels die afgekapt zijn of over elkaar vallen. De schermafdrukken staan in
`taalronde-2026-12-25/`.

Er is niets in de vertaalbestanden aangepast.

## Gemeenschappelijk (alle drie de talen)

| # | Ernst | Wat | Waar | Soort |
|---|---|---|---|---|
| G1 | H | De knoppen van de toetswerkbalk vallen over elkaar heen en zijn afgekapt: „Testteil hinzufüge“, „jouter une partie de t“, „Afficher les réglage“. Het gaat om alle 7 knoppen (deel toevoegen, sectie toevoegen, items toevoegen, uit bestand invoegen, instructies, springen na, instellingen tonen). In het Engels valt alles nog net binnen de balk. | Toetsweergave, werkbalk boven de boomweergave (`#qe-doc-panel [role=toolbar]`) | Layout (code). De balk moet afbreken of naar ⋯ schuiven. | 
| G2 | M | De drie importmeldingen blijven Engels: „A block of instructions was missing a setting that QTI 3.0.1 needs…“, „The text of a block of instructions is kept in a different place…“ en „The standard scoring is now named the way QTI 3.0.1 names it…“. | Importbalk > Details tonen | Code. De teksten staan hard in `packages/qti-import/src/plain.ts:109` en `:229` en gaan niet via i18n. |
| G3 | M | Een nieuwe sectie heet „Section A“ (tabel, broodkruimel, marge „In: Abschnitt “Section A”“). | Toets | Opgelost in mijn patch `spec-analist-nl-texts-on-8dc7e35a.patch` + es-delta (Abschnitt / Section / Sección). |
| G4 | L | De statusbalk toont de itemtaal als „English (UK)“, ook in een Duitse, Franse of Spaanse interface. | Statusbalk | Code (taalnaam via `Intl.DisplayNames` in de app-taal). Hangt samen met het besluit dat een nieuw document de app-taal krijgt. |
| G5 | L | De talenlijst in Instellingen geeft de uitleg altijd in het Engels („Deutsch — German“, „Français — French“), ook in een Duitse interface. Het Engels zelf heeft geen uitleg. | Instellingen > Sprache der App | Code of opzet; ter beoordeling. |

![Duits: toetswerkbalk](taalronde-2026-12-25/de-toets-knoppen.jpg)
![Frans: toetswerkbalk](taalronde-2026-12-25/fr-toets-knoppen.jpg)

## Duits (de)

H: geen, behalve G1. M: 1. L: 2.

| # | Ernst | Wat | Sleutel |
|---|---|---|---|
| D1 | M | De reden onder een uitgegrijsde „Den leeren Abschnitt löschen“ luidt: „Es ist hier der letzte Teil, und ein Testteil braucht einen.“ Die zin loopt niet en spreekt van „Teil“, terwijl het om een sectie gaat. Strekking in het Nederlands: „Dit is het enige onderdeel van dit toetsdeel, en een toetsdeel heeft er minstens één nodig.“ | `fix.TEST-08.reason.last-part` |
| D2 | L | Engelse aanhalingstekens in Duitse zinnen: „“Rhine” ist richtig.“ en „In: Abschnitt “Section A”“. Duits gebruikt „…“. | `editor.interaction.markCorrect.on`/`.off`, `page.problem.place` |
| D3 | L | „Sprache der App“: de uitleg in de talenlijst is Engels (zie G5). | — |

Gecontroleerd en in orde: meervouden („1 Problem“ / „3 Probleme“, „1 zu erledigen“, „2 Aufgaben“,
„(3-mal)“, „verwendet von 1 Aufgabe“), de importbalk („2 Stellen wurden geändert, 1 zu prüfen…“),
de dialogen voor opslaan en sluiten, de exportblokkade en het herstel. „Feedback…“, „Link…“,
„Filter“ en „Maximum“ zijn gewone Duitse woorden.

![Duits: talenlijst](taalronde-2026-12-25/de-instellingen-talen.jpg)

## Frans (fr)

H: geen, behalve G1. M: 1. L: 3.

| # | Ernst | Wat | Sleutel |
|---|---|---|---|
| F1 | M | Het meervoud is opgelost met „(s)“: „Choix multiple, 3 réponses, 0 correcte(s) · …“, ook bij 1 („1 correcte(s)“). De sleutel heeft geen `_one`/`_many`. | `editor.interaction.choice.summary` |
| F2 | L | In de lijst van de exportblokkade staat „À faire: Marquez la bonne réponse.“ zonder spatie voor de dubbele punt. Elders staat het wel goed („À faire : 2“). | Item in de exportdialoog (zelfde tekst als de to-do-regel) |
| F3 | L | „Comment les points sont attribués pour Question 1“ en „Points pour Question 1“ (aria-labels in Scoring) missen een lidwoord: „pour la question 1“. | Scoring, aria-labels van de puntenrij |
| F4 | L | „“Rhine” est correcte.“ gebruikt Engelse aanhalingstekens. Elders in het Frans staat « … ». | `editor.interaction.markCorrect.on`/`.off` |

Gecontroleerd en in orde: meervouden met 0 als enkelvoud („0 item“, „0 point“, „0 objectif
d'apprentissage“), „16 avertissements“, „(3 fois)“, „utilisé par 1 item“, de importbalk, de
dialogen en het herstel. De TEST-08-reden („C'est le dernier élément ici, et une partie de test
en a besoin d'au moins un.“) is acceptabel.

![Frans: meervoud correcte(s)](taalronde-2026-12-25/fr-meervoud-correctes.jpg)

## Spaans (es)

H: geen, behalve G1. M: 3. L: 2.

| # | Ernst | Wat | Sleutel |
|---|---|---|---|
| E1 | M | Fout meervoud: „“Rhine” es correcta. 1 correctas.“ en „Opción múltiple, 1 correctas · los alumnos eligen una“. De sleutels hebben geen `_one`. | `editor.interaction.markCorrect.on`/`.off`, `editor.interaction.choice.summary` |
| E2 | M | De zin in de importbalk begint met een kleine letter na een punt: „Convertido desde QTI 2.2. se han cambiado 2 cosas, 1 que comprobar en Mostrar detalles.“ De vertaling begint met het werkwoord. Mogelijke oplossing: „Se han cambiado …“, of „2 cosas se han cambiado“ zoals de/fr. | `importReport.bar.changed` (+ `_one`, `_many`) |
| E3 | M | De TEST-08-reden „Es la última parte aquí, y una parte de la prueba necesita una.“ loopt niet en spreekt van „parte“ terwijl het om een sectie gaat (zie D1). | `fix.TEST-08.reason.last-part` |
| E4 | L | In de Preview-instellingen is de labelkolom van de vinkjes zo smal dat „Mostrar retroalimentación tras el último intento“ over vier regels loopt en „retroalimentación“ net buiten de kolom valt. | Preview > Ajustes de la vista previa |
| E5 | L | „Cómo se dan los puntos de Pregunta 1“ (aria-label): beter „de la pregunta 1“. | Scoring, aria-labels |

Gecontroleerd en in orde: „0 ítems“ / „2 ítems“, „1 pendiente“ / „2 pendientes“, „(3 veces)“,
„usado por 1 ítem“, „16 advertencias“, „Comprobación terminada: 1 consejo.“, de dialogen
(„¿Guardar los cambios?“ met «Rivers x») en het herstel.

![Spaans: importbalk](taalronde-2026-12-25/es-importbalk.jpg)
![Spaans: meervoud correctas](taalronde-2026-12-25/es-meervoud-correctas.jpg)

## Niet gedaan

- Geen Tauri-build, alleen web in Chromium.
- Stappen die alleen layout of gedrag testen en geen nieuwe tekst tonen, zijn per taal niet
  apart bekeken.
- De Engelse vraagteksten in de voorbeeldbestanden (hottext, CAT) zijn inhoud, geen UI. Die zijn
  buiten beschouwing gelaten.
