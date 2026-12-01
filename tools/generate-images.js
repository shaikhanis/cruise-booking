/* Generates every local image used by the site as optimised SVG.
   Run: node tools/generate-images.js   (writes into assets/images/...) */
const fs = require('fs');
const path = require('path');
const { destinations, cruiseLines, ships, onboard, cabins } = require('./seed');

const OUT = path.join(__dirname, '..', 'assets', 'images');
const NS = 'http://www.w3.org/2000/svg'; // XML namespace identifier (not a network request)
const written = [];

function save(rel, svg) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const min = svg.replace(/\n\s*/g, '').replace(/\s{2,}/g, ' ');
  fs.writeFileSync(file, min);
  written.push(rel);
}
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const svg = (w, h, body, label) => (label = esc(label),
  `<svg xmlns="${NS}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}"><title>${label}</title>${body}</svg>`);

// deterministic random
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hash = (str) => [...str].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/* ---------- building blocks ---------- */
const lin = (id, stops, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;

const SKIES = {
  day: ['#7EC8F0', '#CDEBFA'], sunset: ['#2B2D6E', '#F2994A'], dusk: ['#0B1F3A', '#E07A5F'],
  golden: ['#F6C375', '#FBE3B4'], arctic: ['#9CC9E6', '#EAF4FB'], night: ['#06122A', '#24406E'], tropical: ['#4FC3F7', '#E1F5FE']
};
const SEAS = {
  day: ['#1E88C8', '#0B4F7A'], sunset: ['#3B4E8C', '#13284D'], dusk: ['#1D3557', '#0B1F3A'], golden: ['#2E7DA8', '#11466B'],
  arctic: ['#3F7FA6', '#1D4E6E'], night: ['#0F2847', '#050E1E'], tropical: ['#16B6C9', '#0A6F8F']
};

function sky(w, h, mood, horizon) {
  const [a, b] = SKIES[mood]; const [c, d] = SEAS[mood];
  const sunY = horizon - (mood === 'sunset' || mood === 'dusk' ? 40 : 160);
  const sunCol = mood === 'night' ? '#F4F1DE' : (mood === 'sunset' || mood === 'dusk' ? '#FFD166' : '#FFF4C2');
  return `<defs>${lin('sk', [[0, a], [1, b]])}${lin('se', [[0, c], [1, d]])}</defs>
  <rect width="${w}" height="${h}" fill="url(#sk)"/>
  <circle cx="${w * 0.72}" cy="${sunY}" r="${Math.min(w, h) * 0.08}" fill="${sunCol}" opacity=".95"/>
  <rect y="${horizon}" width="${w}" height="${h - horizon}" fill="url(#se)"/>`;
}
function clouds(w, horizon, seed, op = 0.8) {
  const r = rng(seed); let out = '';
  for (let i = 0; i < 4; i++) {
    const x = r() * w, y = 30 + r() * (horizon * 0.45), s = 0.6 + r() * 0.9;
    out += `<g fill="#fff" opacity="${op}" transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${s.toFixed(2)})"><ellipse cx="0" cy="0" rx="60" ry="16"/><ellipse cx="-28" cy="-8" rx="30" ry="18"/><ellipse cx="22" cy="-12" rx="36" ry="22"/></g>`;
  }
  return out;
}
function waves(w, h, horizon, seed) {
  const r = rng(seed); let out = '';
  for (let i = 0; i < 14; i++) {
    const y = horizon + 12 + r() * (h - horizon - 20), x = r() * w, len = 40 + r() * 120;
    out += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}h${len.toFixed(0)}" stroke="#fff" stroke-opacity="${(0.12 + r() * 0.25).toFixed(2)}" stroke-width="2" stroke-linecap="round"/>`;
  }
  return out;
}
// Cruise ship, local coords 600x180, bow to the right
function ship(x, y, s, hull = '#0B1F3A', accent = '#D4A84B', flip = false) {
  let win = '';
  for (let i = 60; i < 540; i += 14) win += `<rect x="${i}" y="122" width="7" height="5" rx="1.5"/>`;
  let tier = '';
  for (let i = 80; i < 520; i += 12) tier += `<rect x="${i}" y="90" width="7" height="8" rx="1"/>`;
  for (let i = 110; i < 480; i += 12) tier += `<rect x="${i}" y="64" width="7" height="8" rx="1"/>`;
  for (let i = 150; i < 420; i += 12) tier += `<rect x="${i}" y="41" width="7" height="7" rx="1"/>`;
  let boats = '';
  for (let i = 120; i < 470; i += 44) boats += `<rect x="${i}" y="103" width="30" height="7" rx="3.5" fill="#F28C38"/>`;
  const t = flip ? `translate(${x + 600 * s} ${y}) scale(${-s} ${s})` : `translate(${x} ${y}) scale(${s})`;
  return `<g transform="${t}">
  <path d="M0 112 L600 112 L568 170 L36 170 Q14 150 0 112Z" fill="${hull}"/>
  <path d="M8 132 L594 132 L590 140 L12 140Z" fill="${accent}"/>
  <g fill="#BFE3F7" opacity=".9">${win}</g>
  <path d="M50 112 V84 Q50 80 54 80 H540 L556 112Z" fill="#fff"/>
  <path d="M84 80 V58 H500 L516 80Z" fill="#F7F9FC"/>
  <path d="M124 58 V36 H440 L458 58Z" fill="#fff"/>
  <path d="M420 36 V22 H486 L500 36Z" fill="#EEF2F7"/>
  <g fill="${hull}" opacity=".75">${tier}</g>${boats}
  <path d="M206 36 L216 2 H262 L258 36Z" fill="${hull}"/><path d="M212 16 H260 V24 H209Z" fill="${accent}"/>
  <path d="M0 170 Q300 182 600 170" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none"/></g>`;
}
function palm(x, y, s = 1, col = '#1B4332') {
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="${col}"><path d="M0 0 Q6 -60 -4 -120 L4 -120 Q16 -60 8 0Z" fill="#6B4F2A"/>
  <path d="M0 -120 Q-50 -140 -80 -100 Q-40 -122 0 -116Z"/><path d="M0 -120 Q50 -145 85 -105 Q40 -124 2 -114Z"/>
  <path d="M0 -122 Q-20 -170 -60 -170 Q-25 -150 -2 -118Z"/><path d="M2 -122 Q30 -170 66 -160 Q30 -148 4 -118Z"/></g>`;
}
function mountains(w, horizon, cols, seed, peakH = 200, snow = false) {
  const r = rng(seed); let out = '';
  cols.forEach((c, layer) => {
    let d = `M0 ${horizon}`; let x = 0;
    while (x < w) {
      const pw = 120 + r() * 220, ph = peakH * (0.5 + r() * 0.6) * (1 - layer * 0.25);
      d += ` L${(x + pw / 2).toFixed(0)} ${(horizon - ph).toFixed(0)} L${(x + pw).toFixed(0)} ${horizon}`;
      if (snow && layer === 0) out += '';
      x += pw * 0.8;
    }
    out += `<path d="${d} V${horizon} Z" fill="${c}"/>`;
  });
  if (snow) {
    const r2 = rng(seed); let x = 0; let s = '';
    while (x < w) {
      const pw = 120 + r2() * 220, ph = peakH * (0.5 + r2() * 0.6);
      const px = x + pw / 2, py = horizon - ph;
      s += `<path d="M${px.toFixed(0)} ${py.toFixed(0)} l-${(pw * 0.14).toFixed(0)} ${(ph * 0.28).toFixed(0)} l${(pw * 0.07).toFixed(0)} -6 l${(pw * 0.07).toFixed(0)} 10 l${(pw * 0.07).toFixed(0)} -10 l${(pw * 0.07).toFixed(0)} 6Z" fill="#fff"/>`;
      x += pw * 0.8;
    }
    out += s;
  }
  return out;
}
function skyline(x0, horizon, w, col, seed, tall = false) {
  const r = rng(seed); let out = ''; let x = x0;
  while (x < x0 + w) {
    const bw = 18 + r() * 34, bh = 30 + r() * 110;
    out += `<rect x="${x.toFixed(0)}" y="${(horizon - bh).toFixed(0)}" width="${bw.toFixed(0)}" height="${bh.toFixed(0)}" fill="${col}"/>`;
    x += bw + 4;
  }
  if (tall) out += `<path d="M${x0 + w * 0.5} ${horizon} L${x0 + w * 0.5 + 10} ${horizon - 300} L${x0 + w * 0.5 + 20} ${horizon}Z" fill="${col}"/>`;
  return out;
}
function village(x0, horizon, w, seed) {
  const r = rng(seed); let out = `<path d="M${x0} ${horizon} Q${x0 + w * 0.3} ${horizon - 170} ${x0 + w} ${horizon - 120} V${horizon}Z" fill="#C9A27E"/>`;
  for (let i = 0; i < 16; i++) {
    const x = x0 + 20 + r() * (w - 60), y = horizon - 30 - r() * 110;
    out += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="30" height="22" fill="#fff"/><rect x="${(x + 11).toFixed(0)}" y="${(y + 10).toFixed(0)}" width="7" height="12" fill="#2C6E9E"/>`;
    if (i % 4 === 0) out += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} a15 15 0 0 1 30 0Z" fill="#1F5FA8"/>`;
  }
  return out;
}
function birds(x, y, n, seed) {
  const r = rng(seed); let out = '';
  for (let i = 0; i < n; i++) out += `<path d="M${(x + r() * 160).toFixed(0)} ${(y + r() * 60).toFixed(0)} q6 -7 12 0 q6 -7 12 0" stroke="#0B1F3A" stroke-opacity=".55" stroke-width="2" fill="none"/>`;
  return out;
}

