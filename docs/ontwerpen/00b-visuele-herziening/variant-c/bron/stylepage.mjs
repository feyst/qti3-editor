// Writes ../index.html (the style page) and out/contrast.md (the table for rationale.md) from ../tokens.json.
//   node stylepage.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const T = JSON.parse(readFileSync(new URL('../tokens.json', import.meta.url), 'utf8'));
const pairs = JSON.parse(readFileSync(new URL('./contrast-pairs.json', import.meta.url), 'utf8'));
const all = { ...T.color, ...T.page };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(hex(a)), lum(hex(b))].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const rows = pairs.map(([fg, bg, min, what]) => ({ fg, bg, min, what, l: ratio(all[fg].light, all[bg].light), d: ratio(all[fg].dark, all[bg].dark) }));
const bad = rows.filter(r => r.l < r.min || r.d < r.min);
if (bad.length) { console.error('below the minimum:', bad.map(r => r.fg + ' on ' + r.bg).join(', ')); process.exit(1); }
mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
writeFileSync(new URL('./out/contrast.md', import.meta.url), '| Voorgrond | Achtergrond | Waar | Eis | Licht | Donker |\n|---|---|---|---|---|---|\n' + rows.map(r => `| \`${r.fg}\` | \`${r.bg}\` | ${r.what} | ${r.min} | ${r.l.toFixed(2)} | ${r.d.toFixed(2)} |`).join('\n') + '\n');

const sw = (group) => Object.entries(group).map(([k, v]) => `<div class="sw"><span class="chip" style="background:var(--qe-${k})"></span><b>${k}</b><code>${v.light} · ${v.dark}</code><small>${esc(v.description)}</small></div>`).join('');
const icon = d => `<svg class="qe-icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${d}</svg>`;
const I = { save: '<path d="M2.75 2.75h8.5l2 2v8.5H2.75z"/><path d="M5.25 2.75v3.5h5v-3.5M5.25 13.25v-4h5.5v4"/>', check: '<path d="M2.75 8.25l3.5 3.5 7-7.5"/>', warn: '<path d="M8 1.75l6.5 12h-13z"/><path d="M8 6.25v3.5M8 11.5v.5"/>', err: '<path d="M5.5 1.75h5l3.75 3.75v5l-3.75 3.75h-5l-3.75-3.75v-5z" fill="currentColor"/>', search: '<circle cx="7" cy="7" r="4.25"/><path d="M10.25 10.25l3.5 3.5"/>', chev: '<path d="M3.75 6.25l4.25 4.25 4.25-4.25"/>', plus: '<path d="M8 3v10M3 8h10"/>' };

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ink band — style page</title>
<link rel="stylesheet" href="../../../../packages/ui/src/styles/shell.css">
<link rel="stylesheet" href="../../../../apps/web/src/app.css">
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="overrides.css">
<style>
/* page furniture only; the components below use the real class names of packages/ui */
html { height: auto; } body { height: auto; background: var(--qe-canvas); padding: 0 0 48px; }
.wrap { max-width: 1120px; margin: 0 auto; padding: 0 16px; }
header.top { background: var(--qe-band); color: var(--qe-on-band); padding: 14px 0; margin-bottom: 20px; }
header.top h1 { font-size: 1.3846rem; font-weight: 650; letter-spacing: -.01em; }
header.top p { color: var(--qe-on-band-muted); max-width: 80ch; margin-top: 4px; }
header.top .qe-segment { margin-top: 10px; color: var(--qe-text); }
section.card { background: var(--qe-panel); border: 1px solid var(--qe-rule-strong); border-radius: var(--qe-radius-l); padding: 16px; margin-bottom: 16px; }
section.card > h2 { font-size: var(--qe-fs-l); font-weight: 650; margin-bottom: 10px; }
section.card > h3 { font-size: var(--qe-fs-m); color: var(--qe-text-muted); font-weight: 600; margin: 14px 0 6px; }
.sws { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 6px 14px; }
.sw { display: grid; grid-template-columns: 34px 1fr; gap: 0 8px; align-items: center; }
.sw .chip { grid-row: span 3; width: 34px; height: 34px; border-radius: var(--qe-radius); border: 1px solid var(--qe-ctrl-border); }
.sw code { color: var(--qe-text-muted); } .sw small { color: var(--qe-text-muted); font-size: var(--qe-fs-s); }
table.ct { border-collapse: collapse; width: 100%; font-size: var(--qe-fs-m); }
table.ct th, table.ct td { text-align: left; padding: 3px 10px 3px 0; border-bottom: 1px solid var(--qe-rule); font-variant-numeric: tabular-nums; }
table.ct th { color: var(--qe-text-muted); font-weight: 600; }
.demo { display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: flex-start; }
.demo .qe-menu, .demo .qe-dialog { position: static; }
.frame { border: 1px solid var(--qe-rule-strong); border-radius: var(--qe-radius-l); overflow: hidden; }
.type-row { display: grid; grid-template-columns: 150px 1fr; gap: 4px 12px; align-items: baseline; }
.type-row code { color: var(--qe-text-muted); }
.pagebit { background: var(--qe-page-bg); color: var(--qe-page-text); box-shadow: var(--qe-page-shadow); padding: 28px 36px; font: var(--qe-fs-page)/var(--qe-lh-page) var(--qe-font-page); font-size: 16px; max-width: 620px; }
</style>
</head>
<body>
<header class="top"><div class="wrap">
  <h1>Ink band · step 0b, variant C</h1>
  <p>One dark band of ink carries the menu and the search field. Everything under it is cool daylight: tinted neutrals in one hue, a single cobalt for selection, focus and the default action. Controls have 5 px corners, floating layers 8 px and a soft shadow; nothing else has depth.</p>
  <div class="qe-segment" role="group" aria-label="Theme"><button type="button" aria-pressed="true" data-t="">System</button><button type="button" aria-pressed="false" data-t="light">Light</button><button type="button" aria-pressed="false" data-t="dark">Dark</button></div>
