// ---------- pictures (inline SVG stand-ins for package media) ----------
const SVGH = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const INK = '#5b544c';
const PICS = {
  torso: { file: 'torso.svg', w: 360, h: 300, svg: SVGH(360, 300, `<rect width="360" height="300" fill="#fbfaf7"/>
    <path d="M80 290 L92 90 Q100 52 150 44 L160 20 H200 L210 44 Q260 52 268 90 L280 290 Z" fill="#f3e9dc" stroke="${INK}" stroke-width="2"/>
    <path d="M150 92 Q112 92 106 150 Q102 190 118 196 Q148 200 152 178 Z" fill="#e8c6c0" stroke="${INK}" stroke-width="1.5"/>
    <path d="M210 92 Q248 92 254 150 Q258 190 242 196 Q212 200 208 178 Z" fill="#e8c6c0" stroke="${INK}" stroke-width="1.5"/>
    <path d="M186 186 Q160 170 166 152 Q174 138 186 150 Q198 138 206 152 Q212 170 186 186 Z" fill="#c9776e" stroke="${INK}" stroke-width="1.5"/>
    <path d="M112 208 Q160 196 212 204 Q206 232 160 236 Q120 238 112 208 Z" fill="#b98a72" stroke="${INK}" stroke-width="1.5"/>
    <path d="M222 206 Q252 200 258 226 Q262 254 232 258 Q214 258 214 244 Q226 236 222 222 Z" fill="#e3cf9f" stroke="${INK}" stroke-width="1.5"/>`) },
  island: { file: 'island-map.svg', w: 400, h: 280, svg: SVGH(400, 280, `<rect width="400" height="280" fill="#dfeaf0"/>
    <path d="M60 140 Q70 60 170 50 Q260 40 330 80 Q380 120 350 190 Q326 238 276 238 Q220 248 160 240 Q100 236 76 206 Q52 178 60 140 Z" fill="#efe8d4" stroke="${INK}" stroke-width="2"/>
    <path d="M196 96 Q230 130 240 170 Q252 212 276 236" fill="none" stroke="#5f8fb0" stroke-width="3"/>
    <path d="M110 110 l10 -16 l10 16 z M300 140 l12 -20 l12 20 z" fill="#c8bba0" stroke="${INK}"/>
    <circle cx="276" cy="226" r="5" fill="${INK}"/><circle cx="150" cy="128" r="5" fill="${INK}"/><circle cx="300" cy="100" r="5" fill="${INK}"/>
    <text x="16" y="266" font-family="sans-serif" font-size="12" fill="${INK}">0 — 10 km</text>`) },
  water: { file: 'water-cycle.svg', w: 400, h: 260, svg: SVGH(400, 260, `<rect width="400" height="260" fill="#f4f7f8"/>
    <rect y="200" width="236" height="60" fill="#9cc2d6"/>
    <path d="M230 200 Q280 170 300 130 L330 100 L360 130 L400 120 V260 H230 Z" fill="#cdbf9c" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="44" cy="44" r="22" fill="#f1d36b" stroke="${INK}"/>
    <path d="M84 192 q8 -10 0 -20 q-8 -10 0 -20 q8 -10 0 -20 M110 192 q8 -10 0 -20 q-8 -10 0 -20 q8 -10 0 -20 M136 192 q8 -10 0 -20 q-8 -10 0 -20 q8 -10 0 -20" fill="none" stroke="${INK}" stroke-width="1.5"/>
    <path d="M80 126 l4 -6 l4 6 M106 126 l4 -6 l4 6 M132 126 l4 -6 l4 6" fill="none" stroke="${INK}" stroke-width="1.5"/>
    <path d="M172 76 q-4 -22 18 -24 q10 -18 30 -6 q22 -4 20 18 q10 10 -4 18 h-56 q-14 -2 -8 -6 z" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>
    <path d="M300 74 q-4 -22 18 -24 q10 -18 30 -6 q22 -4 20 18 q10 10 -4 18 h-56 q-14 -2 -8 -6 z" fill="#b9bec2" stroke="${INK}" stroke-width="1.5"/>
    <path d="M310 92 l-6 14 M326 92 l-6 14 M342 92 l-6 14 M358 92 l-6 14 M318 114 l-6 14 M334 114 l-6 14 M350 114 l-6 14" stroke="#5f8fb0" stroke-width="2"/>
    <path d="M338 150 Q310 170 290 190 Q262 210 236 212" fill="none" stroke="#5f8fb0" stroke-width="4"/>`) },
  weather: { file: 'weather-map.svg', w: 400, h: 280, svg: SVGH(400, 280, `<rect width="400" height="280" fill="#e3edf2"/>
    <path d="M40 120 Q60 30 190 24 Q330 20 370 100 Q392 170 340 230 Q260 270 150 258 Q60 250 40 190 Z" fill="#eee8d6" stroke="${INK}" stroke-width="2"/>
    <circle cx="200" cy="64" r="5" fill="${INK}"/><text x="150" y="96" font-family="sans-serif" font-size="13" fill="${INK}">Northport</text>
    <circle cx="80" cy="190" r="5" fill="${INK}"/><text x="56" y="226" font-family="sans-serif" font-size="13" fill="${INK}">Westbay</text>
    <circle cx="318" cy="176" r="5" fill="${INK}"/><text x="292" y="212" font-family="sans-serif" font-size="13" fill="${INK}">Eastfield</text>
    <rect x="222" y="40" width="44" height="44" fill="#fff" stroke="${INK}" stroke-dasharray="4 3"/>
    <rect x="100" y="166" width="44" height="44" fill="#fff" stroke="${INK}" stroke-dasharray="4 3"/>
    <rect x="338" y="152" width="44" height="44" fill="#fff" stroke="${INK}" stroke-dasharray="4 3"/>`) },
  coast: { file: 'coast-map.svg', w: 400, h: 260, svg: SVGH(400, 260, `<rect width="400" height="260" fill="#d9e7ee"/>
    <path d="M400 0 H170 Q150 40 160 70 Q120 80 96 92 Q88 104 120 110 Q160 116 170 140 Q160 200 200 260 H400 Z" fill="#ece5cf" stroke="${INK}" stroke-width="2"/>
    <path d="M60 40 q10 -6 20 0 q10 6 20 0 M40 200 q10 -6 20 0 q10 6 20 0 M260 230 q10 -6 20 0" fill="none" stroke="#7fa5bb" stroke-width="1.5"/>
    <circle cx="300" cy="80" r="5" fill="${INK}"/><text x="268" y="104" font-family="sans-serif" font-size="12" fill="${INK}">Kelby</text>`) },
  sun: { file: 'sun.svg', w: 40, h: 40, svg: SVGH(40, 40, `<rect width="40" height="40" fill="#fff"/><circle cx="20" cy="20" r="8" fill="#f1d36b" stroke="${INK}"/><path d="M20 4v6M20 30v6M4 20h6M30 20h6M8.5 8.5l4 4M27.5 27.5l4 4M8.5 31.5l4-4M27.5 12.5l4-4" stroke="${INK}" stroke-width="2"/>`) },
  cloud: { file: 'cloud.svg', w: 40, h: 40, svg: SVGH(40, 40, `<rect width="40" height="40" fill="#fff"/><path d="M9 28 q-6 -1 -4 -7 q2 -5 7 -4 q2 -8 10 -7 q7 1 8 8 q6 0 6 5 q0 5 -6 5 z" fill="#d7dbde" stroke="${INK}" stroke-width="1.5"/>`) },
  rain: { file: 'rain.svg', w: 40, h: 40, svg: SVGH(40, 40, `<rect width="40" height="40" fill="#fff"/><path d="M9 22 q-6 -1 -4 -7 q2 -5 7 -4 q2 -8 10 -7 q7 1 8 8 q6 0 6 5 q0 5 -6 5 z" fill="#b9bec2" stroke="${INK}" stroke-width="1.5"/><path d="M12 26l-3 7M20 26l-3 7M28 26l-3 7" stroke="#3f74a0" stroke-width="2"/>`) },
  lighthouse: { file: 'lighthouse.svg', w: 24, h: 40, svg: SVGH(24, 40, `<path d="M8 10 h8 l3 28 h-14 z" fill="#fff" stroke="${INK}" stroke-width="1.5"/><path d="M7 20 h10 M6 30 h12" stroke="#b5463b" stroke-width="4"/><rect x="7" y="3" width="10" height="7" fill="#f1d36b" stroke="${INK}"/><path d="M4 39 h16" stroke="${INK}" stroke-width="2"/>`) },
};
const STAGE_MEDIA = ['torso', 'island', 'water', 'weather', 'coast'];
const SMALL_MEDIA = ['sun', 'cloud', 'rain', 'lighthouse'];
const picURL = (k) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(PICS[k].svg);