/* ---------- scenes ---------- */
function scene(w, h, opts) {
  const { mood = 'day', horizon = h * 0.6, land = '', shipOpt, seed = 1, cloudsOn = true } = opts;
  let body = sky(w, h, mood, horizon);
  if (cloudsOn) body += clouds(w, horizon, seed, mood === 'night' ? 0.15 : 0.75);
  body += land;
  body += waves(w, h, horizon, seed + 3);
  if (shipOpt) body += ship(shipOpt.x, shipOpt.y, shipOpt.s, shipOpt.hull, shipOpt.accent, shipOpt.flip);
  if (opts.extra) body += opts.extra;
  return body;
}

const destScenes = {
  caribbean: (w, h) => scene(w, h, { mood: 'tropical', horizon: h * 0.58, seed: 11,
    land: `<path d="M${w * 0.02} ${h * 0.58} Q${w * 0.18} ${h * 0.46} ${w * 0.36} ${h * 0.58}Z" fill="#2D6A4F"/><path d="M0 ${h * 0.8} Q${w * 0.2} ${h * 0.7} ${w * 0.45} ${h} H0Z" fill="#F4E3B5"/>${palm(w * 0.12, h * 0.88, 1.1)}${palm(w * 0.22, h * 0.92, 0.9, '#2D6A4F')}`,
    shipOpt: { x: w * 0.45, y: h * 0.42, s: w / 1500 } }),
  mediterranean: (w, h) => scene(w, h, { mood: 'golden', horizon: h * 0.6, seed: 12,
    land: village(0, h * 0.75, w * 0.48, 4) + `<rect y="${h * 0.75}" width="${w * 0.48}" height="${h * 0.25}" fill="#B58863"/>`,
    shipOpt: { x: w * 0.52, y: h * 0.47, s: w / 1700 } }),
  alaska: (w, h) => scene(w, h, { mood: 'arctic', horizon: h * 0.62, seed: 13,
    land: mountains(w, h * 0.62, ['#6C8EA4', '#3D5A6C'], 7, h * 0.42, true) + `<path d="M${w * 0.55} ${h * 0.62} L${w * 0.62} ${h * 0.46} L${w * 0.7} ${h * 0.62}Z" fill="#DCEFFA"/>`,
    shipOpt: { x: w * 0.08, y: h * 0.5, s: w / 1800 } }),
  'norwegian-fjords': (w, h) => scene(w, h, { mood: 'day', horizon: h * 0.66, seed: 14,
    land: `<path d="M0 ${h * 0.66} V${h * 0.12} L${w * 0.12} ${h * 0.2} L${w * 0.28} ${h * 0.4} L${w * 0.34} ${h * 0.66}Z" fill="#355E3B"/><path d="M${w} ${h * 0.66} V${h * 0.08} L${w * 0.86} ${h * 0.18} L${w * 0.72} ${h * 0.42} L${w * 0.64} ${h * 0.66}Z" fill="#2F4F3A"/><path d="M${w * 0.1} ${h * 0.2} v${h * 0.4}" stroke="#E8F4FA" stroke-width="5" opacity=".8"/>`,
    shipOpt: { x: w * 0.36, y: h * 0.55, s: w / 2400 } }),
  'southeast-asia': (w, h) => scene(w, h, { mood: 'tropical', horizon: h * 0.6, seed: 15,
    land: `<path d="M${w * 0.05} ${h * 0.6} q10 -${h * 0.3} 50 -${h * 0.32} q40 10 40 ${h * 0.32}Z" fill="#2D6A4F"/><path d="M${w * 0.16} ${h * 0.6} q14 -${h * 0.22} 46 -${h * 0.24} q30 8 34 ${h * 0.24}Z" fill="#40916C"/><path d="M${w * 0.82} ${h * 0.6} q12 -${h * 0.36} 56 -${h * 0.36} q40 12 44 ${h * 0.36}Z" fill="#1B4332"/>`,
    shipOpt: { x: w * 0.3, y: h * 0.45, s: w / 1700 } }),
  'arabian-gulf': (w, h) => scene(w, h, { mood: 'golden', horizon: h * 0.62, seed: 16,
    land: skyline(w * 0.04, h * 0.62, w * 0.5, '#6B4E3D', 9, true),
    shipOpt: { x: w * 0.5, y: h * 0.5, s: w / 1700 } }),
  'australia-new-zealand': (w, h) => scene(w, h, { mood: 'day', horizon: h * 0.6, seed: 17,
    land: `<path d="M${w * 0.6} ${h * 0.6} L${w * 0.66} ${h * 0.34} L${w * 0.8} ${h * 0.3} L${w} ${h * 0.36} V${h * 0.6}Z" fill="#7A6A4F"/><rect x="${w * 0.7}" y="${h * 0.2}" width="14" height="${h * 0.12}" fill="#fff"/><rect x="${w * 0.7 - 3}" y="${h * 0.18}" width="20" height="10" fill="#C2553A"/>`,
    shipOpt: { x: w * 0.06, y: h * 0.46, s: w / 1700 } }),
  'indian-coast': (w, h) => scene(w, h, { mood: 'sunset', horizon: h * 0.6, seed: 18,
    land: `<path d="M${w * 0.62} ${h} Q${w * 0.8} ${h * 0.7} ${w} ${h * 0.72} V${h}Z" fill="#E9C46A"/>${palm(w * 0.78, h * 0.86, 1.1, '#1B3A2F')}${palm(w * 0.9, h * 0.82, 0.9, '#1B3A2F')}`,
    shipOpt: { x: w * 0.06, y: h * 0.47, s: w / 1700 } })
};

