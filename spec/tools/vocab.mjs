// Extracts the shared vocabulary (qti-* CSS classes and data-* attributes) from the
// "QTI 3 Standardized Shared Vocabulary and CSS Classes" document (spec/docs/vocab.html).
// These are normative for rendering but are not expressed in the XSD (class is just a
// string list there), so they get their own rows in the coverage matrix.
//
// Each token is attributed to the first section that names it in its heading, otherwise the
// most specific (deepest, then first in document order) section that uses it. Tokens that are XSD element names or XSD
// attributes are skipped: those are already covered by XSD rows.

import { readFileSync } from 'node:fs';

const decode = (s) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

// Tokens that occur in the prose but are not vocabulary items (typos, examples, fragments).
const NOISE = new Set([
  'data-attributes',
  'data-type',
  'data-qti-aria',
  'data-qti-aria-',
  'qti-choice-interactionclass',
  'qti-text-entry-interactionclass',
  'qti-text-entry-interactions',
  'qti-input-width',
  'qti-expected-length',
  'qti-input-widths-1', // typo in 1.2.4.3 for the qti-input-width-* series
  'qti-layout-col', // only as substring in a CSS attribute selector [class*="qti-layout-col"]
]);

// Tokens whose status is doubtful after reading the document by hand (2026-11-26). The
// reasons are in Dutch because they are read by the design team; see docs/spec-inventaris.md.
const DOUBTS = {
  'qti-gap-placement': 'Staat alleen in het overzicht van §1.2, wordt nergens gedefinieerd of uitgelegd.',
  'data-qti-media-player-pause-count': 'Kop §1.2.11.4 noemt de naam zonder "data-", de tekst met; wij nemen de data-vorm.',
  'data-qti-media-player-pause-delay': 'Kop §1.2.11.2 noemt de naam zonder "data-", de tekst met; wij nemen de data-vorm.',
  'data-qti-media-player-pause-duration': 'Kop §1.2.11.3 noemt de naam zonder "data-", de tekst met; wij nemen de data-vorm.',
  'data-qti-aria-details': 'Voorbeeld van het patroon data-qti-aria-* (§1.1.1.4/1.1.1.5), geen apart token.',
  'qti-writing-mode-vertical-tb': '§1.1.5.1 zegt dat deze klasse horizontaal zet; §2.13 noemt daarvoor qti-writing-mode-horizontal-tb. Vermoedelijk dezelfde bedoeling onder twee namen.',
  'qti-writing-mode-horizontal-tb': 'Alleen in §2.13; §1.1.5.1 gebruikt voor hetzelfde qti-writing-mode-vertical-tb.',
  'qti-writing-orientation-vertical-lr': 'Alleen in voorbeelden van §1.2 (choice, text entry, extended text); niet in de CSS-lijst van §2.',
  'qti-writing-orientation-vertical-rl': 'Alleen in voorbeelden van §1.2 (choice, text entry, extended text, inline choice); niet in de CSS-lijst van §2.',
  'qti-layout-col-*': 'Patroonnotatie met koppelteken; de echte klassen hebben er geen (qti-layout-col6, §2.11).',
  'qti-layout-offset-*': 'Patroonnotatie met koppelteken; de echte klassen hebben er geen (qti-layout-offset3, §2.11).',
  'qti-list-style-type-ethiopic-halehame': 'Alleen in §2.10, niet in de lijst van §1.1.7.',
  'qti-list-style-type-ethiopic-halehame-am': 'Alleen in §2.10, niet in de lijst van §1.1.7.',
  'qti-list-style-type-ethiopic-halehame-ti-er': 'Alleen in §2.10, niet in de lijst van §1.1.7.',
  'qti-list-style-type-ethiopic-halehame-ti-et': 'Alleen in §2.10, niet in de lijst van §1.1.7.',
  'qti-list-style-type-hangul': 'Alleen in §2.10, niet in de lijst van §1.1.7.',
  'qti-list-style-type-hangul-consonant': 'Alleen in §2.10, niet in de lijst van §1.1.7.',
  'qti-list-style-type-urdu': 'Alleen in §2.10, niet in de lijst van §1.1.7.',
  'qti-list-style-type-kannada': 'Alleen in §1.1.7, niet in de CSS-lijst van §2.10.',
  'qti-list-style-type-katakana': 'Alleen in §1.1.7, niet in de CSS-lijst van §2.10.',
  'qti-list-style-type-katakana-iroha': 'Alleen in §1.1.7, niet in de CSS-lijst van §2.10.',
};

export function extractVocabulary(path, { xsdElementNames, xsdAttributeNames }) {
  const html = readFileSync(path, 'utf8');
  const parts = html.split(/(<h[2-5][^>]*>[\s\S]*?<\/h[2-5]>)/);
  const sections = [];
  let cur = null;
  for (const p of parts) {
    const m = p.match(/^<h([2-5])[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>$/);
    if (m) {
      const title = decode(m[3]);
      if (/^(ol|ul)$/.test(title)) continue; // example headings inside list-style sections
      const num = title.match(/^([A-Z]?\d+(?:\.\d+)*)\.?\s/)?.[1] ?? null;
      cur = { anchor: m[2], title, num, heading: tokens(title), body: new Set() };
      sections.push(cur);
      continue;
    }
    if (cur) for (const t of tokens(decode(p))) cur.body.add(t);
  }
  const real = sections.filter((s) => s.num && /^[12]\./.test(s.num + '.'));
  const found = new Map();
  const consider = (t, s, how) => {
    if (NOISE.has(t) || xsdElementNames.has(t)) return;
    if (!found.has(t) || (how === 'heading' && found.get(t).how !== 'heading')) found.set(t, { token: t, section: s, how });
  };
  for (const s of real) for (const t of s.heading) consider(normalise(t), s, 'heading');
  // Overview sections (e.g. 1.2) list everything; prefer the most specific section.
  const byDepth = [...real].sort((a, b) => b.num.split('.').length - a.num.split('.').length);
  for (const s of byDepth) for (const t of s.body) consider(normalise(t), s, 'body');
  return [...found.values()]
    .filter((f) => !xsdAttributeNames.has(f.token))
    .map((f) => ({
      token: f.token,
      kind: f.token.startsWith('data-') ? 'data-attribute' : 'css-class',
      section: f.section.num,
      title: f.section.title,
      anchor: f.section.anchor,
      ...(f.token.endsWith('*') ? { pattern: true } : {}),
      ...(DOUBTS[f.token] ? { doubt: DOUBTS[f.token] } : {}),
    }))
    .sort((a, b) => a.token.localeCompare(b.token));
}

function tokens(text) {
  return new Set(text.match(/(?<![\w-])(?:qti|data)-[a-z0-9]+(?:-[a-z0-9]+)*(?:-\*)?/g) ?? []);
}

// The vocabulary headings 1.2.11.2-4 name "qti-media-player-pause-*" as data-attributes while
// the body text uses "data-qti-media-player-pause-*"; we use the data- form (see
// docs/spec-inventaris.md, twijfelpunten).
function normalise(t) {
  return /^qti-media-player-/.test(t) ? `data-${t}` : t;
}

export function vocabCategory(v) {
  if (/^1\.1\.1(\.|$)/.test(v.section)) return 'catalog-toegankelijkheid';
  if (/^1\.2(\.|$)/.test(v.section)) return 'interacties';
  return 'inhoud';
}
