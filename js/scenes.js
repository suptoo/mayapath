// Storybook illustrations, drawn as layered SVG so they stay sharp on any screen.
// Each scene is a painted backdrop (sky, land, silhouettes) with gentle CSS motion
// classes: tw (twinkle), fl (float), sw (sway), wv (waves), fly (flight), fk (flame), fx (flash).

const W = 1600, H = 900;

// small seeded random so every scene looks the same each visit
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const defs = `<defs>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .07 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <radialGradient id="lamp"><stop offset="0" stop-color="#fff3c0"/><stop offset=".35" stop-color="#ffc24a" stop-opacity=".8"/><stop offset="1" stop-color="#ff8a1e" stop-opacity="0"/></radialGradient>
  <radialGradient id="moonGlow"><stop offset="0" stop-color="#fffbe8" stop-opacity=".55"/><stop offset="1" stop-color="#fffbe8" stop-opacity="0"/></radialGradient>
  <radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient>
  <linearGradient id="goldG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b8"/><stop offset=".5" stop-color="#f4c34d"/><stop offset="1" stop-color="#a8741c"/></linearGradient>
</defs>`;

const sky = (stops) => `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient><rect width="${W}" height="${H}" fill="url(#sky)"/>`;

function stars(seed, n, yMax = 520, color = '#fff') {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * yMax, s = r() * 2.2 + 0.6;
    out += `<circle class="tw" style="animation-delay:${(r() * 4).toFixed(2)}s" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(1)}" fill="${color}"/>`;
  }
  return out;
}

// fireflies / magic motes drifting upward
function motes(seed, n, color = '#ffe27a', area = [0, 300, W, 880]) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = area[0] + r() * (area[2] - area[0]), y = area[1] + r() * (area[3] - area[1]);
    out += `<circle class="mote" style="animation-delay:${(r() * 6).toFixed(2)}s;animation-duration:${(5 + r() * 5).toFixed(1)}s" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(r() * 3 + 1.5).toFixed(1)}" fill="${color}" filter="url(#glow)"/>`;
  }
  return out;
}

// a jagged ridge across the screen
function ridge(seed, base, amp, color, step = 70, opacity = 1) {
  const r = rng(seed);
  let d = `M0 ${H} L0 ${base}`;
  for (let x = 0; x <= W + step; x += step) d += ` L${x} ${(base - r() * amp).toFixed(0)}`;
  return `<path d="${d} L${W} ${H}Z" fill="${color}" opacity="${opacity}"/>`;
}
function hills(seed, base, amp, color, opacity = 1) {
  const r = rng(seed);
  let d = `M0 ${H} L0 ${base}`;
  for (let x = 0; x <= W; x += 200) d += ` Q${x + 100} ${(base - amp * (0.4 + r())).toFixed(0)} ${x + 200} ${(base - r() * amp * 0.3).toFixed(0)}`;
  return `<path d="${d} L${W} ${H}Z" fill="${color}" opacity="${opacity}"/>`;
}

// palace with onion domes and lit windows
function palace(x, y, s, color = '#0b0820', lit = '#ffc65a') {
  const dome = (cx, w, h) => `<path d="M${cx - w} ${-h * 0.2} Q${cx - w} ${-h * 0.75} ${cx} ${-h} Q${cx + w} ${-h * 0.75} ${cx + w} ${-h * 0.2}Z"/><rect x="${cx - 2}" y="${-h - 28}" width="4" height="30"/>`;
  const win = (wx, wy) => `<path class="fk" d="M${wx - 7} ${wy} v-16 q7 -10 14 0 v16z" fill="${lit}" filter="url(#glow)"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="${color}">
    <rect x="-260" y="-150" width="520" height="150"/>
    <rect x="-300" y="-230" width="60" height="230"/><rect x="240" y="-230" width="60" height="230"/>
    <g transform="translate(0 -150)">${dome(0, 120, 190)}</g>
    <g transform="translate(-270 -230)">${dome(0, 34, 70)}</g><g transform="translate(270 -230)">${dome(0, 34, 70)}</g>
    <rect x="-180" y="-230" width="90" height="80"/><rect x="90" y="-230" width="90" height="80"/>
    <g transform="translate(-135 -230)">${dome(0, 45, 80)}</g><g transform="translate(135 -230)">${dome(0, 45, 80)}</g>
    <path d="M-40 0 v-70 q40 -50 80 0 v70z" fill="#000"/>
    ${[-210, -150, -90, 90, 150, 210].map((wx) => win(wx, -70)).join('')}
    ${[-150, -120, 120, 150].map((wx) => win(wx, -165)).join('')}
    ${win(-270, -150)}${win(270, -150)}${win(0, -210)}
  </g>`;
}