/* ---------- 1. hero banners ---------- */
const W = 1600, H = 700;
save('hero/hero-home.svg', svg(1920, 860, scene(1920, 860, { mood: 'sunset', horizon: 560, seed: 21,
  land: `<path d="M0 560 Q160 470 360 560Z" fill="#26305E"/><path d="M1500 560 Q1700 440 1920 520 V560Z" fill="#1F2850"/>` + birds(1250, 160, 6, 3),
  shipOpt: { x: 560, y: 365, s: 1.45 } }), 'Cruise ship sailing at sunset on calm ocean'));
// Hero carousel slides (same 1920x860 frame as hero-home)
[['hero-slide-mediterranean', 'mediterranean', 'Cruise ship off a sunlit Mediterranean village'],
 ['hero-slide-alaska', 'alaska', 'Cruise ship sailing past snow-capped Alaskan mountains'],
 ['hero-slide-caribbean', 'caribbean', 'Cruise ship near a palm-fringed Caribbean beach']]
  .forEach(([file, dest, label]) => save(`hero/${file}.svg`, svg(1920, 860, destScenes[dest](1920, 860), label)));
const banners = [
  ['banner-search', 'day', 'Cruise ship on open blue sea'], ['banner-offers', 'golden', 'Cruise ship sailing on a golden afternoon'],
  ['banner-destinations', 'tropical', 'Tropical island cruise scene'], ['banner-cruise-lines', 'dusk', 'Fleet of cruise ships at dusk'],
  ['banner-about', 'sunset', 'Ship heading towards the sunset'], ['banner-contact', 'day', 'Cruise ship near the coast'],
  ['banner-blog', 'tropical', 'Ocean view from a cruise deck'], ['banner-faq', 'arctic', 'Cruise ship in cool northern waters'],
  ['banner-legal', 'night', 'Cruise ship lit up at night'], ['banner-account', 'dusk', 'Cruise ship at twilight']
];
banners.forEach(([n, mood, label], i) => save(`hero/${n}.svg`, svg(W, 420, scene(W, 420, { mood, horizon: 290, seed: 30 + i,
  land: i % 2 ? `<path d="M0 290 Q200 220 420 290Z" fill="#1F3D5A" opacity=".7"/>` : `<path d="M1180 290 Q1400 210 1600 260 V290Z" fill="#1F3D5A" opacity=".7"/>`,
  shipOpt: { x: i % 2 ? 980 : 240, y: 200, s: 0.62, flip: i % 3 === 0 } }), label)));
