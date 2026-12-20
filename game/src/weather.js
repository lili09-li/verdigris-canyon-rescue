// Canyon weather for the dawn sortie: slow mist banks over the river, two
// travelling gust fronts, and a wind field the flight model and HUD share.
// Everything is a pure function of sortie time and position, so a replayed
// sortie meets the same air and the autopilot proof stays deterministic.

const FRONTS = [
  { baseY: 900, speed: 26, width: 520, strength: 1.0, phase: 0.4 },
  { baseY: 2350, speed: 19, width: 640, strength: 1.35, phase: 2.1 },
  { baseY: 3450, speed: 15, width: 460, strength: 0.8, phase: 4.0 },
];

const MIST_BANKS = [
  { x: 1980, y: 1420, rx: 430, ry: 150, drift: 7 },
  { x: 2280, y: 2210, rx: 380, ry: 130, drift: -5 },
  { x: 2050, y: 2960, rx: 460, ry: 160, drift: 6 },
  { x: 2190, y: 3620, rx: 340, ry: 120, drift: -4 },
];

function wrapY(y, size) {
  return ((y % size) + size) % size;
}

// Signed distance to a front's centre line, in metres along the canyon.
export function frontOffset(front, y, time, worldSize) {
  const centre = wrapY(front.baseY + time * front.speed, worldSize + front.width * 2) - front.width;
  return y - centre;
}

// Wind at a point: a gentle canyon updraft plus each front's push, strongest
// inside the front and fading with a cosine shoulder on either side.
export function windAt(x, y, alt, time, worldSize = 4200) {
  let east = Math.sin(time * 0.23 + y * 0.0011) * 1.1;
  let north = 0.7 + Math.cos(time * 0.17 + x * 0.0009) * 0.5;
  let turbulence = 0;
  for (const front of FRONTS) {
    const d = frontOffset(front, y, time, worldSize);
    const inside = Math.max(0, 1 - Math.abs(d) / front.width);
    if (inside <= 0) continue;
    const shoulder = 0.5 - 0.5 * Math.cos(inside * Math.PI);
    const altitudeFactor = alt > 300 ? 1.25 : alt > 180 ? 1.0 : 0.72;
    east += Math.sin(front.phase + time * 0.31) * 3.4 * front.strength * shoulder * altitudeFactor;
    north += Math.cos(front.phase * 1.7 + time * 0.19) * 1.6 * front.strength * shoulder;
    turbulence = Math.max(turbulence, shoulder * front.strength);
  }
  return { east, north, turbulence, speed: Math.hypot(east, north) };
}

export function windCompass(wind) {
  const deg = ((Math.atan2(wind.east, wind.north) * 180 / Math.PI) + 360) % 360;
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return { deg: Math.round(deg), point: points[Math.round(deg / 45) % 8] };
}

export function weatherLabel(wind, alt) {
  if (wind.turbulence > 0.72) return alt > 300 ? 'RIM FRONT — ROUGH AIR' : 'GUST FRONT';
  if (wind.turbulence > 0.38) return 'BREEZY, GUSTS BUILDING';
  if (wind.speed < 1.6) return 'CALM DAWN AIR';
  return 'LIGHT CANYON BREEZE';
}

// Mist density 0..1 at the helicopter: banks hug the river in the early
// sortie and burn off as sortie time passes, so the return leg is clearer.
export function mistAt(x, y, alt, time) {
  if (alt > 330) return 0;
  const burnOff = Math.max(0.25, 1 - time / 520);
  let density = 0;
  for (const bank of MIST_BANKS) {
    const bx = bank.x + Math.sin(time * 0.05 + bank.y) * bank.drift * 4;
    const dx = (x - bx) / bank.rx;
    const dy = (y - bank.y) / bank.ry;
    const d2 = dx * dx + dy * dy;
    if (d2 < 1) density = Math.max(density, (1 - d2) * burnOff);
  }
  const altitudeFade = alt < 170 ? 1 : Math.max(0, (330 - alt) / 160);
  return Math.min(1, density * altitudeFade);
}

export function visibilityMetres(mist) {
  return Math.round(4200 - mist * 3300);
}

// Draw the mist banks as layered translucent ellipses projected by the
// caller's projector, plus a soft white veil when the helicopter is in one.
export function drawMist(ctx, state, project, view) {
  const density = mistAt(state.x, state.y, state.alt, state.time);
  for (const bank of MIST_BANKS) {
    const bx = bank.x + Math.sin(state.time * 0.05 + bank.y) * bank.drift * 4;
    const p = project(state, bx, bank.y, 150);
    if (!p || p.forward > 2400) continue;
    const w = Math.min(760, bank.rx * p.scale * 1.7);
    const h = Math.max(12, w * 0.14);
    for (let layer = 0; layer < 3; layer += 1) {
      const grad = ctx.createRadialGradient(p.x, p.y - layer * h * 0.5, 4, p.x, p.y - layer * h * 0.5, w / 2);
      const alpha = 0.16 - layer * 0.04;
      grad.addColorStop(0, `rgba(238,244,246,${alpha})`);
      grad.addColorStop(1, 'rgba(238,244,246,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - layer * h * 0.5, w / 2, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (density > 0.08) {
    ctx.fillStyle = `rgba(232,240,243,${(density * 0.34).toFixed(3)})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  return density;
}

// Wind barbs for the canyon scope: short arrows at fixed scope points whose
// length and direction follow the same wind field the airframe feels, so a
// pilot can see a front arriving before it starts pushing the helicopter.
export function drawWindBarbs(ctx, state, scope) {
  const points = [
    [0.30, 0.78], [0.52, 0.62], [0.38, 0.45], [0.58, 0.30], [0.46, 0.16],
  ];
  ctx.save();
  ctx.strokeStyle = 'rgba(143,208,255,0.85)';
  ctx.fillStyle = 'rgba(143,208,255,0.85)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const [fx, fy] of points) {
    const wx = fx * 4200;
    const wy = (1 - fy) * 4200;
    const wind = windAt(wx, wy, state.alt, state.time, 4200);
    const cx = scope.x + fx * scope.size;
    const cy = scope.y + fy * scope.size;
    const scale = 3.2;
    const dx = wind.east * scale;
    const dy = -wind.north * scale;
    const len = Math.hypot(dx, dy);
    if (len < 3) continue;
    ctx.beginPath();
    ctx.moveTo(cx - dx / 2, cy - dy / 2);
    ctx.lineTo(cx + dx / 2, cy + dy / 2);
    ctx.stroke();
    const angle = Math.atan2(dy, dx);
    for (const spread of [2.65, -2.65]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx / 2, cy + dy / 2);
      ctx.lineTo(
        cx + dx / 2 + Math.cos(angle + spread) * 7,
        cy + dy / 2 + Math.sin(angle + spread) * 7,
      );
      ctx.stroke();
    }
    if (wind.turbulence > 0.55) {
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// A compact forecast for the briefing and debrief: what each front is doing
// and when the mist should clear, in plain pilot language.
export function forecastLines(time) {
  const lines = FRONTS.map((front, i) => {
    const where = front.baseY < 1600 ? 'lower canyon' : front.baseY < 2900 ? 'mid canyon' : 'near the rim';
    const strength = front.strength > 1.2 ? 'strong' : front.strength > 0.9 ? 'moderate' : 'light';
    return `Front ${i + 1}: ${strength} gusts, ${where}, drifting north at ${front.speed} m/s.`;
  });
  lines.push(time < 240
    ? 'River mist banks are thick early; they burn off toward the return leg.'
    : 'River mist has mostly burned off; visibility is good along the canyon.');
  return lines;
}
