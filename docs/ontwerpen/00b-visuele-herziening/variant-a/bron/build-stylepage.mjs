// Generates ../index.html, the style page of variant A: colours with contrast, type, shape, and the
// real components (packages/ui shell.css + apps/web app.css + this variant's tokens and overrides,
// all inlined, so the page shows exactly what the app gets). Run after build-tokens.mjs.
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
let root = here; while (!existsSync(path.join(root, 'pnpm-workspace.yaml'))) root = path.dirname(root);
const read = (p) => readFileSync(p, 'utf8');
// ../tokens.json is the source; build-tokens.mjs (unchanged copy of packages/ui) reads src/tokens/tokens.json
copyFileSync(path.join(here, '..', 'tokens.json'), path.join(here, 'src/tokens/tokens.json'));
execFileSync('node', [path.join(here, 'scripts/build-tokens.mjs')], { stdio: 'ignore' });
const tokens = JSON.parse(read(path.join(here, 'src/tokens/tokens.json')));
const tokensCss = read(path.join(here, 'src/tokens/tokens.css')).replace(/@font-face\s*{[^}]*}/g, '');
const css = [tokensCss, read(path.join(root, 'packages/ui/src/styles/shell.css')), read(path.join(root, 'apps/web/src/app.css')), read(path.join(here, '..', 'overrides.css'))].join('\n');
const pairs = JSON.parse(execFileSync('node', [path.join(here, 'contrast.mjs'), '--json'], { encoding: 'utf8' }));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const sw = (name, v) => `<tr><th scope="row"><code>--qe-${name}</code></th><td><span class="sw" style="background:${v.light}"></span> ${v.light}</td><td><span class="sw" style="background:${v.dark}"></span> ${v.dark}</td><td>${esc(v.description || '')}</td></tr>`;
const crow = [];
for (let i = 0; i < pairs.length; i += 2) { const l = pairs[i], d = pairs[i + 1]; const sample = (x) => x.min >= 4.5 ? `<span class="pill" style="color:${x.fg};background:${x.bg}">Aa</span>` : `<span class="pill" aria-hidden="true" style="background:${x.bg};box-shadow:inset 0 -3px 0 ${x.fg}">&nbsp;</span>`;
  crow.push(`<tr><td><code>${l.f}</code> on <code>${l.b}</code></td><td>${esc(l.what)}</td><td>${sample(l)} ${l.ratio.toFixed(2)}</td><td>${sample(d)} ${d.ratio.toFixed(2)}</td><td>${l.min}:1 ${l.ok && d.ok ? '✓' : '✗'}</td></tr>`); }
