// Pseudo-3D canyon rendering: dawn sky, layered mesas, the jade river,
// projected ground features, survey gates, rescue flares and the rim pad.
// Everything is drawn from the helicopter's heading with a simple pinhole
// projection, so the world stays readable at screenshot size.
import { FEATURES, GATES, SURVIVORS, PAD, BIRDS, terrainHeight, riverCentreX, clamp } from './config.js';

export const VIEW = { w: 1280, h: 800, horizon: 330, focal: 620 };

export function project(s, x, y, alt) {
  const dx = x - s.x; const dy = y - s.y;
  const sin = Math.sin(s.heading); const cos = Math.cos(s.heading);
  const forward = dx * sin - dy * cos;
  const right = dx * cos + dy * sin;
  if (forward < 14) return null;
  const camAlt = s.alt + 16;
  return {
    x: VIEW.w / 2 + (right / forward) * VIEW.focal,
    y: VIEW.horizon + ((camAlt - alt) / forward) * VIEW.focal,
    scale: VIEW.focal / forward,
    forward,
  };
}

function mesaLayer(ctx, s, baseY, amp, colour, seed, parallax) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.horizon + 60);
  for (let x = 0; x <= VIEW.w; x += 32) {
    const a = s.heading * parallax + x * 0.004 + seed;
    const top = baseY - Math.abs(Math.sin(a * 2.1)) * amp - Math.sin(a * 5.7) * amp * 0.22;
    ctx.lineTo(x, top);
    ctx.lineTo(x + 18, top + 4);
  }
  ctx.lineTo(VIEW.w, VIEW.horizon + 60);
  ctx.closePath(); ctx.fill();
}

