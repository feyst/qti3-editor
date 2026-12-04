#!/usr/bin/env node
// Renders docs/validatieregels.md from spec/rules/catalog.json and checks that every
// specRef in the catalog points to an anchor that exists in the fetched spec documents
// (and that the section number, if given, matches).
//
// Usage: node render-rules.mjs [--check]   (--check: fail if the markdown is out of date)

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SpecRefs } from './spec-refs.mjs';

const SPEC = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(SPEC, '..', 'docs', 'validatieregels.md');
const cat = JSON.parse(readFileSync(join(SPEC, 'rules', 'catalog.json'), 'utf8'));
const refs = new SpecRefs(join(SPEC, 'docs'));

// --- specRef check ----------------------------------------------------------------------
const DOCS = { info: refs.info, 'bind-3.0.1': refs.bind, md: refs.md, impl: refs.impl, vocab: refs.vocab };
const problems = [];
const checkRef = (r, where) => {
  const m = r.match(/^([\w.-]+?)(?:§([\d.]+))?(?:#(.+))?$/);
  const d = m && DOCS[m[1]];
  if (!d) return problems.push(`${where}: unknown doc in ${r}`);
  if (m[3] && !d.names.has(m[3])) return problems.push(`${where}: anchor not found: ${r}`);
  if (m[2] && m[3]) {
    // Section of the anchor itself, or of the class it belongs to (Characteristic anchors).
    const cls = m[3].replace(/^(Root|Data|Derived|Abstract)(Characteristic|Attribute)_([^._]+).*$/, '$1_$3');
    const sec = d.section.get(m[3]) ?? d.section.get(cls);
    if (sec && sec !== m[2]) problems.push(`${where}: section §${m[2]} but anchor is in §${sec}: ${r}`);
  }
};
for (const r of cat.rules) {
  if (!['spec', 'authoring'].includes(r.category)) problems.push(`${r.id}: category must be spec or authoring`);
  if (r.category === 'authoring' && !/^(AUTH-\d\d|ALT-01)$/.test(r.id)) problems.push(`${r.id}: authoring rules use the AUTH- prefix`);
  if (!(r.severity in cat.severities)) problems.push(`${r.id}: unknown severity ${r.severity}`);
  for (const s of r.specRef) if (!(s === 'policy' && r.category === 'authoring')) checkRef(s, r.id);
  for (const b of r.bindings ?? []) checkRef(b.specRef, `${r.id}/${b.interaction}`);
}
// Preview signals (layer 3): reported by the engine during Try it/preview, not by validate().
const signals = cat.signals ?? [];
const ids = new Set(cat.rules.map((r) => r.id));
for (const r of signals) {
  if (r.category !== 'preview') problems.push(`${r.id}: signals have category preview`);
  if (!/^PREV-\d\d$/.test(r.id)) problems.push(`${r.id}: preview signals use the PREV- prefix`);
  if (ids.has(r.id)) problems.push(`${r.id}: id is used twice`);
  ids.add(r.id);
  if (!(r.severity in cat.severities)) problems.push(`${r.id}: unknown severity ${r.severity}`);
  for (const s of r.specRef) checkRef(s, r.id);
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

// --- markdown ---------------------------------------------------------------------------
const esc = (s) => String(s).replace(/\|/g, '\\|');
const row = (r) => `| [${r.id}](#${r.id.toLowerCase()}) | ${esc(r.title)} | ${esc(r.context.length > 80 ? r.context.slice(0, 77) + '…' : r.context)} | ${r.category} | ${r.severity} | ${r.correction ? r.correction.kind : '–'} |`;
const lines = [
  '# Validatieregels bovenop de XSD',
  '',
  '> Gegenereerd uit `spec/rules/catalog.json` met `node spec/tools/render-rules.mjs`. Niet met',
  '> de hand bewerken; pas de catalogus aan. Besluit: [ADR 0007](besluiten/0007-schematron-regels.md).',
  '',
  'XSD-validatie (`spec/tools/validate.mjs`) controleert structuur en datatypen. De regels',
  'hieronder komen daar bovenop. Ze zijn afgeleid van de Schematron-regels die in de ASI',
  '3.0.1-XSD zijn ingebed (die geen XSD-validator uitvoert), gecorrigeerd waar ze iets anders',
  'testen dan bedoeld, en aangevuld met eisen uit de klassebeschrijvingen van het Information',
  'Model die de XSD niet afdwingt, plus XSD-eisen die libxml2 niet controleert (IDREF). De bron',
  'staat per regel. De eisen staan in eigen woorden; de normatieve tekst staat achter de `specRef`.',
  '',
  'Ernst: ' + Object.entries(cat.severities).map(([k, v]) => `**${k}**: ${v}`).join(' '),
  '',
  'Categorie: ' + Object.entries(cat.categories).map(([k, v]) => `**${k}**: ${v}`).join(' '),
  '',
  '## Overzicht',
  '',
  '| Id | Regel | Context | Categorie | Ernst | Correctie |',
  '|---|---|---|---|---|---|',
  ...cat.rules.map(row),
  '',
];
if (signals.length) {
  lines.push(
    '### Preview-signalen',
    '',
    'Geen regels van `validate()`: de engine meldt ze tijdens Try it en de preview (laag 3), in',
    'dezelfde problemenlijst en met dezelfde ernst. FB-01 is zowel regel als signaal.',
    '',
    '| Id | Signaal | Context | Categorie | Ernst | Correctie |',
    '|---|---|---|---|---|---|',
    ...signals.map(row),
    '',
  );
}
for (const r of [...cat.rules, ...signals]) {
  lines.push(`## ${r.id}`, '', `**${r.title}.** ${r.requirement}`, '');
  lines.push(`- Context: ${r.context}`);
  lines.push(`- Controle: \`${r.check}\``);
  lines.push(`- Categorie: ${r.category}`);
  lines.push(`- Ernst: ${r.severity}`);
  lines.push(`- specRef: ${r.specRef.map((s) => `\`${s}\``).join(', ')}`);
  lines.push(`- Bron: ${r.source.join(', ')}`);
  if (r.correction) lines.push(`- **Correctie (${r.correction.kind}):** ${r.correction.note}`);
  lines.push('');
  if (r.bindings) {
    lines.push('| Interactie | base-type | cardinality | Extra | specRef |', '|---|---|---|---|---|');
    for (const b of r.bindings) lines.push(`| \`${b.interaction}\` | ${b.baseType.join(', ')} | ${b.cardinality.join(', ')} | ${esc(b.extra ?? '')} | \`${b.specRef}\` |`);
    lines.push('');
  }
}
lines.push('## Weggelaten bronregels', '');
for (const r of cat.removed) lines.push(`- ${r.source}: ${r.reason}`);
lines.push('');
const md = lines.join('\n');

if (process.argv.includes('--check')) {
  if (!existsSync(OUT) || readFileSync(OUT, 'utf8') !== md) {
    console.error('docs/validatieregels.md is out of date: run node spec/tools/render-rules.mjs');
    process.exit(1);
  }
} else writeFileSync(OUT, md);
console.log(`${cat.rules.length} rules, ${signals.length} preview signals, all specRefs resolve`);