save('hero/login-side.svg', svg(800, 1000, scene(800, 1000, { mood: 'dusk', horizon: 640, seed: 41, shipOpt: { x: 60, y: 520, s: 1.1 }, extra: birds(420, 220, 5, 2) }), 'Cruise ship sailing at twilight'));
save('hero/404-ship.svg', svg(800, 500, scene(800, 500, { mood: 'night', horizon: 330, seed: 42,
  shipOpt: { x: 200, y: 215, s: 0.7 }, extra: `<path d="M120 330 q40 -30 80 0" stroke="#fff" stroke-opacity=".4" fill="none"/><g fill="#fff">${[...Array(30)].map((_, i) => `<circle cx="${(i * 97) % 800}" cy="${(i * 53) % 200}" r="${1 + (i % 2)}" opacity=".7"/>`).join('')}</g>` }), 'Cruise ship drifting under a starry night sky'));

/* ---------- 2. ships ---------- */
const moods = ['day', 'golden', 'tropical', 'sunset', 'arctic', 'day', 'arctic', 'tropical', 'golden', 'dusk'];
ships.forEach((s, i) => {
  const mood = moods[i];
  save(`ships/${s.id}.svg`, svg(800, 500, scene(800, 500, { mood, horizon: 320, seed: 50 + i,
    shipOpt: { x: 70, y: 196, s: 1.1, hull: s.palette[0], accent: s.palette[1], flip: i % 2 === 1 } }), `${s.name} cruise ship illustration`));
});

/* ---------- 3. destinations ---------- */
destinations.forEach((d) => save(`destinations/${d.id}.svg`, svg(800, 560, destScenes[d.id](800, 560), `${d.name} cruise destination scene`)));

/* ---------- 4. cabins ---------- */
function room(kind) {
  const w = 800, h = 560; const gold = kind === 'suite';
  let b = `<rect width="${w}" height="${h}" fill="${gold ? '#F3E9D6' : '#EEF2F6'}"/><rect y="${h * 0.72}" width="${w}" height="${h * 0.28}" fill="${gold ? '#B08D57' : '#9AA8B8'}"/>`;
  if (kind === 'inside') b += `<rect x="300" y="90" width="200" height="140" rx="6" fill="#fff" stroke="#C9A227" stroke-width="8"/><path d="M320 210 L380 150 L420 190 L450 160 L480 210Z" fill="#7EC8F0"/>`;
  if (kind === 'oceanview') b += `<circle cx="400" cy="170" r="90" fill="#CDEBFA" stroke="#5C6B7A" stroke-width="14"/><rect x="310" y="175" width="180" height="85" fill="#1E88C8" clip-path="circle(90px at 90px -5px)"/><path d="M318 190 H482" stroke="#fff" stroke-width="2" opacity=".6"/>`;
  if (kind === 'balcony' || kind === 'suite') {
    b += `<rect x="${gold ? 120 : 200}" y="50" width="${gold ? 560 : 400}" height="300" fill="#7EC8F0"/><rect x="${gold ? 120 : 200}" y="230" width="${gold ? 560 : 400}" height="120" fill="#1E88C8"/>`;
    b += `<path d="M${gold ? 120 : 200} 290 H${gold ? 680 : 600}" stroke="#E8EEF3" stroke-width="6"/>${[...Array(gold ? 12 : 9)].map((_, i) => `<path d="M${(gold ? 140 : 220) + i * 46} 290 V350" stroke="#E8EEF3" stroke-width="4"/>`).join('')}`;
    b += `<rect x="${gold ? 112 : 192}" y="44" width="${gold ? 576 : 416}" height="312" fill="none" stroke="#fff" stroke-width="14"/><path d="M400 44 V356" stroke="#fff" stroke-width="8"/>`;
  }
  // bed
  b += `<rect x="190" y="330" width="420" height="90" rx="12" fill="#fff"/><rect x="190" y="390" width="420" height="40" rx="8" fill="${gold ? '#7A2E3B' : '#0E5A8A'}"/>
  <rect x="210" y="300" width="120" height="44" rx="14" fill="#F7F9FC" stroke="#DDE3EA"/><rect x="470" y="300" width="120" height="44" rx="14" fill="#F7F9FC" stroke="#DDE3EA"/>
  <rect x="180" y="270" width="440" height="40" rx="8" fill="${gold ? '#6B4E3D' : '#5C6B7A'}"/>`;
  b += `<rect x="70" y="340" width="80" height="80" rx="6" fill="#C9A27E"/><path d="M110 340 V270" stroke="#5C6B7A" stroke-width="4"/><path d="M85 270 H135 L125 240 H95Z" fill="#FFE8A3"/>`;
  if (gold) b += `<rect x="640" y="350" width="140" height="70" rx="20" fill="#D4A84B"/><rect x="650" y="330" width="120" height="30" rx="12" fill="#E8C97A"/>`;
  return b;
}
cabins.forEach(([id, label]) => save(`cabins/${id}.svg`, svg(800, 560, room(id), `${label} interior illustration`)));