export function drawSkyAndCanyon(ctx, s) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 90);
  sky.addColorStop(0, '#2c4a73'); sky.addColorStop(0.45, '#7d86a8');
  sky.addColorStop(0.78, '#e8a56b'); sky.addColorStop(1, '#f7c98a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Low sun, fixed in the east: it slides across the sky as you turn.
  const sunAngle = ((Math.PI / 2 - s.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  if (Math.abs(sunAngle) < 1.25) {
    const sx = VIEW.w / 2 + Math.tan(sunAngle) * VIEW.focal;
    const glow = ctx.createRadialGradient(sx, 292, 8, sx, 292, 190);
    glow.addColorStop(0, 'rgba(255,236,190,0.95)');
    glow.addColorStop(0.25, 'rgba(255,196,120,0.55)');
    glow.addColorStop(1, 'rgba(255,180,110,0)');
    ctx.fillStyle = glow; ctx.fillRect(sx - 200, 90, 400, 400);
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(sx, 292, 30, 0, Math.PI * 2); ctx.fill();
  }

  // Thin dawn cloud bands drifting with heading parallax, above the mesas.
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 331 - s.heading * 110) % (VIEW.w + 420) + VIEW.w + 420) % (VIEW.w + 420) - 210;
    const cy = 46 + (i % 3) * 38;
    const band = ctx.createLinearGradient(cx - 150, 0, cx + 150, 0);
    band.addColorStop(0, 'rgba(255,226,196,0)');
    band.addColorStop(0.5, 'rgba(255,226,196,0.34)');
    band.addColorStop(1, 'rgba(255,226,196,0)');
    ctx.fillStyle = band;
    ctx.beginPath(); ctx.ellipse(cx, cy, 150, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 30, cy + 10, 104, 5, 0, 0, Math.PI * 2); ctx.fill();
  }

  mesaLayer(ctx, s, 318, 92, '#6d5a74', 2.2, 190);
  mesaLayer(ctx, s, 340, 74, '#8a5f52', 5.1, 300);
  mesaLayer(ctx, s, 366, 56, '#a9714b', 8.7, 440);

  // Canyon floor: warm strata bands converging to the horizon.
  const floor = ctx.createLinearGradient(0, VIEW.horizon, 0, VIEW.h);
  floor.addColorStop(0, '#c98d5a'); floor.addColorStop(0.5, '#b5763f'); floor.addColorStop(1, '#8a5527');
  ctx.fillStyle = floor;
  ctx.fillRect(0, VIEW.horizon + 26, VIEW.w, VIEW.h - VIEW.horizon);

  // Strata contour lines sweeping past as the helicopter advances.
  ctx.strokeStyle = 'rgba(90,50,24,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const t = ((i / 9) + (s.y % 260) / 260 / 9) % 1;
    const y = VIEW.horizon + 30 + Math.pow(t, 2.1) * (VIEW.h - VIEW.horizon - 20);
    ctx.beginPath();
    ctx.moveTo(0, y + Math.sin(s.heading) * 26);
    ctx.quadraticCurveTo(VIEW.w / 2, y - 16, VIEW.w, y - Math.sin(s.heading) * 26);
    ctx.stroke();
  }

  // The jade river, projected bend by bend, each reach stroked at its own
  // width so it narrows toward the horizon instead of ballooning.
  ctx.lineCap = 'round';
  const reaches = [];
  for (let d = 90; d < 2600; d += 80) {
    const wy = s.y - Math.cos(s.heading) * d;
    const wx = riverCentreX(wy);
    const p = project(s, wx, wy, terrainHeight(wx, wy));
    if (p) reaches.push(p);
  }
  for (let pass = 0; pass < 2; pass += 1) {
    ctx.strokeStyle = pass === 0 ? 'rgba(46,125,110,0.9)' : 'rgba(140,228,198,0.8)';
    for (let i = 1; i < reaches.length; i += 1) {
      const a = reaches[i - 1]; const b = reaches[i];
      if (Math.abs(a.x - b.x) > 700) continue;
      ctx.lineWidth = Math.min(84, Math.max(1.6, (pass === 0 ? 52 : 30) * b.scale));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
}

function drawFeature(ctx, s, f) {
  const ground = terrainHeight(f.x, f.y);
  const p = project(s, f.x, f.y, ground);
  if (!p || p.forward > 1900 || p.x < -90 || p.x > VIEW.w + 90) return null;
  const h = f.size * p.scale;
  if (h < 1.6) return p;
  if (f.kind === 'pine') {
    ctx.fillStyle = f.tone > 0.5 ? '#2e5d43' : '#38684a';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h * 1.9);
    ctx.lineTo(p.x - h * 0.55, p.y);
    ctx.lineTo(p.x + h * 0.55, p.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3d22'; ctx.fillRect(p.x - h * 0.07, p.y - h * 0.25, h * 0.14, h * 0.25);
  } else if (f.kind === 'rock') {
    ctx.fillStyle = f.tone > 0.5 ? '#9c6a44' : '#7d5133';
    ctx.beginPath();
    ctx.moveTo(p.x - h * 0.8, p.y); ctx.lineTo(p.x - h * 0.3, p.y - h * 0.85);
    ctx.lineTo(p.x + h * 0.45, p.y - h * 0.6); ctx.lineTo(p.x + h * 0.85, p.y);
    ctx.closePath(); ctx.fill();
  } else if (f.kind === 'ruin') {
    ctx.fillStyle = '#c8a06a';
    ctx.fillRect(p.x - h * 0.7, p.y - h * 0.8, h * 1.4, h * 0.8);
    ctx.fillStyle = '#8a6535';
    ctx.fillRect(p.x - h * 0.22, p.y - h * 0.52, h * 0.44, h * 0.52);
  } else {
    ctx.fillStyle = 'rgba(104,128,66,0.9)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y - h * 0.18, h * 0.62, h * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  }
  return p;
}

export function drawGroundObjects(ctx, s) {
  const sorted = FEATURES
    .map((f) => ({ f, d: Math.hypot(f.x - s.x, f.y - s.y) }))
    .filter((o) => o.d < 1950)
    .sort((a, b) => b.d - a.d);
  for (const o of sorted) drawFeature(ctx, s, o.f);

  // Bird flocks: small dark chevrons circling their thermal.
  ctx.strokeStyle = 'rgba(30,34,44,0.85)'; ctx.lineWidth = 2.4;
  for (const flock of BIRDS) {
    for (let i = 0; i < flock.count; i += 1) {
      const a = s.time * flock.speed + flock.phase + i * 0.24;
      const bx = flock.cx + Math.cos(a) * flock.radius;
      const by = flock.cy + Math.sin(a) * flock.radius;
      const p = project(s, bx, by, flock.alt + Math.sin(s.time * 2 + i) * 4);
      if (!p || p.forward > 1500) continue;
      const w = clamp(9 * p.scale, 2, 15);
      const flap = Math.sin(s.time * 9 + i * 1.7) * w * 0.45;
      ctx.beginPath();
      ctx.moveTo(p.x - w, p.y + flap); ctx.lineTo(p.x, p.y);
      ctx.lineTo(p.x + w, p.y + flap); ctx.stroke();
    }
  }
}

export function drawObjective(ctx, s, obj) {
  const pulse = 0.72 + Math.sin(s.time * 3.4) * 0.28;
  if (obj.kind === 'gate') {
    const p = project(s, obj.x, obj.y, obj.alt);
    if (!p) return;
    const r = Math.max(14, obj.r * p.scale);
    ctx.save();
    ctx.globalAlpha = 0.28; ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1; ctx.lineWidth = Math.max(3, 7 * p.scale);
    ctx.strokeStyle = '#ffd34d';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = Math.max(1.5, 2.6 * p.scale);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = s.time * 0.9 + i * Math.PI / 4;
      ctx.fillStyle = i % 2 ? '#ff8a3d' : '#ffe98a';
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, Math.max(2.5, 5 * p.scale), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (obj.kind === 'rescue') {
    const ground = terrainHeight(obj.x, obj.y);
    const base = project(s, obj.x, obj.y, ground);
    const top = project(s, obj.x, obj.y, ground + 120);
    if (!base || !top) return;
    ctx.save();
    ctx.globalAlpha = 0.5 * pulse; ctx.fillStyle = obj.flare;
    ctx.beginPath();
    ctx.moveTo(base.x - 26 * base.scale, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(base.x + 26 * base.scale, base.y);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = obj.flare; ctx.lineWidth = Math.max(2, 4 * base.scale);
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, Math.max(12, obj.r * base.scale), Math.max(4, obj.r * base.scale * 0.3), 0, 0, Math.PI * 2);
    ctx.stroke();
    // The survivor, waving beside the flare.
    const h = Math.max(5, 15 * base.scale);
    ctx.strokeStyle = '#26303c'; ctx.lineWidth = Math.max(2, 3.4 * base.scale);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - h * 0.62);
    ctx.lineTo(base.x + h * 0.5, base.y - h * (0.95 + Math.sin(s.time * 7) * 0.18));
    ctx.moveTo(base.x, base.y - h * 0.62); ctx.lineTo(base.x - h * 0.42, base.y - h * 0.3);
    ctx.stroke();
    ctx.fillStyle = '#e8b48c';
    ctx.beginPath(); ctx.arc(base.x, base.y - h * 0.78, h * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else {
    const p = project(s, PAD.x, PAD.y, PAD.alt);
    if (!p) return;
    const r = Math.max(16, PAD.r * p.scale);
    ctx.save();
    // Hospital block behind the pad, grounded on a shaded apron.
    ctx.fillStyle = 'rgba(70,44,24,0.45)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 0.1, r * 1.25, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e9e2d4';
    const bw = r * 1.7; const bh = r * 0.85;
    ctx.fillRect(p.x - bw / 2, p.y - bh - r * 0.24, bw, bh);
    ctx.fillStyle = '#b8452f';
    ctx.fillRect(p.x - bw / 2, p.y - bh - r * 0.24, bw, bh * 0.2);
    ctx.fillStyle = '#7fb2c9';
    for (let i = 0; i < 5; i += 1) ctx.fillRect(p.x - bw / 2 + 8 + i * bw / 5, p.y - bh * 0.72 - r * 0.24, bw / 8, bh * 0.34);
    // Pad disc with painted H.
    ctx.fillStyle = '#33414f';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = Math.max(2, 4 * p.scale);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.88, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.max(11, r * 0.52)}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.42); ctx.fillText('H', 0, 0); ctx.restore();
    ctx.restore();
  }
}

export function drawFutureMarkers(ctx, s) {
  // Faint diamonds for later objectives so the route reads at a glance.
  const marks = [];
  GATES.forEach((g, i) => { if (i > s.gateIndex) marks.push({ ...g, c: '#ffd34d' }); });
  SURVIVORS.forEach((v, i) => {
    if (s.gateIndex >= GATES.length && i > s.rescueIndex) {
      marks.push({ x: v.x, y: v.y, alt: terrainHeight(v.x, v.y) + 60, c: v.flare });
    }
  });
  for (const m of marks) {
    const p = project(s, m.x, m.y, m.alt);
    if (!p) continue;
    ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = m.c;
    ctx.translate(p.x, p.y); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-6, -6, 12, 12); ctx.restore();
  }
}