// Expressive storybook figures with sculpted facial profiles, flowing hair, drapery & warm rim light
function person(x, y, s, kind = 'prince', color = '#07050f', flip = false) {
  let body = '';
  if (kind === 'prince') body = `
    <path class="cape" d="M-14 -144 C-56 -112 -74 -52 -86 0 C-58 -10 -34 -6 -10 -12 Z" fill="#8c1226"/>
    <path class="cape" d="M-14 -144 C-48 -110 -66 -50 -78 -2" stroke="#f4c34d" stroke-width="2" fill="none" opacity=".55"/>
    <!-- sculpted head, noble profile & flowing locks -->
    <path d="M-13 -168 C-22 -166 -25 -152 -20 -142 C-16 -140 -10 -142 -7 -144 L-6 -136 L7 -136 L6 -145 C12 -145 16 -148 16 -153 C16 -156 18 -157 19 -159 C17 -161 15 -162 15 -165 C15 -172 6 -177 -4 -176 Z"/>
    <path d="M-14 -172 C-24 -165 -26 -148 -18 -138 C-23 -144 -20 -156 -12 -160 Z" fill="#18101c"/>
    <!-- royal mukut crown -->
    <path d="M-14 -173 L-11 -187 L-5 -178 L1 -192 L6 -178 L12 -186 L14 -172 Z" fill="url(#goldG)"/>
    <!-- royal angrakha tunic, pauldrons & dhoti -->
    <path d="M-21 -138 C-14 -143 12 -143 19 -138 L24 -84 L16 -66 L-18 -66 L-24 -88 Z"/>
    <ellipse cx="-19" cy="-134" rx="8" ry="5" fill="url(#goldG)" opacity=".75"/>
    <path d="M-18 -68 L17 -68 L22 0 L8 0 L2 -48 L-4 0 L-18 0 Z"/>
    <path d="M-2 -68 L6 -16 L-4 -12 Z" fill="#b8162c" opacity=".8"/>
    <!-- raised arm & gleaming talwar sword -->
    <path d="M14 -134 L46 -176 L58 -196 L64 -191 L50 -168 L20 -124 Z"/>
    <path d="M52 -196 L68 -188" stroke="url(#goldG)" stroke-width="5" stroke-linecap="round"/>
    <path class="blade" d="M58 -196 C78 -238 102 -282 126 -324 C129 -320 124 -304 114 -282 L64 -192 Z" fill="url(#goldG)" filter="url(#glow)"/>`;
  if (kind === 'princess') body = `
    <!-- flowing cascade of dark hair & veil -->
    <path class="cape" d="M6 -166 C34 -146 58 -92 74 -12 L34 -18 C26 -68 16 -112 4 -140 Z" fill="#b8143a"/>
    <path d="M-4 -172 C14 -174 24 -154 22 -124 C20 -98 26 -72 20 -52 C10 -66 8 -102 6 -136 Z" fill="#140a18"/>
    <!-- graceful female profile & tiara mukut -->
    <path d="M-15 -158 C-17 -161 -14 -163 -13 -166 C-12 -172 -3 -176 6 -174 C14 -172 16 -160 10 -148 L7 -137 L-4 -137 L-4 -145 C-10 -145 -14 -149 -13 -154 C-15 -155 -15 -157 -15 -158 Z"/>
    <path d="M-9 -173 L-5 -185 L0 -177 L5 -183 L9 -172 Z" fill="url(#goldG)"/>
    <!-- draped banarasi sari silhouette with gold border -->
    <path d="M-12 -138 C-4 -141 8 -141 13 -136 L17 -96 L38 0 L-36 0 L-17 -96 Z"/>
    <path d="M-35 -4 L37 -4 L38 0 L-36 0 Z" fill="url(#goldG)" opacity=".75"/>`;
  if (kind === 'old') body = `
    <!-- dignified bowed posture, silver bun & glowing kadam staff -->
    <circle cx="14" cy="-152" r="9" fill="#cfc9dc" opacity=".45"/>
    <path d="M-12 -152 C-14 -155 -11 -158 -10 -162 C-8 -168 2 -170 9 -166 C15 -162 14 -148 7 -140 L5 -133 L-5 -133 L-5 -140 C-10 -141 -12 -146 -12 -152 Z"/>
    <path d="M-12 -134 C-2 -140 14 -136 20 -122 L30 0 L-32 0 L-18 -98 Z"/>
    <path d="M-14 -126 L-34 -94 L-28 -88 L-10 -114 Z"/>
    <path d="M-32 -122 L-44 0" stroke="${color}" stroke-width="6" stroke-linecap="round" fill="none"/>
    <circle cx="-32" cy="-126" r="7" fill="#ffd25a" filter="url(#glow)"/>`;
  if (kind === 'youth') body = `
    <path d="M-12 -168 C-20 -165 -22 -152 -16 -143 L-6 -143 L-5 -136 L6 -136 L5 -144 C11 -144 15 -148 15 -154 C17 -156 17 -158 15 -161 C14 -169 5 -175 -5 -174 Z"/>
    <path d="M-18 -137 C-10 -141 10 -141 17 -137 L21 -68 L-20 -68 Z"/>
    <path d="M-17 -69 L16 -69 L18 0 L5 0 L0 -48 L-5 0 L-17 0 Z"/>
    <path d="M15 -132 L38 -94 L31 -89 L11 -120 Z"/>`;
  if (kind === 'pirate') body = `
    <!-- captain tricorn hat, beard & cutlass -->
    <path d="M-32 -172 C-12 -192 16 -192 34 -172 C12 -166 -12 -166 -32 -172 Z"/>
    <path d="M-14 -170 H14 V-142 C14 -126 -14 -126 -14 -142 Z"/>
    <path d="M-23 -138 C-12 -143 12 -143 23 -138 L28 -68 L-28 -68 Z"/>
    <path d="M-22 -69 H22 L20 0 H7 L1 -48 L-5 0 H-20 Z"/>
    <path d="M-21 -132 L-58 -148 L-82 -164 L-78 -154 L-56 -138 L-20 -120 Z"/>`;
  return `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})" fill="${color}">${body}</g>`;
}