const sizes = ['fs-xs', 'fs-s', 'fs-m', 'fs-ui', 'fs-l', 'fs-xl'].map((k) => `<p style="font-size:var(--qe-${k});margin:0 0 6px"><code>--qe-${k}</code> ${tokens.size[k].value} · ${esc(tokens.size[k].description)} — Which pigment makes leaves green?</p>`).join('');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Office family tokens</title>
<style>
${css}
/* ---- style page only ---- */
html, body { height: auto; }
body { background: var(--qe-panel); color: var(--qe-text); }
.sp { max-width: 1100px; margin: 0 auto; padding: 24px 16px 64px; display: grid; gap: 32px; }
.sp h1 { font-size: var(--qe-fs-xl); font-weight: 600; margin: 0; }
.sp h2 { font-size: var(--qe-fs-l); font-weight: 600; margin: 0 0 12px; padding-bottom: 6px; border-bottom: 1px solid var(--qe-rule); }
.sp p.lead { color: var(--qe-text-muted); max-width: 75ch; margin: 6px 0 0; }
.sp table.t { border-collapse: collapse; width: 100%; font-size: var(--qe-fs-m); }
.sp table.t th, .sp table.t td { text-align: left; padding: 4px 8px; border-bottom: 1px solid var(--qe-rule); vertical-align: middle; font-weight: 400; }
.sp table.t thead th { font-weight: 600; color: var(--qe-text-muted); }
.sw { display: inline-block; width: 18px; height: 18px; vertical-align: middle; border: 1px solid var(--qe-rule-strong); border-radius: 4px; margin-right: 4px; }
.pill { display: inline-block; min-width: 34px; text-align: center; padding: 1px 6px; border-radius: 4px; border: 1px solid var(--qe-rule-strong); font-weight: 600; }
.demo { background: var(--qe-chrome); border: 1px solid var(--qe-rule-strong); border-radius: var(--qe-radius-l); overflow: hidden; }
.demo-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
.cap { font-size: var(--qe-fs-s); color: var(--qe-text-muted); margin: 6px 0 0; }
.themes { display: flex; gap: 8px; align-items: center; margin-top: 12px; }
.shapes { display: flex; flex-wrap: wrap; gap: 16px; }
.shape { width: 150px; height: 84px; background: var(--qe-surface); border: 1px solid var(--qe-rule-strong); display: grid; place-items: center; font-size: var(--qe-fs-s); color: var(--qe-text-muted); text-align: center; }
.staticmenu { position: static; display: block; width: 260px; }
.desk { background: var(--qe-canvas); padding: 16px; }
.desk .qe-page { margin: 0; min-height: 0; max-width: none; padding: 24px 32px; }
@media (max-width: 600px) { .sp table.t td:nth-child(4), .sp table.t th:nth-child(4) { display: none; } }
</style>
</head>
<body>
<main class="sp">
<header>
  <h1>Variant A · The Office family</h1>
  <p class="lead">Neutral greys and one Word-like blue, after Fluent 2 (Microsoft 365): the language of the tools teachers use every day. Focus is a black/white ring, never the blue of the selection. Controls 4 px, what floats 8 px with a soft two-layer shadow. The page itself stays as the student sees it.</p>
  <div class="themes" role="group" aria-label="Theme"><span>Theme:</span><button class="qe-btn" type="button" data-theme-set="light" aria-pressed="false">Light</button><button class="qe-btn" type="button" data-theme-set="dark" aria-pressed="false">Dark</button><button class="qe-btn" type="button" data-theme-set="" aria-pressed="true">Follow the system</button></div>
</header>

