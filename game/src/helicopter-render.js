// Kestrel-9 herself: chase view with spinning rotor, winch and searchlight,
// plus a lit cockpit with five working gauges for the C-key camera.
import { VIEW, project } from './world-render.js';
import { terrainHeight, clamp, headingDeg } from './config.js';

export function drawShadow(ctx, s) {
  const ground = terrainHeight(s.x, s.y);
  const p = project(s, s.x, s.y + 30, ground);
  if (!p) return;
  const agl = clamp(s.alt - ground, 0, 420);
  ctx.save();
  ctx.globalAlpha = clamp(0.42 - agl / 1400, 0.06, 0.42);
  ctx.fillStyle = '#2c1c10';
  ctx.beginPath();
  ctx.ellipse(p.x + agl * 0.12, Math.min(VIEW.h - 30, p.y + 120), 120 - agl * 0.12, 20, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.restore();
}

export function drawHelicopter(ctx, s) {
  const cx = VIEW.w / 2 + s.roll * -46 + (Math.random() - 0.5) * s.shake * 3;
  const cy = 520 + s.pitch * 34 + Math.sin(s.time * 2.1) * 3 + (Math.random() - 0.5) * s.shake * 3;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(s.roll * 0.38);

  // Searchlight cone down-forward.
  const beam = ctx.createLinearGradient(0, 30, 0, 300);
  beam.addColorStop(0, 'rgba(255,244,190,0.34)');
  beam.addColorStop(1, 'rgba(255,244,190,0)');
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(-16, 42); ctx.lineTo(16, 42);
  ctx.lineTo(120, 300); ctx.lineTo(-120, 300); ctx.closePath(); ctx.fill();

  // Tail boom and fin (behind, to the upper right in chase view).
  ctx.strokeStyle = '#175f63'; ctx.lineCap = 'round';
  ctx.lineWidth = 21;
  ctx.beginPath(); ctx.moveTo(38, -16); ctx.lineTo(196, -74); ctx.stroke();
  ctx.strokeStyle = '#f2762e'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(120, -46); ctx.lineTo(196, -74); ctx.stroke();
  ctx.fillStyle = '#175f63';
  ctx.beginPath();
  ctx.moveTo(188, -74); ctx.lineTo(226, -128); ctx.lineTo(240, -70); ctx.lineTo(214, -52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2762e';
  ctx.beginPath(); ctx.moveTo(214, -104); ctx.lineTo(226, -128); ctx.lineTo(234, -96); ctx.closePath(); ctx.fill();
  // Tail rotor blur.
  ctx.save(); ctx.translate(224, -88); ctx.rotate(s.time * 42);
  ctx.strokeStyle = 'rgba(230,238,244,0.75)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(30, 0);
  ctx.moveTo(0, -30); ctx.lineTo(0, 30); ctx.stroke(); ctx.restore();

  // Fuselage: teal rescue livery with an orange cheatline.
  const body = ctx.createLinearGradient(-110, -70, 60, 80);
  body.addColorStop(0, '#2b8a8f'); body.addColorStop(0.55, '#17666b'); body.addColorStop(1, '#0e454b');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-118, 18);
  ctx.quadraticCurveTo(-126, -42, -62, -62);
  ctx.quadraticCurveTo(28, -82, 72, -44);
  ctx.quadraticCurveTo(96, -8, 66, 34);
  ctx.quadraticCurveTo(10, 74, -62, 62);
  ctx.quadraticCurveTo(-112, 54, -118, 18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2762e';
  ctx.beginPath();
  ctx.moveTo(-118, 22); ctx.quadraticCurveTo(-20, 44, 74, 6);
  ctx.lineTo(66, 30); ctx.quadraticCurveTo(-30, 66, -112, 46);
  ctx.closePath(); ctx.fill();
  // Cabin glass with dawn reflection.
  const glass = ctx.createLinearGradient(-110, -60, -10, 10);
  glass.addColorStop(0, '#cfeaf2'); glass.addColorStop(0.5, '#5d93a8'); glass.addColorStop(1, '#274b5e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-108, 4);
  ctx.quadraticCurveTo(-108, -44, -58, -56);
  ctx.quadraticCurveTo(-14, -62, 4, -34);
  ctx.quadraticCurveTo(-6, -2, -44, 8);
  ctx.quadraticCurveTo(-88, 16, -108, 4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(16,40,48,0.8)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-56, -58); ctx.lineTo(-50, 10); ctx.stroke();
  // Side door, rescue cross, registration.
  ctx.strokeStyle = 'rgba(220,240,244,0.55)'; ctx.lineWidth = 3;
  ctx.strokeRect(14, -34, 46, 58);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(27, -18, 20, 7); ctx.fillRect(33.5, -24.5, 7, 20);
  ctx.fillStyle = '#eaf6f8'; ctx.font = '700 17px "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('KESTREL-9', -34, 44);

  // Exhaust heat shimmer trailing from the deck.
  ctx.fillStyle = 'rgba(220,232,238,0.20)';
  for (let i = 0; i < 3; i += 1) {
    const ex = 88 + i * 26 + Math.sin(s.time * 9 + i) * 4;
    ctx.beginPath(); ctx.ellipse(ex, -70 - i * 5, 15 + i * 6, 6 + i * 2, -0.25, 0, Math.PI * 2); ctx.fill();
  }
  // Engine deck and exhaust.
  ctx.fillStyle = '#123f45';
  ctx.beginPath(); ctx.ellipse(16, -66, 52, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c343c'; ctx.fillRect(52, -76, 30, 13);

  // Skids.
  ctx.strokeStyle = '#22303a'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-86, 92); ctx.lineTo(58, 92); ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-58, 58); ctx.lineTo(-66, 92);
  ctx.moveTo(34, 56); ctx.lineTo(42, 92);
  ctx.stroke();

  // Winch arm and cable while a rescue is in progress.
  if (s.winch > 0 || (s.gateIndex >= 4 && s.rescueIndex < 2)) {
    ctx.strokeStyle = '#22303a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(58, -30); ctx.lineTo(104, -18); ctx.stroke();
    const cable = 40 + s.winch * 130;
    ctx.strokeStyle = 'rgba(240,246,250,0.9)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(104, -18); ctx.lineTo(104 + Math.sin(s.time * 1.8) * 7, -18 + cable); ctx.stroke();
    if (s.winch > 0.12) {
      const hy = -18 + cable;
      ctx.fillStyle = '#f2b33d';
      ctx.fillRect(92, hy, 26, 10);
      ctx.fillStyle = '#26303c';
      ctx.beginPath(); ctx.arc(105, hy - 8, 7, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Main rotor: translucent disc plus two blurred blades.
  ctx.save(); ctx.translate(-4, -84);
  ctx.fillStyle = 'rgba(225,238,246,0.20)';
  ctx.beginPath(); ctx.ellipse(0, 0, 252, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,252,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 252, 26, 0, 0, Math.PI * 2); ctx.stroke();
  const a = s.time * 26;
  ctx.strokeStyle = 'rgba(28,38,48,0.78)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(Math.cos(a) * -248, Math.sin(a) * -24);
  ctx.lineTo(Math.cos(a) * 248, Math.sin(a) * 24);
  ctx.stroke();
  ctx.fillStyle = '#22303a';
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Navigation lights.
  const blink = Math.sin(s.time * 6) > 0.55;
  ctx.fillStyle = blink ? '#ff5148' : '#7d2a26';
  ctx.beginPath(); ctx.arc(-116, 30, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = blink ? '#54ff9a' : '#1f6b40';
  ctx.beginPath(); ctx.arc(228, -66, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function gauge(ctx, x, y, r, label, valueText, frac, colour) {
  ctx.save();
  ctx.fillStyle = '#141d26';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3d5468'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
    ctx.strokeStyle = i % 5 === 0 ? '#dfeaf2' : '#7d94a8'; ctx.lineWidth = i % 5 === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = colour; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(na) * (r - 13), y + Math.sin(na) * (r - 13)); ctx.stroke();
  ctx.fillStyle = '#e8f2f8'; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  ctx.font = '700 13px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.52);
  ctx.font = '700 16px "Segoe UI", sans-serif'; ctx.fillStyle = colour;
  ctx.fillText(valueText, x, y + r * 0.52 + 19);
  ctx.restore();
}

export function drawCockpit(ctx, s) {
  const { w, h } = VIEW;
  // Windshield pillars and glareshield.
  ctx.fillStyle = '#10181f';
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, 120); ctx.lineTo(190, 470); ctx.lineTo(300, 560);
  ctx.lineTo(980, 560); ctx.lineTo(1090, 470); ctx.lineTo(w, 120); ctx.lineTo(w, h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1a2733'; ctx.fillRect(250, 548, 780, 252);
  ctx.strokeStyle = '#31485c'; ctx.lineWidth = 3; ctx.strokeRect(250, 548, 780, 252);
  // Centre pillar.
  ctx.fillStyle = '#10181f'; ctx.fillRect(628, 0, 24, 548);

  gauge(ctx, 380, 682, 66, 'AIRSPEED kt', String(Math.round(s.speed * 1.94)), s.speed / 68, '#7ee2a8');
  gauge(ctx, 545, 682, 66, 'ALTITUDE m', String(Math.round(s.alt)), s.alt / 520, '#8fd0ff');
  gauge(ctx, 710, 682, 66, 'HEADING', `${String(headingDeg(s.heading)).padStart(3, '0')}°`,
    headingDeg(s.heading) / 360, '#ffd34d');
  gauge(ctx, 875, 682, 66, 'VERT m/s', s.vspeed.toFixed(1), (s.vspeed + 22) / 40, '#ffb37e');
  gauge(ctx, 1002, 682, 54, 'ROTOR %', String(Math.round(s.rotor)), (s.rotor - 60) / 55, '#ff8a9a');

  // Warning lamps row.
  const lamps = [
    ['FUEL', s.fuel < 18, '#ff5148'], ['ROTOR', s.rotor < 84, '#ffb02e'],
    ['HOVER', s.hoverHold, '#54ff9a'], ['WINCH', s.winch > 0, '#ffd34d'],
  ];
  lamps.forEach(([label, on, colour], i) => {
    const x = 372 + i * 150;
    ctx.fillStyle = on ? colour : '#26333f';
    ctx.beginPath(); ctx.roundRect(x, 566, 104, 26, 5); ctx.fill();
    ctx.fillStyle = on ? '#14100a' : '#71879a';
    ctx.font = '700 14px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, x + 52, 584);
  });

  // Cyclic stick leaning with the controls.
  ctx.save(); ctx.translate(640, 800); ctx.rotate(s.roll * 0.35);
  ctx.strokeStyle = '#0b1118'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s.pitch * 60, -128); ctx.stroke();
  ctx.fillStyle = '#f2762e';
  ctx.beginPath(); ctx.arc(s.pitch * 60, -134, 15, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