// Graceful luminous fairy with gossamer wings, flowing dress & stardust aura
function fairy(x, y, s, delay = 0) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="fly" style="animation-delay:${delay}s">
    <path d="M-3 -6 C-22 -28 -44 -20 -36 -4 C-30 6 -12 4 -3 -2 Z" fill="#c8f6ff" opacity=".58"/>
    <path d="M3 -6 C22 -28 44 -20 36 -4 C30 6 12 4 3 -2 Z" fill="#c8f6ff" opacity=".58"/>
    <path d="M-2 -1 C-18 4 -28 18 -18 22 C-10 24 -4 12 -2 2 Z" fill="#e6b8ff" opacity=".48"/>
    <path d="M2 -1 C18 4 28 18 18 22 C10 24 4 12 2 2 Z" fill="#e6b8ff" opacity=".48"/>
    <circle cy="-12" r="5.5" fill="#fff8f4" filter="url(#glow)"/>
    <path d="M-4 -6 C-2 -8 2 -8 4 -6 L11 26 C4 22 -4 22 -11 26 Z" fill="#f0fbff" filter="url(#glow)"/>
  </g></g>`;
}

function waves(y, color, amp = 14, cls = 'wv', delay = 0, opacity = 1) {
  let d = `M-200 ${y}`;
  for (let x = -200; x <= W + 400; x += 100) d += ` q25 ${-amp} 50 0 t50 0`;
  return `<path class="${cls}" style="animation-delay:${delay}s" d="${d} V${H} H-200Z" fill="${color}" opacity="${opacity}"/>`;
}

function diya(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><circle cy="-22" r="40" fill="url(#lamp)" class="fk"/>
    <path d="M-20 0 q20 16 40 0 l-6 -8 h-28z" fill="#9b4a12"/><path class="fk" d="M0 -30 q8 12 0 22 q-8 -10 0 -22z" fill="#fff0a0"/></g>`;
}