<section aria-labelledby="h-comp"><h2 id="h-comp">Components</h2>
<div class="demo-grid">
  <div>
    <div class="demo">
      <div class="qe-topbar"><div class="qe-menubar"><span class="qe-menutitle">File</span><span class="qe-menutitle">Edit</span><span class="qe-menutitle" style="background:var(--qe-pressed)">Insert</span><span class="qe-menutitle">Format</span></div></div>
      <div style="padding:6px 8px 12px">
        <ul class="qe-menu staticmenu" aria-label="Insert menu (example)">
          <li class="qe-menuitem" style="background:var(--qe-accent-weak);color:var(--qe-sel-text);box-shadow:inset 3px 0 0 var(--qe-accent)"><span class="qe-menuitem-label">Picture…</span></li>
          <li class="qe-menuitem"><span class="qe-menuitem-label">Equation</span><span class="qe-menuitem-shortcut">Alt+=</span></li>
          <li class="qe-menuitem" style="color:var(--qe-text-muted)"><span class="qe-menuitem-label">Table…</span><span class="qe-menuitem-tag">later</span></li>
          <li class="qe-menu-sep" aria-hidden="true"></li>
          <li class="qe-menuitem"><span class="qe-menuitem-label">Question</span><span class="qe-menuitem-arrow">›</span></li>
        </ul>
      </div>
    </div>
    <p class="cap">Menu bar and menu: 8 px, shadow16; the highlighted item is a tint with a bar, never only colour.</p>
  </div>
  <div>
    <div class="demo">
      <div class="qe-toolbar"><button class="qe-tbtn" type="button" aria-label="Bold"><b>B</b></button><button class="qe-tbtn" type="button" aria-pressed="true" aria-label="Italic"><i>I</i></button><span class="qe-toolbar-sep"></span><button class="qe-tbtn qe-tbtn-text" type="button">Insert question</button><button class="qe-tbtn" type="button" data-disabled="true" aria-disabled="true">Paragraph style</button></div>
      <div class="qe-doctabs" style="padding-top:4px"><div class="qe-doctab-wrap"><span class="qe-doctab">Start</span></div><div class="qe-doctab-wrap" data-selected="true"><span class="qe-doctab" style="font-weight:600;color:var(--qe-text)">Light and growth •</span><span class="qe-doctab-close" aria-hidden="true">×</span></div></div>
      <div class="qe-tablist"><span class="qe-tab" data-selected="true">Properties</span><span class="qe-tab">Item</span><span class="qe-tab">Accessibility</span></div>
      <div style="background:var(--qe-panel);padding:8px 12px;display:grid;gap:12px">
        <div class="qe-prop"><label class="qe-prop-label" for="d-pick">Students pick</label><select class="qe-input" id="d-pick"><option>Up to…</option></select></div>
        <div class="qe-prop"><label class="qe-prop-label" for="d-min">At least</label><input class="qe-input" id="d-min" value="2" aria-invalid="true" aria-describedby="d-min-e"><span class="qe-prop-error" id="d-min-e">More than the correct answers allow.</span></div>
        <div class="qe-prop"><span class="qe-prop-label">Shuffle</span><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" class="qe-checkbox" checked> each student</label></div>
        <div style="display:flex;gap:8px;justify-content:flex-end"><button class="qe-btn" type="button">Cancel</button><button class="qe-btn qe-btn-default" type="button">Save</button></div>
      </div>
    </div>
    <p class="cap">Toolbar (pressed = tint + border), underline tabs, fields with an accessible bottom stroke, the one filled button.</p>
  </div>
  <div>
    <div class="demo" style="background:var(--qe-panel)">
      <div class="qe-panelhead"><span class="qe-panelhead-title">Problems</span></div>
      <ul class="qe-problems">
        <li><span class="qe-problem qe-sev-error"><span class="qe-problem-sev">⬣ Error</span><span class="qe-problem-msg">The correct response has 1 value, but a candidate must give at least 2.</span><span class="qe-problem-place">AUTH-11</span></span></li>
        <li><span class="qe-problem qe-sev-warning"><span class="qe-problem-sev">▲ Warning</span><span class="qe-problem-msg">Area 2 has no name.</span><span class="qe-problem-place">AUTH-09</span></span></li>
        <li><span class="qe-problem qe-sev-note"><span class="qe-problem-sev">● Note</span><span class="qe-problem-msg">A choice interaction with one choice.</span><span class="qe-problem-place">AUTH-04</span></span></li>
      </ul>
      <div class="qe-statusbar"><span class="qe-status-seg">Item 1 of 1</span><span class="qe-status-seg qe-sev-error">⬣ 1 error</span><span class="qe-status-grow"></span><span class="qe-segment"><button type="button" aria-pressed="true">Page</button><button type="button" aria-pressed="false">XML</button></span></div>
    </div>
    <p class="cap">Severity = shape + word + bar; colour is the third signal.</p>
  </div>
  <div>
    <div class="qe-dialog" role="group" aria-label="Dialog (example)" style="width:100%">
      <div class="qe-dialog-title">Save package</div>
      <div class="qe-dialog-body"><div class="qe-field"><label class="qe-field-label" for="d-name">Name</label><input class="qe-input" id="d-name" value="Light and growth"></div><p class="qe-dialog-note">One file with everything in it. Best for sharing.</p></div>
      <div class="qe-dialog-buttons"><button class="qe-btn qe-btn-default" type="button">Save</button><button class="qe-btn" type="button">Cancel</button></div>
    </div>
    <p class="cap">Dialog: 8 px, shadow64, no grey title or button bands.</p>
  </div>