/* ---------- 5. onboard ---------- */
const ob = {
  deck: () => `${sky(800, 560, 'day', 260)}${clouds(800, 260, 3)}<rect y="330" width="800" height="230" fill="#D9B99B"/>${[...Array(12)].map((_, i) => `<path d="M0 ${340 + i * 18} H800" stroke="#B08D57" stroke-opacity=".4"/>`).join('')}
    ${[0, 1, 2, 3].map((i) => `<g transform="translate(${70 + i * 180} 400)"><path d="M0 40 L100 40 L130 0" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M0 40 L100 40 L130 0" stroke="#0E5A8A" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M10 40 v30 M90 40 v30" stroke="#5C6B7A" stroke-width="5"/></g>`).join('')}
    <path d="M600 330 V220" stroke="#5C6B7A" stroke-width="5"/><path d="M520 230 Q600 170 680 230Z" fill="#D4A84B"/><rect y="310" width="800" height="22" fill="#fff"/>`,
  dining: () => `<rect width="800" height="560" fill="#2B2440"/><rect y="380" width="800" height="180" fill="#5A3E36"/>
    ${[160, 400, 640].map((x) => `<g><path d="M${x} 0 V80" stroke="#D4A84B" stroke-width="3"/><path d="M${x - 50} 80 H${x + 50} L${x + 30} 120 H${x - 30}Z" fill="#E8C97A"/><circle cx="${x}" cy="130" r="18" fill="#FFF4C2" opacity=".8"/></g>`).join('')}
    ${[150, 400, 650].map((x) => `<g><ellipse cx="${x}" cy="400" rx="110" ry="26" fill="#fff"/><rect x="${x - 110}" y="400" width="220" height="40" fill="#F4F1EA"/><rect x="${x - 6}" y="355" width="12" height="40" fill="#D4A84B"/><circle cx="${x - 50}" cy="392" r="12" fill="#fff" stroke="#C9A227"/><circle cx="${x + 50}" cy="392" r="12" fill="#fff" stroke="#C9A227"/><rect x="${x - 140}" y="420" width="26" height="90" rx="6" fill="#7A2E3B"/><rect x="${x + 114}" y="420" width="26" height="90" rx="6" fill="#7A2E3B"/></g>`).join('')}
    <rect x="0" y="160" width="800" height="120" fill="#1D3557" opacity=".6"/><path d="M0 220 H800" stroke="#5DA9E9" stroke-opacity=".4" stroke-width="2"/>`,
  spa: () => `<rect width="800" height="560" fill="#E6F0EE"/><rect y="360" width="800" height="200" fill="#C7D9D3"/><rect x="80" y="60" width="640" height="240" rx="12" fill="#9CCFD8"/><rect x="80" y="190" width="640" height="110" fill="#3F8FB0"/>
    <ellipse cx="400" cy="420" rx="170" ry="38" fill="#F4F1EA"/><ellipse cx="380" cy="380" rx="60" ry="22" fill="#5C6B7A"/><ellipse cx="400" cy="352" rx="46" ry="18" fill="#7D8C99"/><ellipse cx="392" cy="330" rx="30" ry="13" fill="#9AA8B8"/>
    ${[200, 600].map((x) => `<rect x="${x - 14}" y="400" width="28" height="40" rx="4" fill="#fff"/><path d="M${x} 400 q-6 -14 0 -22 q6 8 0 22" fill="#F2994A"/>`).join('')}<path d="M520 470 q60 -50 120 0" stroke="#40916C" stroke-width="8" fill="none"/><ellipse cx="560" cy="452" rx="20" ry="8" fill="#52B788" transform="rotate(-30 560 452)"/>`,
  pool: () => `${sky(800, 560, 'tropical', 300)}${clouds(800, 300, 9)}<rect y="300" width="800" height="260" fill="#E8DCCB"/><path d="M90 360 H710 L680 520 H120Z" fill="#2EC4D6"/><path d="M90 360 H710 L680 520 H120Z" fill="none" stroke="#fff" stroke-width="10"/>
    ${[...Array(6)].map((_, i) => `<path d="M${140 + i * 90} ${400 + (i % 2) * 40} q20 -8 40 0" stroke="#fff" stroke-opacity=".7" stroke-width="3" fill="none"/>`).join('')}
    <path d="M700 120 C 560 140, 720 260, 600 360" stroke="#F28C38" stroke-width="26" fill="none" stroke-linecap="round"/><path d="M700 120 C 560 140, 720 260, 600 360" stroke="#FFD166" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M700 120 V330" stroke="#5C6B7A" stroke-width="8"/>`,
  theatre: () => `<rect width="800" height="560" fill="#120F1F"/><path d="M0 0 H800 V60 Q400 110 0 60Z" fill="#7A2E3B"/><path d="M0 0 Q80 280 40 560 H0Z" fill="#8E2C3E"/><path d="M800 0 Q720 280 760 560 H800Z" fill="#8E2C3E"/>
    <rect x="120" y="330" width="560" height="40" fill="#6B4E3D"/><path d="M260 0 L180 330 H420Z" fill="#FFF4C2" opacity=".18"/><path d="M540 0 L380 330 H620Z" fill="#FFF4C2" opacity=".18"/>
    <circle cx="320" cy="290" r="18" fill="#D4A84B"/><rect x="306" y="306" width="28" height="26" rx="6" fill="#D4A84B"/><circle cx="480" cy="288" r="18" fill="#5DA9E9"/><rect x="466" y="304" width="28" height="28" rx="6" fill="#5DA9E9"/>
    ${[...Array(3)].map((_, r) => [...Array(10)].map((__, c) => `<rect x="${110 + c * 60}" y="${410 + r * 46}" width="44" height="34" rx="8" fill="#7A2E3B" opacity="${0.9 - r * 0.15}"/>`).join('')).join('')}`,
  'kids-club': () => `<rect width="800" height="560" fill="#FFF7E6"/><rect y="420" width="800" height="140" fill="#9AD1D4"/>
    <rect x="80" y="300" width="90" height="120" fill="#F28C38"/><rect x="170" y="330" width="90" height="90" fill="#5DA9E9"/><rect x="120" y="230" width="90" height="70" fill="#F6D55C"/>
    <path d="M480 420 V200 H560 V420" fill="none" stroke="#5C6B7A" stroke-width="10"/><path d="M560 220 C640 260, 620 380, 720 420" stroke="#E85D75" stroke-width="30" fill="none" stroke-linecap="round"/>
    <circle cx="340" cy="390" r="30" fill="#52B788"/><circle cx="400" cy="400" r="20" fill="#E85D75"/><path d="M300 120 q50 -60 100 0 q50 -60 100 0" stroke="#5DA9E9" stroke-width="8" fill="none"/>`
};
onboard.forEach(([id, label]) => save(`onboard/${id}.svg`, svg(800, 560, ob[id](), `${label} illustration`)));

/* ---------- 6. cruise line logos ---------- */
cruiseLines.forEach((l) => {
  const initials = l.short.split(' ').map((p) => p[0]).join('').slice(0, 2);
  save(`cruise-lines/${l.id}.svg`, svg(320, 120, `<rect width="320" height="120" rx="16" fill="#fff"/>
  <circle cx="60" cy="60" r="38" fill="${l.color}"/><path d="M34 70 q26 14 52 0" stroke="#fff" stroke-width="4" fill="none"/><path d="M38 78 q22 10 44 0" stroke="#D4A84B" stroke-width="3" fill="none"/>
  <text x="60" y="62" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="24" font-weight="700" fill="#fff">${initials}</text>
  <text x="112" y="58" font-family="Georgia, 'Times New Roman', serif" font-size="22" font-weight="700" fill="#0B1F3A">${l.short}</text>
  <text x="112" y="84" font-family="Arial, Helvetica, sans-serif" font-size="13" letter-spacing="${l.tier.length > 8 ? 1 : 3}" fill="${l.color}">${l.tier.toUpperCase()} CRUISES</text>`, `${l.name} logo`));
});