</div></header>
<div class="wrap">

<section class="card"><h2>Colour</h2>
  <h3>Tool</h3><div class="sws">${sw(T.color)}</div>
  <h3>Page (stays light in the dark theme)</h3><div class="sws">${sw(T.page)}</div>
</section>

<section class="card"><h2>Contrast (WCAG 2.2: text ≥ 4.5, non-text ≥ 3)</h2>
  <table class="ct"><thead><tr><th scope="col">Foreground</th><th scope="col">Background</th><th scope="col">Where</th><th scope="col">Needs</th><th scope="col">Light</th><th scope="col">Dark</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td><code>${r.fg}</code></td><td><code>${r.bg}</code></td><td>${esc(r.what)}</td><td>${r.min}</td><td>${r.l.toFixed(2)}</td><td>${r.d.toFixed(2)}</td></tr>`).join('\n  ')}
  </tbody></table>
</section>

<section class="card"><h2>Type, corners, depth</h2>
  <div class="type-row"><code>fs-l 14 / 650</code><span style="font-size:var(--qe-fs-l);font-weight:650">Panel title · Properties</span>
  <code>fs-ui 13</code><span>Default tool text · Students pick one answer</span>
  <code>fs-m 12 / 600</code><span style="font-size:var(--qe-fs-m);font-weight:600">Section title · How students answer</span>
  <code>fs-s 11.5</code><span style="font-size:var(--qe-fs-s);color:var(--qe-text-muted)">Hint and status · Unsaved changes · kept for recovery</span>
  <code>fs-xs 11 mono</code><span><code>max-choices · qti-choice-interaction</code></span>
  <code>page 16 / 1.5</code><span style="font:16px/1.5 var(--qe-font-page)">Item text in the system sans, as most players show it.</span></div>
  <h3>Corners and depth</h3>
  <div class="demo">
    <span class="qe-btn" style="display:inline-flex;align-items:center">radius 5 · controls</span>
    <span class="qe-menuitem-tag">radius-s 3 · tags</span>
    <span style="padding:10px 14px;background:var(--qe-surface);border:1px solid var(--qe-rule-strong);border-radius:var(--qe-radius-l);box-shadow:var(--qe-menu-shadow)">radius-l 8 + menu-shadow · menus, popovers</span>
    <span style="padding:10px 14px;background:var(--qe-surface);border:1px solid var(--qe-rule-strong);border-radius:var(--qe-radius-l);box-shadow:var(--qe-dialog-shadow)">dialog-shadow · dialogs</span>
  </div>
</section>

<section class="card"><h2>Band, toolbar, tabs</h2>
  <div class="frame">
    <div class="qe-topbar"><div class="qe-menubar"><span class="qe-menutitle">File</span><span class="qe-menutitle">Edit</span><span class="qe-menutitle" aria-expanded="true">Insert</span><span class="qe-menutitle">Format</span><span class="qe-menutitle">Help</span></div>
      <div class="qe-search">${icon(I.search).replace('qe-icon', 'qe-icon qe-search-icon')}<input class="qe-search-input" placeholder="Search commands…" aria-label="Search commands"></div></div>
    <div class="qe-toolbar"><button class="qe-tbtn" type="button" aria-label="Save">${icon(I.save)}</button><span class="qe-toolbar-sep"></span><button class="qe-tbtn" type="button" aria-pressed="true" aria-label="Bold"><b>B</b></button><button class="qe-tbtn" type="button" aria-label="Italic"><i>I</i></button><button class="qe-tbtn" type="button" data-disabled aria-disabled="true" aria-label="Underline, not available"><u>U</u></button><span class="qe-toolbar-sep"></span><button class="qe-tbtn qe-tbtn-text" type="button">Insert question</button><span class="qe-toolbar-spacer"></span><button class="qe-tbtn qe-tbtn-text" type="button">${icon(I.check)}Check</button><button class="qe-tbtn qe-tbtn-text" type="button">Preview as student</button></div>
    <div class="qe-doctabs" role="tablist" aria-label="Open documents (sample)"><div class="qe-doctab-wrap" style="display:flex;align-items:center"><div class="qe-doctab" role="tab" aria-selected="false" tabindex="-1">Start</div></div><div class="qe-doctab-wrap" data-selected="true" style="display:flex;align-items:center"><div class="qe-doctab" role="tab" aria-selected="true" tabindex="0">Light and growth •</div><span class="qe-doctab-close" aria-hidden="true">×</span></div></div>
  </div>
</section>

<section class="card"><h2>Menu, form, buttons, dialog</h2>
  <div class="demo">
    <ul class="qe-menu" role="menu" aria-label="Sample menu" style="min-width:230px">
      <li class="qe-menu-li"><div class="qe-menuitem" role="menuitem" tabindex="-1"><span class="qe-menuitem-label">Picture…</span></div></li>
      <li class="qe-menu-li"><div class="qe-menuitem" role="menuitem" tabindex="-1" aria-expanded="true"><span class="qe-menuitem-label">Question</span><span class="qe-menuitem-shortcut">Alt+Q</span></div></li>
      <li class="qe-menu-sep" role="separator"></li>
      <li class="qe-menu-li"><div class="qe-menuitem" role="menuitem" tabindex="-1" aria-disabled="true"><span class="qe-menuitem-label">Shared stimulus…</span><span class="qe-menuitem-tag">later</span></div></li>
    </ul>
    <div style="width:330px;background:var(--qe-panel);border:1px solid var(--qe-rule-strong);border-radius:var(--qe-radius-l);overflow:hidden">
      <div class="qe-panelhead"><h3 class="qe-panelhead-title">Properties</h3></div>
      <div class="qe-tablist"><div class="qe-tab" data-selected>Properties</div><div class="qe-tab">Item</div><div class="qe-tab">Accessibility</div></div>
      <div class="qe-section"><div class="qe-section-toggle">${icon(I.chev)}<span class="qe-section-title">How students answer</span><span class="qe-section-count">3</span></div>
        <div class="qe-section-body">
          <div class="qe-prop"><label class="qe-prop-label" for="sp1">Students pick</label><select class="qe-input" id="sp1"><option>One answer</option><option>Up to…</option></select></div>
          <div class="qe-prop"><label class="qe-prop-label" for="sp2">Answer name</label><div><input class="qe-input" id="sp2" value="RESPONSE"><div class="qe-prop-hint">Follows from the settings above.</div></div></div>
          <div class="qe-prop"><label class="qe-prop-label" for="sp3">Maximum</label><div><input class="qe-input" id="sp3" value="0" aria-invalid="true"><div class="qe-prop-error">Must be at least 1.</div></div></div>
          <div class="qe-prop"><label class="qe-prop-label" for="sp4">Shuffle</label><input class="qe-checkbox" id="sp4" type="checkbox" checked></div>
        </div></div>
    </div>
    <div class="qe-dialog" role="group" aria-label="Sample dialog" style="width:330px"><div class="qe-dialog-title">Save changes?</div><div class="qe-dialog-body"><p>“Light and growth” has changes that are not saved yet.</p></div><div class="qe-dialog-buttons"><button class="qe-btn qe-btn-default" type="button">Save</button><button class="qe-btn" type="button">Don’t save</button><button class="qe-btn" type="button">Cancel</button></div></div>
  </div>
</section>

<section class="card"><h2>Problems and status bar</h2>
  <div class="frame">
    <div class="qe-problems"><button class="qe-problem" type="button"><span class="qe-problem-sev qe-sev-error">${icon(I.err)}Error</span><span class="qe-problem-msg">The picture is not described yet. Export is blocked until you describe it.</span><span class="qe-problem-place">in picture</span></button><button class="qe-problem" type="button"><span class="qe-problem-sev qe-sev-warning">${icon(I.warn)}Warning</span><span class="qe-problem-msg">No correct answer marked.</span><span class="qe-problem-place">in question 1</span></button></div>
    <div class="qe-statusbar"><span class="qe-status-seg">Item 1 of 1</span><span class="qe-problem-counter qe-sev-error">${icon(I.err)}1 error</span><span class="qe-problem-counter qe-sev-warning">${icon(I.warn)}1 warning</span><span class="qe-status-grow"></span><span class="qe-segment"><button type="button" aria-pressed="true">Page</button><button type="button" aria-pressed="false">Structure</button><button type="button" aria-pressed="false">XML</button></span></div>
  </div>
</section>

<section class="card"><h2>Object on the page</h2>
  <div class="pagebit">
    <p>Leaves are green because of a pigment.</p>
    <div class="qe-object" data-selected="true" style="margin-top:22px"><span class="qe-object-tab">Multiple choice question, 3 answers</span><div class="qe-prompt">Which pigment makes leaves green?</div><p style="font-size:14px;color:var(--qe-page-muted)">Selected: 2 px cobalt frame and a filled tab. Focus is a separate ring with a gap.</p></div>
    <div class="qe-object" style="margin-top:22px"><span class="qe-object-tab">Feedback, shown when the answer is wrong</span><p>Not selected: a thin solid frame; the tab names the object in plain words.</p></div>
  </div>
</section>
</div>
<script>
document.querySelectorAll('[data-t]').forEach(function (b) { b.addEventListener('click', function () { var t = b.dataset.t; if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; document.querySelectorAll('[data-t]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }); });
</script>
</body>
</html>
`;
writeFileSync(new URL('../index.html', import.meta.url), html);
console.log('wrote index.html and out/contrast.md;', rows.length, 'pairs, all meet their minimum in light and dark');