</div>
<div style="margin-top:16px" class="desk">
  <div class="qe-page" style="font-size:16px">
    <p class="qe-page-p">A bean plant grew in sunlight for ten days.</p>
    <div class="qe-object" data-selected="true" style="margin-top:18px"><span class="qe-object-tab" style="background:var(--qe-page-accent);color:var(--qe-page-on-accent)">Multiple choice question, 3 answers</span>
      <p style="font-weight:600;margin:0 0 8px">Which pigment makes leaves green?</p>
      <p style="margin:0 0 4px">A&nbsp; Xanthophyll</p><p style="margin:0 0 4px;background:var(--qe-page-ok-weak)">B&nbsp; Chlorophyll <span style="color:var(--qe-page-ok);font:600 var(--qe-fs-m) var(--qe-font-ui)">✓ correct</span></p><p style="margin:0">C&nbsp; Carotene</p>
    </div>
  </div>
  <p class="cap">The page stays light in both themes (it is what students see); the object frame and its tab use the same blue as every selection.</p>
</div>
</section>

<section aria-labelledby="h-col"><h2 id="h-col">Colours</h2>
<table class="t"><thead><tr><th scope="col">Token</th><th scope="col">Light</th><th scope="col">Dark</th><th scope="col">Use</th></tr></thead><tbody>
${Object.entries({ ...tokens.color, ...tokens.page }).map(([k, v]) => sw(k, v)).join('\n')}
</tbody></table></section>

<section aria-labelledby="h-con"><h2 id="h-con">Contrast (WCAG 2.2)</h2>
<table class="t"><thead><tr><th scope="col">Pair</th><th scope="col">Where</th><th scope="col">Light</th><th scope="col">Dark</th><th scope="col">Needed</th></tr></thead><tbody>
${crow.join('\n')}
</tbody></table></section>

<section aria-labelledby="h-type"><h2 id="h-type">Type</h2>
<p class="lead">Tool: ${esc(tokens.font['font-ui'].split(',').slice(0, 3).join(', '))} … (system font: Segoe UI Variable on Windows, SF Pro on macOS). Page: Source Serif 4, unchanged, because the renderer inherits it and students read it.</p>
${sizes}
<p style="font:1rem/1.5 var(--qe-font-page);font-size:16px;margin:8px 0 0">Page text, Source Serif 4 at 16 px / 1.5 — Which pigment makes leaves green?</p>
<p style="font-family:var(--qe-font-mono);font-size:var(--qe-fs-xs);margin:4px 0 0">qti-choice-interaction max-choices="1" — mono for QTI names</p>
</section>

<section aria-labelledby="h-shape"><h2 id="h-shape">Shape, depth, space</h2>
<div class="shapes">
  <div class="shape" style="border-radius:var(--qe-radius)">radius 4 px<br>controls, rows, tabs</div>
  <div class="shape" style="border-radius:var(--qe-radius-l)">radius 8 px<br>menus, tiles, dialogs</div>
  <div class="shape" style="box-shadow:var(--qe-page-shadow)">page-shadow<br>the sheet, a hovered tile</div>
  <div class="shape" style="box-shadow:var(--qe-menu-shadow);border-radius:var(--qe-radius-l)">menu-shadow<br>menus, popovers</div>
  <div class="shape" style="box-shadow:var(--qe-dialog-shadow);border-radius:var(--qe-radius-l)">dialog-shadow<br>modal dialogs</div>
</div>
<p class="cap">Heights: controls 28 px, toolbar buttons 32 px, bars 32 px, toolbar 40 px, status bar 26 px. Spacing 4 · 8 · 12 · 16 · 24. Icons 16 px, 1.5 px stroke.</p>
</section>
</main>
<script>
(function () {
  var bs = document.querySelectorAll('[data-theme-set]');
  bs.forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-theme-set'); if (v) document.documentElement.setAttribute('data-theme', v); else document.documentElement.removeAttribute('data-theme'); bs.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }); });
})();
</script>
</body>
</html>
`;
writeFileSync(path.join(here, '..', 'index.html'), html);
console.log('wrote ' + path.relative(process.cwd(), path.join(here, '..', 'index.html')));