/* ---------- 7. region maps ---------- */
function blob(cx, cy, r, seed) {
  const rnd = rng(seed); const n = 9; const pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const rr = r * (0.7 + rnd() * 0.5); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  let d = `M${pts[0][0].toFixed(0)} ${pts[0][1].toFixed(0)}`;
  for (let i = 0; i < n; i++) { const p = pts[(i + 1) % n], q = pts[i]; const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; d += ` Q${q[0].toFixed(0)} ${q[1].toFixed(0)} ${mx.toFixed(0)} ${my.toFixed(0)}`; }
  return d + 'Z';
}
destinations.forEach((d) => {
  let grid = ''; for (let x = 0; x <= 800; x += 80) grid += `<path d="M${x} 0V500" stroke="#fff" stroke-opacity=".12"/>`; for (let y = 0; y <= 500; y += 80) grid += `<path d="M0 ${y}H800" stroke="#fff" stroke-opacity=".12"/>`;
  let land = '';
  d.ports.forEach(([, , , x, y], i) => {
    const ang = (hash(d.id + i) % 360) * Math.PI / 180; const r = 55 + (hash(d.id) % 25);
    land += `<path d="${blob(x + Math.cos(ang) * r * 0.9, y + Math.sin(ang) * r * 0.9, r, hash(d.id) + i)}" fill="#E9DFC7" stroke="#CDBF9D" stroke-width="2"/>`;
  });
  save(`maps/${d.id}.svg`, svg(800, 500, `<defs>${lin('m', [[0, '#BFE3F7'], [1, '#8CC8EA']])}</defs><rect width="800" height="500" fill="url(#m)"/>${grid}${land}
  <g transform="translate(740 60)"><circle r="26" fill="#fff" opacity=".85"/><path d="M0 -20 L6 0 L0 20 L-6 0Z" fill="#0B1F3A"/><path d="M0 -20 L6 0 H-6Z" fill="#C0392B"/><text y="-30" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#0B1F3A">N</text></g>`, `Stylised map of the ${d.name} cruise region`));
});

/* ---------- 8. deck plans ---------- */
const decks = [
  ['deck-05', 'Deck 5 – Inside & Ocean View', ['#7FB3D5', '#5DADE2']], ['deck-08', 'Deck 8 – Balcony', ['#76D7C4', '#5DADE2']],
  ['deck-10', 'Deck 10 – Suites', ['#E8C97A', '#76D7C4']], ['deck-12', 'Deck 12 – Lido, Pool & Spa', ['#F5B7B1', '#2EC4D6']]
];
decks.forEach(([id, label, [c1, c2]], di) => {
  let cells = '';
  if (di < 3) {
    for (let i = 0; i < 26; i++) {
      const x = 140 + i * 28; cells += `<rect x="${x}" y="70" width="24" height="56" rx="2" fill="${i % 5 === 0 ? '#D5DBDB' : c1}"/><rect x="${x}" y="174" width="24" height="56" rx="2" fill="${i % 6 === 0 ? '#D5DBDB' : c2}"/>`;
    }
    cells += `<rect x="140" y="132" width="730" height="36" fill="#F4F6F7"/><rect x="460" y="70" width="60" height="160" fill="#AEB6BF"/><text x="490" y="155" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" fill="#0B1F3A">LIFTS</text>`;
  } else {
    cells += `<rect x="360" y="80" width="260" height="140" rx="40" fill="${c2}"/><text x="490" y="156" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" fill="#fff">POOL</text>
    <rect x="160" y="80" width="170" height="140" rx="10" fill="${c1}"/><text x="245" y="156" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" fill="#0B1F3A">SPA</text>
    <rect x="650" y="80" width="200" height="140" rx="10" fill="#E8C97A"/><text x="750" y="156" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" fill="#0B1F3A">BUFFET</text>`;
  }
  save(`deck-plans/${id}.svg`, svg(1000, 300, `<rect width="1000" height="300" fill="#F8FAFC"/>
  <path d="M60 150 Q60 50 140 44 H880 Q960 60 985 150 Q960 240 880 256 H140 Q60 250 60 150Z" fill="#fff" stroke="#0B1F3A" stroke-width="4"/>${cells}
  <text x="80" y="290" font-family="Arial,sans-serif" font-size="13" fill="#565E73">AFT</text><text x="930" y="290" font-family="Arial,sans-serif" font-size="13" fill="#565E73">FORWARD</text>`, `${label} deck plan`));
});

/* ---------- 9. offers & blogs ---------- */
const offerScenes = [['offer-early-bird', 'golden', 'mediterranean'], ['offer-family', 'tropical', 'caribbean'], ['offer-honeymoon', 'sunset', 'indian-coast'],
  ['offer-last-minute', 'day', 'southeast-asia'], ['offer-luxury', 'dusk', 'arabian-gulf'], ['offer-expedition', 'arctic', 'alaska']];
offerScenes.forEach(([id, mood], i) => save(`offers/${id}.svg`, svg(800, 450, scene(800, 450, { mood, horizon: 290, seed: 70 + i,
  land: i % 2 ? palm(110, 430, 0.9) : mountains(800, 290, ['#3D5A6C'], 70 + i, 90, mood === 'arctic'),
  shipOpt: { x: 330, y: 205, s: 0.7, flip: i % 2 === 0 } }), `Promotional cruise illustration: ${id.replace('offer-', '').replace('-', ' ')} offer`)));
const blogScenes = [['blog-first-cruise', 'day', 'First-time cruiser on deck'], ['blog-packing', 'golden', 'Cruise packing essentials'], ['blog-fjords', 'arctic', 'Norwegian fjord sailing'],
  ['blog-family', 'tropical', 'Family cruise holiday'], ['blog-food', 'sunset', 'Dining at sea at sunset'], ['blog-asia', 'tropical', 'Southeast Asia cruise route']];