function kadam(x, y, s) {
  const r = rng(77);
  let balls = '';
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 230;
    balls += `<circle class="tw" style="animation-delay:${(r() * 3).toFixed(2)}s" cx="${(Math.cos(a) * d * 1.3).toFixed(0)}" cy="${(-330 + Math.sin(a) * d * 0.7).toFixed(0)}" r="${(9 + r() * 6).toFixed(0)}" fill="#ffd34d" filter="url(#glow)"/>`;
  }
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-40 0 q20 -120 10 -260 h60 q-10 140 10 260z" fill="#120a14"/>
    <path d="M-10 -200 q-90 -40 -150 -120 M30 -210 q90 -50 140 -130" stroke="#120a14" stroke-width="22" fill="none"/>
    <g class="sw"><ellipse cy="-330" rx="320" ry="170" fill="#0e2418"/><ellipse cx="-120" cy="-380" rx="170" ry="110" fill="#123020"/><ellipse cx="140" cy="-360" rx="180" ry="110" fill="#10291b"/>${balls}</g>
  </g>`;
}

function palm(x, y, s, color = '#06100c') {
  const leaf = (a) => `<path d="M0 0 q60 -30 130 10 q-70 -10 -130 -2z" transform="rotate(${a})"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="${color}"><path d="M-8 0 q-10 -150 30 -300 l10 4 q-34 150 -24 296z"/>
    <g transform="translate(24 -300)"><g class="sw">${[-170, -130, -60, -20, 20, 200, 160].map(leaf).join('')}</g></g></g>`;
}

function ship(x, y, s, color = '#0a0710', flag = '#7a1022', sails = '#e8dcc0') {
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="bob">
    <path d="M-220 0 h440 l-60 70 h-320z" fill="${color}"/><path d="M-230 -6 h460 v10 h-460z" fill="#2a1a10"/>
    <rect x="-6" y="-300" width="10" height="300" fill="${color}"/><rect x="-126" y="-220" width="8" height="220" fill="${color}"/>
    <path d="M6 -290 q110 60 0 250z" fill="${sails}" opacity=".92"/><path d="M-116 -210 q80 50 0 180z" fill="${sails}" opacity=".85"/>
    <path class="flag" d="M4 -300 h50 l-10 12 10 12 h-50z" fill="${flag}"/>
  </g></g>`;
}

function stoneDoor(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-170 0 v-260 q170 -150 340 0 v260z" fill="#2a2234" stroke="#6b5a7a" stroke-width="8"/>
    <path d="M-120 0 v-230 q120 -110 240 0 v230z" fill="#151020"/>
    <line x1="0" y1="-330" x2="0" y2="0" stroke="#3b3048" stroke-width="6"/>
    <circle cx="0" cy="-200" r="46" fill="none" stroke="#f4c34d" stroke-width="5" filter="url(#glow)" class="tw"/>
    <path d="M0 -236 l10 26 28 0 -22 16 8 28 -24 -16 -24 16 8 -28 -22 -16 28 0z" fill="#f4c34d" opacity=".85" filter="url(#glow)"/>
    ${[-90, -60, -30, 30, 60, 90].map((dx) => `<rect x="${dx - 9}" y="-110" width="18" height="70" rx="4" fill="#2a2234"/>`).join('')}
  </g>`;
}

function torch(x, y) {
  return `<g transform="translate(${x} ${y})"><rect x="-5" y="0" width="10" height="70" fill="#3a2410"/><circle cy="-6" r="60" fill="url(#lamp)" class="fk"/>
    <path class="fk" d="M0 -40 q22 26 0 40 q-22 -14 0 -40z" fill="#ffb12e"/></g>`;
}

function lightning(x, delay = 0) {
  return `<path class="fx" style="animation-delay:${delay}s" d="M${x} 0 l-40 160 h40 l-60 190 l120 -230 h-46 l40 -120z" fill="#eaf6ff" filter="url(#glow)"/>`;
}

function bangle(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})" filter="url(#glow)">
    <path d="M-60 0 a60 24 0 0 1 100 -14" stroke="#d81e3c" stroke-width="10" fill="none"/>
    <path d="M-60 0 a60 24 0 0 1 100 -14" stroke="#f4c34d" stroke-width="3" stroke-dasharray="8 10" fill="none"/>
    <path d="M70 18 a60 24 0 0 1 -80 10" stroke="#d81e3c" stroke-width="10" fill="none"/>
  </g>`;
}

const vignette = `<rect width="${W}" height="${H}" fill="url(#vig)"/><rect width="${W}" height="${H}" filter="url(#grain)" opacity=".9"/>`;

