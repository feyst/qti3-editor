// Makes ../media/sign-p1.webm: a short stand-in for a sign-language video (a drawn signer, 3 s), recorded in
// Chromium with MediaRecorder so the prototype has a real video file to put on a card. Run once; the file is kept.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { pw, here } from './lib.mjs';
const b = await pw.chromium.launch(); const p = await b.newPage();
const data = await p.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d');
  const rec = new MediaRecorder(c.captureStream(15), { mimeType: 'video/webm' }); const parts = [];
  rec.ondataavailable = (e) => parts.push(e.data); const done = new Promise((r) => { rec.onstop = r; });
  rec.start(); const t0 = performance.now();
  await new Promise((resolve) => { const draw = () => { const t = (performance.now() - t0) / 1000; g.fillStyle = '#eef2f6'; g.fillRect(0, 0, 320, 240); g.fillStyle = '#2b3a4a';
    g.beginPath(); g.arc(160, 70, 26, 0, 7); g.fill(); g.fillRect(130, 100, 60, 90);
    const a = Math.sin(t * 4) * 30; g.lineWidth = 10; g.strokeStyle = '#2b3a4a'; g.beginPath(); g.moveTo(135, 110); g.lineTo(95, 150 - a); g.moveTo(185, 110); g.lineTo(225, 150 + a); g.stroke();
    g.font = '14px sans-serif'; g.fillText('Sign language (sample video)', 70, 225); if (t < 3) requestAnimationFrame(draw); else resolve(); }; draw(); });
  rec.stop(); await done; const buf = await new Blob(parts).arrayBuffer(); return [...new Uint8Array(buf)];
});
writeFileSync(path.join(here, '..', 'media', 'sign-p1.webm'), Buffer.from(data)); console.log('wrote media/sign-p1.webm', data.length, 'bytes');
await b.close();