blogScenes.forEach(([id, mood, label], i) => save(`blogs/${id}.svg`, svg(800, 500, scene(800, 500, { mood, horizon: 320, seed: 90 + i,
  land: i === 2 ? mountains(800, 320, ['#2F4F3A', '#355E3B'], 5, 220) : (i % 2 ? palm(680, 480, 1) : ''),
  shipOpt: { x: i % 2 ? 60 : 300, y: 215, s: 0.72, flip: i % 2 === 1 } }), label)));

/* ---------- 10. avatars ---------- */
const skin = ['#F1C27D', '#E0AC69', '#C68642', '#8D5524', '#FFDBAC', '#D9A066', '#B5835A', '#EAC086'];
const bgc = ['#D1E9FF', '#FDE2E4', '#E2F0CB', '#FFF1E6', '#E4D9FF', '#CDEBFA', '#FCE8C8', '#DDE3EA'];
const hair = ['#2B1B10', '#3B2A1A', '#0B0B0B', '#5A3825', '#8C6239', '#1C1C1C', '#4A3020', '#2E2E2E'];
for (let i = 0; i < 8; i++) {
  const longHair = i % 2 === 1;
  save(`avatars/avatar-${String(i + 1).padStart(2, '0')}.svg`, svg(120, 120, `<rect width="120" height="120" rx="60" fill="${bgc[i]}"/>
  ${longHair ? `<path d="M30 62 Q28 22 60 20 Q92 22 90 62 V92 H30Z" fill="${hair[i]}"/>` : ''}
  <path d="M22 120 Q24 84 60 82 Q96 84 98 120Z" fill="${['#0E5A8A', '#7A2E3B', '#1E4D5C', '#D4A84B'][i % 4]}"/>
  <rect x="52" y="66" width="16" height="20" fill="${skin[i]}"/><circle cx="60" cy="52" r="22" fill="${skin[i]}"/>
  ${longHair ? `<path d="M38 48 Q42 26 60 28 Q80 26 82 48 Q70 36 38 48Z" fill="${hair[i]}"/>` : `<path d="M37 50 Q36 26 60 26 Q84 26 83 50 Q78 36 60 38 Q42 36 37 50Z" fill="${hair[i]}"/>`}`, 'Guest avatar illustration'));
}

/* ---------- 11. payments ---------- */
const pay = [['visa', 'VISA', '#1A1F71', '#fff'], ['mastercard', 'MC', '#fff', '#0B1F3A'], ['amex', 'AMEX', '#2E77BC', '#fff'], ['rupay', 'RuPay', '#fff', '#0B1F3A'],
  ['diners', 'Diners', '#004A97', '#fff'], ['upi', 'UPI', '#fff', '#097939'], ['netbanking', 'BANK', '#0B1F3A', '#fff'], ['wallet', 'WALLET', '#5B3FA0', '#fff']];
pay.forEach(([id, txt, bg, fg]) => {
  let mark = `<text x="32" y="26" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-style="${id === 'visa' ? 'italic' : 'normal'}" font-size="${txt.length > 4 ? 11 : 14}" fill="${fg}">${txt}</text>`;
  if (id === 'mastercard') mark = `<circle cx="26" cy="20" r="10" fill="#EB001B"/><circle cx="38" cy="20" r="10" fill="#F79E1B" fill-opacity=".9"/>`;
  if (id === 'rupay') mark += `<path d="M48 12 l6 8 l-6 8" stroke="#F28C38" stroke-width="3" fill="none"/>`;
  save(`payments/${id}.svg`, svg(64, 40, `<rect x=".5" y=".5" width="63" height="39" rx="6" fill="${bg}" stroke="#D7DAE0"/>${mark}`, `${id} payment method`));
});
save('payments/secure-badge.svg', svg(160, 48, `<rect width="160" height="48" rx="10" fill="#E8F6EE"/><path d="M24 10 L36 15 V24 Q36 34 24 39 Q12 34 12 24 V15Z" fill="#1E874B"/><path d="M18 24 l4 4 l8 -8" stroke="#fff" stroke-width="2.5" fill="none"/>
<text x="46" y="22" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#0B1F3A">256-bit SSL</text><text x="46" y="37" font-family="Arial, sans-serif" font-size="11" fill="#1E874B">Secure checkout</text>`, 'Secure 256-bit SSL checkout badge'));

/* ---------- 12. brand ---------- */
save('brand/logo-cruises-mark.svg', svg(64, 64, `<rect width="64" height="64" rx="16" fill="#0B1F3A"/><path d="M14 38 H50 L45 48 H19Z" fill="#fff"/><path d="M20 38 V30 H42 L46 38Z" fill="#D4A84B"/><path d="M27 30 V24 H37 V30" fill="#fff"/><path d="M10 52 q11 -6 22 0 q11 6 22 0" stroke="#5DA9E9" stroke-width="3" fill="none"/>`, 'Cruises brand mark'));
save('brand/og-image.svg', svg(1200, 630, scene(1200, 630, { mood: 'sunset', horizon: 420, seed: 99, shipOpt: { x: 330, y: 290, s: 0.95 } }) +
  `<rect x="0" y="0" width="1200" height="120" fill="#0B1F3A" opacity=".55"/><text x="60" y="78" font-family="Georgia, serif" font-size="46" fill="#fff">Thomas Cook Cruises</text><text x="1140" y="78" text-anchor="end" font-family="Arial, sans-serif" font-size="24" fill="#E8C97A">Sail the world</text>`, 'Thomas Cook Cruises – sail the world'));

