// Verdigris Canyon Rescue — world constants, mission layout and terrain.
// The canyon runs north along a jade river; Kestrel-9 flies one dawn sortie:
// thread four survey gates, winch two stranded climbers off the walls, then
// set down gently on the canyon-rim hospital pad before fuel or hull runs out.

export const WORLD = {
  size: 4200,            // metres, square
  start: { x: 2100, y: 360, alt: 150, heading: 0 }, // heading 0 = north (-y)
  ceiling: 520,
  fuelSeconds: 420,
};

export const GATES = [
  { x: 2050, y: 1250, alt: 190, r: 62, name: 'Gate 1 · River Bend' },
  { x: 2380, y: 1980, alt: 240, r: 58, name: 'Gate 2 · Ochre Arch' },
  { x: 1900, y: 2720, alt: 300, r: 58, name: 'Gate 3 · Twin Mesas' },
  { x: 2260, y: 3380, alt: 350, r: 64, name: 'Gate 4 · Rim Light' },
];

export const SURVIVORS = [
  { x: 1760, y: 2320, name: 'Climber Ana', flare: '#ffcf4d' },
  { x: 2520, y: 3080, name: 'Surveyor Bo', flare: '#ff7a59' },
];

export const PAD = { x: 2140, y: 3820, alt: 392, r: 58, name: 'Rim Hospital Pad H' };

// Scoring, kept beside the layout it rewards: gates are the route, rescues
// are the sortie, and the landing grade pays for fuel, hull and centring.
export const SCORE = { gate: 400, rescue: 900, landingBase: 700 };

// Deterministic scatter so every sortie flies the same canyon.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const FEATURES = (() => {
  const rnd = seeded(20261220);
  const out = [];
  for (let i = 0; i < 560; i += 1) {
    const x = 120 + rnd() * (WORLD.size - 240);
    const y = 120 + rnd() * (WORLD.size - 240);
    const kind = rnd();
    out.push({
      x, y,
      kind: kind < 0.42 ? 'pine' : kind < 0.72 ? 'rock' : kind < 0.9 ? 'scrub' : 'ruin',
      size: 7 + rnd() * 17,
      tone: rnd(),
    });
  }
  return out;
})();

export const BIRDS = (() => {
  const rnd = seeded(777);
  return Array.from({ length: 3 }, (_, i) => ({
    cx: 1700 + rnd() * 900, cy: 1500 + i * 800 + rnd() * 300,
    radius: 260 + rnd() * 220, alt: 230 + rnd() * 110,
    phase: rnd() * Math.PI * 2, speed: 0.05 + rnd() * 0.035, count: 7,
  }));
})();

// Terrain height in metres: a carved river channel between rising walls,
// climbing toward the rim hospital in the north.
export function terrainHeight(x, y) {
  const riverX = 2100 + Math.sin(y * 0.0016) * 330 + Math.sin(y * 0.00043) * 180;
  const fromRiver = Math.abs(x - riverX);
  const wall = Math.pow(Math.min(1, fromRiver / 1050), 1.7) * 330;
  const rim = Math.max(0, (y - 3300) / 900) * 150;
  const ripple = Math.sin(x * 0.011 + y * 0.007) * 7 + Math.cos(y * 0.013) * 5;
  const base = 42 + wall + rim + ripple;
  const dPad = Math.hypot(x - PAD.x, y - PAD.y);
  const t = clamp((430 - dPad) / 350, 0, 1); // smooth shelf up to the pad
  return lerp(base, PAD.alt, t * t * (3 - 2 * t));
}

export function riverCentreX(y) {
  return 2100 + Math.sin(y * 0.0016) * 330 + Math.sin(y * 0.00043) * 180;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
// Heading pi flies toward +y (map north), so display degrees are offset.
export const headingDeg = (h) => ((Math.round(h * 180 / Math.PI) + 180) % 360 + 360) % 360;