// ------------------------------------------------------------------ the scenes
const SCENES = {
  // new-moon night: fairies carry the sleeping princess out of the palace
  amabasya: () => sky([[0, '#05030f'], [0.55, '#1a0b3a'], [1, '#3b1452']]) + stars(1, 160) +
    `<circle cx="1260" cy="160" r="70" fill="#0a0618" stroke="#5a4a8a" stroke-width="2"/><circle cx="1260" cy="160" r="160" fill="url(#moonGlow)" opacity=".25"/>` +
    ridge(3, 700, 120, '#140a26') + palace(560, 760, 1.05) + hills(4, 800, 60, '#09051a') +
    `<g class="drift"><path d="M720 520 q240 -160 560 -330" stroke="#c8f6ff" stroke-width="3" fill="none" opacity=".35" stroke-dasharray="4 14" filter="url(#glow)"/>
      <g transform="translate(1000 330) rotate(-26)"><path d="M-70 0 q70 -26 140 0 q-70 20 -140 0z" fill="#fff6f0" opacity=".9" filter="url(#glow)"/><circle cx="-74" cy="-4" r="12" fill="#fff6f0"/></g></g>` +
    fairy(930, 300, 1.2, 0) + fairy(1080, 350, 1, 0.6) + fairy(1040, 260, 0.9, 1.1) + fairy(1180, 220, 0.8, 0.3) + fairy(860, 380, 0.7, 0.9) +
    motes(5, 30, '#c8f6ff', [600, 150, 1400, 600]) + vignette,

  // the empty chamber at dawn: broken bangle and an old map
  chamber: () => `<rect width="${W}" height="${H}" fill="#1a0f22"/>` +
    `<path d="M560 120 h480 v460 h-480z" fill="#3b2a52"/><path d="M600 580 v-360 q200 -170 400 0 v360z" fill="#f6b46a"/>` +
    `<linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9b5a"/><stop offset="1" stop-color="#ffd89a"/></linearGradient><path d="M620 580 v-350 q180 -150 360 0 v350z" fill="url(#dawn)"/>` +
    `<path d="M620 580 v-120 q90 -40 180 10 q90 -60 180 -10 v120z" fill="#c4624a" opacity=".6"/><line x1="800" y1="90" x2="800" y2="580" stroke="#2a1a3a" stroke-width="14"/><line x1="620" y1="380" x2="980" y2="380" stroke="#2a1a3a" stroke-width="10"/>` +
    `<path d="M600 580 L200 ${H} H1400 L1000 580z" fill="#ffcf8a" opacity=".18"/>` +
    `<path d="M0 640 h${W} v260 h-${W}z" fill="#2a1a2a"/>` +
    `<g><path d="M80 640 v-330 h40 v330z M500 640 v-330 h40 v330z" fill="#3a1f2a"/><path d="M60 310 q250 -90 500 0z" fill="#7a1022"/><path d="M120 330 q60 140 0 300 M520 330 q-60 140 0 300" stroke="#b0143a" stroke-width="26" fill="none" opacity=".8"/>
      <path d="M100 560 h440 v80 h-440z" fill="#4a2a3a"/><path d="M110 560 q220 -40 420 0z" fill="#efe2d0" opacity=".7"/></g>` +
    bangle(840, 760, 1.4) +
    `<g transform="translate(1180 770) rotate(-8)"><rect x="-150" y="-50" width="300" height="100" rx="6" fill="#d9bf8a"/><circle cx="-150" r="50" fill="#b89a62"/><circle cx="150" r="50" fill="#b89a62"/>
      <path d="M-110 -10 q60 -30 110 10 t110 -10" stroke="#7a1022" stroke-width="5" fill="none" stroke-dasharray="10 8"/><path d="M90 -20 l14 14 m0 -14 l-14 14" stroke="#7a1022" stroke-width="5"/></g>` +
    diya(1440, 640, 1.4) + motes(8, 14, '#ffd89a', [600, 200, 1000, 600]) + vignette,

  // the old map: the whole journey in one picture
  map: () => `<rect width="${W}" height="${H}" fill="#2a1a0e"/>` +
    `<path d="M70 60 q400 -30 730 0 t730 0 q40 400 0 780 q-380 30 -730 0 t-730 0 q-40 -400 0 -780z" fill="#e6cf9c"/>` +
    `<path d="M70 60 q400 -30 730 0 t730 0 q40 400 0 780 q-380 30 -730 0 t-730 0 q-40 -400 0 -780z" fill="none" stroke="#8a5a20" stroke-width="6"/>` +
    `<path d="M110 100 h1380 v700 h-1380z" fill="none" stroke="#8a5a20" stroke-width="2" stroke-dasharray="2 8"/>` +
    // sea in the middle
    `<path d="M520 140 q160 -40 360 20 q120 60 100 260 q-20 220 -170 300 q-200 60 -320 -60 q-100 -160 -40 -320 q20 -150 70 -200z" fill="#9fc0b4" opacity=".7"/>` +
    [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${600 + (i % 3) * 110} ${280 + Math.floor(i / 3) * 160} q15 -12 30 0 t30 0 t30 0" stroke="#4a7a80" stroke-width="4" fill="none"/>`).join('') +
    // mountains for patalpuri
    [0, 1, 2].map((i) => `<path d="M${170 + i * 90} 560 l60 -130 60 130z" fill="#a07a48" stroke="#5a3a18" stroke-width="4"/>`).join('') +
    // island
    `<ellipse cx="1110" cy="560" rx="110" ry="50" fill="#c8b070" stroke="#5a3a18" stroke-width="4"/>` + palm(1100, 550, 0.25, '#4a5a2a') +
    // mayapuri palace
    palace(1330, 330, 0.28, '#6a3a5a', '#ffd34d') +
    // route
    `<path class="route" d="M260 640 Q330 720 470 640 T780 470 T1080 560 T1330 360" stroke="#a01630" stroke-width="7" fill="none" stroke-dasharray="16 12" stroke-linecap="round"/>` +
    `<path d="M1300 320 l30 40 30 -40" stroke="#a01630" stroke-width="7" fill="none"/>` +
    // compass
    `<g transform="translate(250 230)"><circle r="70" fill="none" stroke="#5a3a18" stroke-width="4"/><path d="M0 -90 l16 90 -16 90 -16 -90z" fill="#7a1022"/><path d="M-90 0 l90 -14 90 14 -90 14z" fill="#5a3a18"/><circle r="10" fill="#e6cf9c" stroke="#5a3a18" stroke-width="4"/></g>` +
    ship(780, 470, 0.22, '#5a3a18', '#7a1022', '#f4ead0') + vignette,

  // the oath on the cliff at first light
  oath: () => sky([[0, '#2a1048'], [0.45, '#b2385a'], [0.75, '#ff9a4a'], [1, '#ffd27a']]) +
    `<circle cx="1050" cy="640" r="150" fill="#fff0b0" filter="url(#glow)"/><circle cx="1050" cy="640" r="420" fill="url(#moonGlow)"/>` + stars(9, 40, 260) +
    ridge(10, 700, 90, '#6a2a4a', 80, 0.8) + ridge(11, 760, 70, '#3a1530') +
    `<path d="M0 ${H} V650 Q250 600 420 640 L520 ${H}z" fill="#14081a"/>` +
    person(300, 640, 1.25, 'prince') +
    `<g class="birds">${[0, 1, 2, 3].map((i) => `<path d="M${1200 + i * 60} ${180 + (i % 2) * 40} q12 -12 24 0 q12 -12 24 0" stroke="#2a1030" stroke-width="4" fill="none"/>`).join('')}</g>` + vignette,

  // the stone door of Patalpuri
  patal: () => sky([[0, '#05040c'], [1, '#1c1230']]) + stars(12, 70, 300, '#c9b8ff') +
    ridge(13, 520, 220, '#1a1428') + `<path d="M380 ${H} L560 260 Q800 120 1040 260 L1220 ${H}z" fill="#241c34"/>` +
    stoneDoor(800, 760, 1.25) + torch(520, 600) + torch(1080, 600) +
    `<path d="M0 ${H} V780 Q800 720 1600 780 V${H}z" fill="#0d0a16"/>` + person(800, 860, 0.62, 'prince', '#040208') +
    motes(14, 18, '#ffb12e', [450, 400, 1150, 800]) + vignette,

  // the golden wand on its pedestal
  wand: () => `<rect width="${W}" height="${H}" fill="#0c0718"/>` +
    `<g opacity=".5">${Array.from({ length: 16 }, (_, i) => `<path class="ray" style="animation-delay:${i * 0.2}s" d="M800 460 L${800 + Math.cos(i / 16 * 6.283) * 1200} ${460 + Math.sin(i / 16 * 6.283) * 1200} L${800 + Math.cos((i + 0.4) / 16 * 6.283) * 1200} ${460 + Math.sin((i + 0.4) / 16 * 6.283) * 1200}z" fill="#f4c34d" opacity=".25"/>`).join('')}</g>` +
    `<circle cx="800" cy="460" r="260" fill="url(#lamp)" opacity=".7"/>` +
    `<path d="M640 900 l40 -240 h240 l40 240z" fill="#2a2038"/><rect x="620" y="640" width="360" height="30" fill="#3b3050"/>` +
    `<g class="fl"><rect x="790" y="300" width="20" height="300" rx="10" fill="url(#goldG)" filter="url(#glow)" transform="rotate(12 800 450)"/><circle cx="770" cy="300" r="24" fill="#fff6c8" filter="url(#glow)"/></g>` +
    motes(15, 40, '#ffe27a', [500, 200, 1100, 700]) + vignette,

  // the stormy sea and the pirate ship
  sea: () => sky([[0, '#0a0e1a'], [0.6, '#22304a'], [1, '#3a4a5a']]) +
    `<g class="cloud"><ellipse cx="300" cy="120" rx="380" ry="90" fill="#121a2a"/><ellipse cx="1200" cy="90" rx="480" ry="110" fill="#0e1422"/></g>` +
    lightning(1180, 0.5) + lightning(420, 2.6) +
    waves(560, '#1a2a3e', 18, 'wv', 0) + ship(1240, 560, 0.55, '#06040a', '#0a0a0a', '#9a8e7a') +
    waves(620, '#16263a', 22, 'wv', -1.5) + ship(520, 660, 0.95, '#1a0e08', '#b0143a') +
    waves(720, '#0e1a2a', 26, 'wv', -3) + waves(800, '#0a1220', 30, 'wv', -0.8) +
    `<g class="croc"><path d="M200 820 q60 -30 160 -10 l60 -10 -40 20 40 10 -60 -6 q-100 20 -160 -4z" fill="#1e3a20"/><circle cx="330" cy="806" r="5" fill="#ffd34d"/></g>` +
    `<g class="rain">${Array.from({ length: 60 }, (_, i) => `<line x1="${(i * 61) % W}" y1="${(i * 97) % 500}" x2="${(i * 61) % W - 20}" y2="${(i * 97) % 500 + 60}" stroke="#9ab" stroke-width="2" opacity=".35"/>`).join('')}</g>` + vignette,

  // Jhantua island at sunset, Oporup waiting on the shore
  jhantua: () => sky([[0, '#2a0f3a'], [0.5, '#c44a4a'], [0.8, '#ffb35a'], [1, '#ffe0a0']]) +
    `<circle cx="1180" cy="560" r="120" fill="#fff0b0" filter="url(#glow)"/>` +
    waves(600, '#a0405a', 6, 'wv', 0, 0.8) + waves(640, '#6a2a4a', 8, 'wv', -1) +
    `<path d="M0 ${H} V700 Q400 620 900 700 T1600 720 V${H}z" fill="#1a0a14"/>` +
    palm(160, 720, 1.1, '#0f0610') + palm(330, 700, 0.8, '#0f0610') + palm(1460, 740, 1.2, '#0f0610') +
    person(820, 740, 0.9, 'youth', '#0f0610', true) + person(620, 760, 0.95, 'prince', '#0f0610') +
    `<g class="birds">${[0, 1, 2].map((i) => `<path d="M${980 + i * 70} ${230 + (i % 2) * 30} q12 -12 24 0 q12 -12 24 0" stroke="#3a1030" stroke-width="4" fill="none"/>`).join('')}</g>` + vignette,

  // Mayapuri: the fairy realm of glowing flowers
  mayapuri: () => sky([[0, '#06021a'], [0.5, '#2a0a4a'], [1, '#5a1a6a']]) + stars(16, 120) +
    `<circle cx="300" cy="170" r="80" fill="#f2e6ff" filter="url(#glow)"/><circle cx="300" cy="170" r="220" fill="url(#moonGlow)"/>` +
    palace(1100, 600, 0.75, '#1a0830', '#c8f6ff') + hills(17, 700, 120, '#14062a') + hills(18, 790, 80, '#0c0420') +
    Array.from({ length: 12 }, (_, i) => `<g transform="translate(${80 + i * 135} ${820 - (i % 3) * 20})"><path d="M0 0 q-20 -30 0 -60 q20 30 0 60z" fill="#ff7ad8" opacity=".85" filter="url(#glow)" class="tw" style="animation-delay:${i * 0.3}s"/></g>`).join('') +
    fairy(600, 380, 1, 0) + fairy(820, 300, 0.8, 0.5) + fairy(1400, 420, 0.9, 1.2) + motes(19, 40, '#e0a8ff') + vignette,

  // the kadam tree under the moon where Maya Buri waits
  kadam: () => sky([[0, '#040a14'], [0.6, '#10243a'], [1, '#1e3a48']]) + stars(20, 90) +
    `<circle cx="1300" cy="150" r="74" fill="#fffbe8" filter="url(#glow)"/><circle cx="1300" cy="150" r="260" fill="url(#moonGlow)"/>` +
    hills(21, 760, 90, '#0a1a22') + kadam(760, 780, 1.1) +
    `<path d="M0 ${H} V780 Q800 740 1600 790 V${H}z" fill="#06120f"/>` +
    person(930, 800, 0.85, 'old', '#03080a', true) + person(560, 810, 0.9, 'prince', '#03080a') +
    motes(22, 34, '#d9ff7a', [100, 300, 1500, 860]) + vignette,

  // the final battle: Kalo Dari's men surround the courtyard
  battle: () => sky([[0, '#140408'], [0.6, '#4a0e1a'], [1, '#8a2a1a']]) +
    `<circle cx="800" cy="520" r="300" fill="url(#lamp)" opacity=".35"/>` + palace(800, 640, 0.9, '#1a0610', '#ff6a3a') +
    `<path d="M0 ${H} V680 H${W} V${H}z" fill="#0c0306"/>` +
    person(800, 820, 1, 'prince', '#000') + person(400, 830, 0.95, 'pirate', '#000', false) + person(1200, 830, 1.05, 'pirate', '#000', true) +
    person(230, 840, 0.8, 'pirate', '#000') + person(1380, 840, 0.8, 'pirate', '#000', true) +
    motes(23, 30, '#ff7a3a', [0, 400, W, 880]) + vignette,

  // the festival of lights back home
  utsob: () => sky([[0, '#0a0620'], [0.6, '#2a1050'], [1, '#5a2050']]) + stars(24, 80, 400) +
    [[300, 180, '#ff6a8a'], [1250, 140, '#ffd34d'], [800, 90, '#7ad8ff']].map(([x, y, c], i) => `<g transform="translate(${x} ${y})"><g class="burst" style="animation-delay:${i * 0.9}s">${Array.from({ length: 14 }, (_, k) => `<line x1="0" y1="0" x2="${Math.cos(k / 14 * 6.283) * 90}" y2="${Math.sin(k / 14 * 6.283) * 90}" stroke="${c}" stroke-width="4" stroke-linecap="round" filter="url(#glow)"/>`).join('')}</g></g>`).join('') +
    palace(800, 720, 0.95, '#14082a', '#ffcf5a') +
    `<path d="M0 ${H} V720 H${W} V${H}z" fill="#0c0618"/>` +
    Array.from({ length: 14 }, (_, i) => diya(60 + i * 115, 760 + (i % 2) * 14, 0.9)).join('') +
    Array.from({ length: 8 }, (_, i) => `<g class="lantern" style="animation-delay:${i * 0.8}s"><ellipse cx="${150 + i * 190}" cy="${520 - (i % 3) * 60}" rx="16" ry="22" fill="#ffb34a" filter="url(#glow)"/></g>`).join('') +
    person(720, 860, 0.85, 'prince', '#05020a') + person(860, 860, 0.85, 'princess', '#05020a', true) + vignette,
};

const cache = {};
export function sceneSVG(name) {
  if (!SCENES[name]) name = 'amabasya';
  // each scene has its own sky gradient, so give it a unique id (several SVGs can share the page)
  const body = SCENES[name]().replaceAll('id="sky"', `id="sky-${name}"`).replaceAll('url(#sky)', `url(#sky-${name})`);
  return (cache[name] ||= `<svg class="scene-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${defs}${body}</svg>`);
}
export const SCENE_NAMES = Object.keys(SCENES);
