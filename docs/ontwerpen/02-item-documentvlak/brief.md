# Brief ontwerpstap 2 — item-documentvlak

## Uitgangspunten
- Stijl: ADR 0005 + `../00-visuele-richtlijn/definitief/` (tokens.css, richtlijn.md).
- Schil: ADR 0012 + `../01-applicatieschil/variant-b/` (de gekozen schil; de afgewerkte versie
  verschijnt in `../01-applicatieschil/definitief/` — gebruik die zodra hij er is). Ontwerp
  binnen die schil: menubalk, werkbalk met contextgroep, eigenschappenpaneel dat de selectie
  volgt, weergaven Page/Structure/XML/Preview, Alt+Q.
- Opslaan: ADR 0013 (onvoltooid is niet ongeldig).
- Spec-kant: **`spec-brief.md` in deze map is leidend voor volledigheid** (groepen A–L), plus
  ADR 0011.

## Wat dit vlak moet regelen
1. **Schrijven en opmaken** zoals in Word: alinea's, koppen, lijsten, nadruk, links, citaten,
   code, tabellen (met caption, thead/tbody/tfoot, colgroup), afbeeldingen, audio/video met
   tracks, MathML (invoer én weergave), figuren. Alleen wat de QTI 3-HTML-subset toestaat — en
   alles wat die toestaat.
2. **Interacties invoegen en verplaatsen** als objecten in de tekst (blok en inline: text-entry,
   inline-choice, hottext, gaps), met het objectkader uit de richtlijn.
3. **Niet-kandidaat-inhoud zichtbaar maken** zonder de pagina te vervuilen: feedback-block/-inline,
   template-block/-inline, printed-variable, rubric-block (views), en wat alleen bij bepaalde
   outcomes of templates zichtbaar is. Hoe ziet een auteur wat een kandidaat wanneer ziet?
4. **Attributen op inhoud**: class (shared vocabulary: welke tokens bieden we aan, hoe kies je
   ze), id, xml:lang, dir, ARIA, SSML/data-ssml, data-*, label — vindbaar maar niet in de weg.
5. **Plakken** uit Word, Google Docs en het web: wat blijft, wat wordt omgezet, wat vervalt, en
   hoe hoort de gebruiker dat.
6. **Stylesheets** per item en hoe die in het vlak doorwerken.
7. **Structure-weergave** voor dit vlak: hoe toont hij de inhoudsboom?

## Opleveren (in `variant-<x>/`)
- `index.html`: klikbaar prototype binnen de schil, met het gewone pad: tekst + afbeelding +
  formule + tabel → meerkeuze en inline tekstinvoer invoegen → feedback-blok toevoegen dat
  alleen bij fout antwoord verschijnt → plakken uit Word → klasse en taal op een alinea zetten.
- `kaart.md`: per groep A–L uit `spec-brief.md` waar elk element/attribuut in de UI zit.
- `rationale.md`: voor wie, waarom, wat het opoffert.