/* ---------- 13. icons (24px, stroke style matching existing common-img icons) ---------- */
const I = {
  anchor: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M5 12H3a9 9 0 0 0 18 0h-2M8 10h8"/>',
  ship: '<path d="M3 17l1.5 3.5h15L21 17H3zM5 17V12h14v5M8 12V8h8v4M11 8V4h2v4"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="17" rx="2"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  'map-pin': '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  sort: '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.3l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 0 1 12 3.1a8.4 8.4 0 0 1 9 8.4z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  'check-circle': '<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><path d="M22 4L12 14l-3-3"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  'chevron-down': '<path d="M6 9l6 6 6-6"/>', 'chevron-up': '<path d="M18 15l-6-6-6 6"/>',
  'chevron-left': '<path d="M15 18l-6-6 6-6"/>', 'chevron-right': '<path d="M9 18l6-6-6-6"/>',
  'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>', 'arrow-up': '<path d="M12 19V5M5 12l7-7 7 7"/>',
  wifi: '<path d="M5 12.6a10 10 0 0 1 14 0M1.4 9a15 15 0 0 1 21.2 0M8.5 16.1a5 5 0 0 1 7 0M12 20h.01"/>',
  drink: '<path d="M8 22h8M12 15v7M4 3h16l-8 12L4 3zM6.5 7h11"/>',
  dining: '<path d="M3 2v7c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2V2M6 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
  spa: '<path d="M12 22c5 0 9-3 9-8-3 0-6 1-9 4-3-3-6-4-9-4 0 5 4 8 9 8z"/><path d="M12 18c-2-3-2-7 0-11 2 4 2 8 0 11z"/>',
  pool: '<path d="M2 18c1.7 1.3 3.3 1.3 5 0s3.3-1.3 5 0 3.3 1.3 5 0 3.3-1.3 5 0M2 13c1.7 1.3 3.3 1.3 5 0s3.3-1.3 5 0 3.3 1.3 5 0 3.3-1.3 5 0M8 11V5a2 2 0 0 1 4 0M16 11V5a2 2 0 0 0-4 0M8 7h8"/>',
  theatre: '<path d="M2 4h20v4a10 10 0 0 1-20 0V4z"/><path d="M8 10h.01M16 10h.01M9 14a4 4 0 0 0 6 0"/>',
  fitness: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/>',
  kids: '<circle cx="12" cy="5" r="3"/><path d="M12 8v7M8 22l4-7 4 7M7 11h10"/>',
  casino: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.2"/><circle cx="16" cy="16" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="16" cy="8" r="1.2"/><circle cx="8" cy="16" r="1.2"/>',
  waterpark: '<path d="M4 20c4 0 4-14 12-14h4M2 20h20M16 6V3"/>',
  adults: '<circle cx="8" cy="6" r="3"/><circle cx="16" cy="6" r="3"/><path d="M4 21v-6a4 4 0 0 1 8 0v6M12 21v-6a4 4 0 0 1 8 0v6"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  'credit-card': '<rect x="1" y="4" width="22" height="16" rx="2"/><path d="M1 10h22"/>',
  wallet: '<path d="M20 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3v3a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V5"/>',
  bank: '<path d="M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-7 10 7H2z"/>',
  upi: '<path d="M4 12l6-8v16zM12 4l8 8-8 8"/>',
  tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>',
  gift: '<path d="M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  percent: '<path d="M19 5L5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 4 10 15 15 0 0 1-4 10 15 15 0 0 1-4-10 15 15 0 0 1 4-10z"/>',
  menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V3h6v3"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  compass: '<circle cx="12" cy="12" r="10"/><path d="M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
  sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
  plane: '<path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  ticket: '<path d="M2 9a3 3 0 0 0 0 6v3a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-3a3 3 0 0 0 0-6V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  headset: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/>',
  award: '<circle cx="12" cy="8" r="7"/><path d="M8.2 13.9L7 23l5-3 5 3-1.2-9.1"/>',
  bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
  map: '<path d="M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4zM8 2v16M16 6v16"/>',
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.8-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
  'thumbs-up': '<path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.3a2 2 0 0 0 2-1.7l1.4-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>',
  'bar-chart': '<path d="M12 20V10M18 20V4M6 20v-4"/>',
  rupee: '<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10"/>',
  play: '<path d="M7 4.5l12 7.5-12 7.5z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  star: 'FILL'
};
const iconColors = { '': '#0B1F3A', '-primary': '#0E5A8A', '-white': '#FFFFFF', '-gold': '#B8862B' };
Object.entries(I).forEach(([name, d]) => {
  Object.entries(iconColors).forEach(([suf, col]) => {
    let body;
    if (d === 'FILL') body = `<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" fill="${suf === '-white' ? '#fff' : '#F5B301'}"/>`;
    else body = `<g fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
    if (d === 'FILL' && suf !== '' && suf !== '-white') return;
    fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });
    const file = `icons/${name}${suf}.svg`;
    fs.writeFileSync(path.join(OUT, file), `<svg xmlns="${NS}" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`);
    written.push(file);
  });
});
fs.writeFileSync(path.join(OUT, 'icons', 'heart-fill.svg'), `<svg xmlns="${NS}" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.3l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.8z" fill="#E03E52"/></svg>`);
written.push('icons/heart-fill.svg');


// Validation state icons used as CSS backgrounds on form fields
[['alert', '-danger', '#C0392B'], ['check-circle', '-success', '#1E874B']].forEach(([n, suf, col]) => {
  fs.writeFileSync(path.join(OUT, 'icons', `${n}${suf}.svg`), `<svg xmlns="${NS}" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[n]}</g></svg>`);
  written.push(`icons/${n}${suf}.svg`);
});

/* ---------- 14. icon sprite (currentColor) – inlined into every page by tools/build.js ---------- */
const symbols = Object.entries(I).map(([name, d]) => d === 'FILL'
  ? `<symbol id="i-${name}" viewBox="0 0 24 24"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" fill="currentColor"/></symbol>`
  : `<symbol id="i-${name}" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</g></symbol>`);
symbols.push('<symbol id="i-heart-fill" viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.3l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.8z" fill="currentColor"/></symbol>');
fs.writeFileSync(path.join(OUT, 'icons', 'sprite.svg'), `<svg xmlns="${NS}" class="svg_sprite" aria-hidden="true" focusable="false">${symbols.join('')}</svg>`);
written.push('icons/sprite.svg');
fs.writeFileSync(path.join(__dirname, 'generated-images.txt'), written.sort().join('\n'));
console.log(`Generated ${written.length} images`);
