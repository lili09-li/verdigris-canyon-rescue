// HUD and screens: heading/speed/altitude tapes, mission card, minimap
// scope, objective arrow, title briefing and the debrief panel.
import { VIEW, project } from './world-render.js';
import { GATES, SURVIVORS, PAD, WORLD, clamp, headingDeg, angleWrap } from './config.js';
import { windCompass, visibilityMetres, drawWindBarbs } from './weather.js';
import { checklistLines, debriefLines, scoreBreakdown } from './sortie-log.js';
import { briefingLines, gradeForecast, pilotTips } from './briefing.js';

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.save();
  ctx.fillStyle = `rgba(10,20,28,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(150,200,220,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
  ctx.restore();
}

function bar(ctx, x, y, w, label, frac, colour) {
  ctx.fillStyle = '#d7e6f0'; ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'left'; ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 52, y - 8, w, 13, 6); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 52, y - 8, Math.max(4, w * clamp(frac, 0, 1)), 13, 6); ctx.fill();
}

export function drawHud(ctx, s, obj) {
  const { w } = VIEW;
  // Heading tape.
  panel(ctx, w / 2 - 210, 16, 420, 46);
  const deg = headingDeg(s.heading);
  ctx.save(); ctx.beginPath(); ctx.rect(w / 2 - 200, 20, 400, 38); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const value = ((deg + d) % 360 + 360) % 360;
    const x = w / 2 + d * 3.1;
    ctx.fillStyle = value % 90 === 0 ? '#ffd34d' : '#cfe2ee';
    ctx.font = value % 90 === 0 ? '800 19px "Segoe UI", sans-serif' : '600 14px "Segoe UI", sans-serif';
    const label = value === 0 ? 'N' : value === 90 ? 'E' : value === 180 ? 'S' : value === 270 ? 'W' : String(value);
    ctx.fillText(label, x, 46);
  }
  ctx.restore();
  ctx.fillStyle = '#ff8a3d';
  ctx.beginPath(); ctx.moveTo(w / 2 - 8, 62); ctx.lineTo(w / 2 + 8, 62); ctx.lineTo(w / 2, 74); ctx.closePath(); ctx.fill();

  // Speed and altitude tapes.
  panel(ctx, 18, 250, 104, 300);
  panel(ctx, w - 122, 250, 104, 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fd0ff'; ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillText('SPEED', 70, 278); ctx.fillText('ALTITUDE', w - 70, 278);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 34px "Segoe UI", sans-serif';
  ctx.fillText(String(Math.round(s.speed * 1.94)), 70, 318);
  ctx.fillText(String(Math.round(s.alt)), w - 70, 318);
  ctx.font = '600 13px "Segoe UI", sans-serif'; ctx.fillStyle = '#a9c4d6';
  ctx.fillText('knots', 70, 340); ctx.fillText('metres', w - 70, 340);
  for (let i = 0; i < 6; i += 1) {
    const y = 372 + i * 28;
    ctx.fillStyle = 'rgba(180,215,235,0.5)';
    ctx.fillRect(38, y, 26, 2); ctx.fillRect(w - 64, y, 26, 2);
    ctx.fillStyle = '#cfe2ee'; ctx.font = '600 12px "Segoe UI", sans-serif';
    ctx.fillText(String(Math.max(0, Math.round(s.speed * 1.94) + (2 - i) * 20)), 92, y + 4);
    ctx.fillText(String(Math.max(0, Math.round(s.alt) + (2 - i) * 50)), w - 92, y + 4);
  }
  ctx.fillStyle = s.vspeed < -6 ? '#ff8a7e' : '#7ee2a8';
  ctx.font = '700 15px "Segoe UI", sans-serif';
  ctx.fillText(`${s.vspeed >= 0 ? '▲' : '▼'} ${Math.abs(s.vspeed).toFixed(1)} m/s`, w - 70, 532);

  // Mission card.
  panel(ctx, 18, 16, 392, 132);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd34d'; ctx.font = '800 19px "Segoe UI", sans-serif';
  ctx.fillText(obj.label, 36, 46);
  ctx.fillStyle = '#d7e6f0'; ctx.font = '600 14.5px "Segoe UI", sans-serif';
  ctx.fillText(obj.hint, 36, 70);
  const dist = Math.round(Math.hypot(s.x - obj.x, s.y - obj.y));
  ctx.fillStyle = '#8fd0ff'; ctx.font = '700 15px "Segoe UI", sans-serif';
  const distText = dist >= 1000 ? `${(dist / 1000).toFixed(2)} km` : `${dist} m`;
  ctx.fillText(`Distance ${distText} · Target alt ${Math.round(obj.alt)} m`, 36, 94);
  bar(ctx, 36, 118, 120, 'FUEL', s.fuel / 100, s.fuel < 18 ? '#ff5148' : '#7ee2a8');
  bar(ctx, 232, 118, 104, 'HULL', s.hull / 100, s.hull < 40 ? '#ff5148' : '#8fd0ff');

  // Score and sortie clock.
  panel(ctx, w - 252, 16, 234, 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff'; ctx.font = '800 26px "Segoe UI", sans-serif';
  ctx.fillText(`SCORE ${s.score}`, w - 36, 50);
  ctx.fillStyle = '#a9c4d6'; ctx.font = '600 14px "Segoe UI", sans-serif';
  const mm = Math.floor(s.sortieTime / 60); const ss = String(Math.floor(s.sortieTime % 60)).padStart(2, '0');
  ctx.fillText(`Sortie ${mm}:${ss} · Rescued ${s.rescued}/${SURVIVORS.length}`, w - 36, 72);

  // Objective arrow when the target is off-centre.
  const bearing = Math.atan2(obj.x - s.x, -(obj.y - s.y));
  const rel = angleWrap(bearing - s.heading);
  if (Math.abs(rel) > 0.22 && s.phase === 'flying') {
    ctx.save();
    ctx.translate(w / 2, 128); ctx.rotate(clamp(rel, -1.4, 1.4));
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(13, 12); ctx.lineTo(0, 4); ctx.lineTo(-13, 12);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  // Centre reticle.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(w / 2, 360, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 30, 360); ctx.lineTo(w / 2 - 20, 360);
  ctx.moveTo(w / 2 + 20, 360); ctx.lineTo(w / 2 + 30, 360);
  ctx.stroke();

  // Winch progress.
  if (s.winch > 0) {
    panel(ctx, w / 2 - 170, 596, 340, 54);
    ctx.fillStyle = '#ffd34d'; ctx.font = '800 16px "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('WINCHING SURVIVOR ABOARD — HOLD THE HOVER', w / 2, 620);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.roundRect(w / 2 - 140, 630, 280, 11, 5); ctx.fill();
    ctx.fillStyle = '#7ee2a8';
    ctx.beginPath(); ctx.roundRect(w / 2 - 140, 630, 280 * s.winch, 11, 5); ctx.fill();
  }

  // Radio message and warning.
  if (s.message && s.time < s.messageUntil) {
    panel(ctx, w / 2 - 380, 700, 760, 46, 0.72);
    ctx.fillStyle = '#eaf6ff'; ctx.font = '600 18px "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.fillText(s.message, w / 2, 729);
  }
  if (s.warning && Math.sin(s.time * 7) > -0.3) {
    ctx.fillStyle = '#ff5148'; ctx.font = '800 22px "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.fillText(`⚠ ${s.warning}`, w / 2, 108);
  }

  drawWeatherCard(ctx, s);
  if (s.camera !== 'cockpit') drawMinimap(ctx, s, obj);
}

// Weather and mission checklist, bottom-left: the wind the airframe feels,
// mist visibility, and a two-line tick list for gates, rescues and the pad.
function drawWeatherCard(ctx, s) {
  panel(ctx, 18, 596, 330, 118, 0.66);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd34d'; ctx.font = '800 14px "Segoe UI", sans-serif';
  ctx.fillText('CANYON WEATHER', 36, 622);
  ctx.fillStyle = '#eaf6ff'; ctx.font = '600 15px "Segoe UI", sans-serif';
  if (s.wind) {
    const compass = windCompass(s.wind);
    const knots = Math.round(s.wind.speed * 1.94);
    ctx.fillText(`Wind ${compass.point} ${compass.deg}° · ${knots} kt · ${s.weather || ''}`, 36, 646);
  } else {
    ctx.fillText('Wind calm · dawn air', 36, 646);
  }
  const vis = visibilityMetres(s.mist || 0);
  ctx.fillStyle = vis < 1800 ? '#ffb37e' : '#a9c4d6';
  ctx.font = '600 14px "Segoe UI", sans-serif';
  ctx.fillText(vis < 1800 ? `River mist — visibility about ${vis} m` : `Visibility about ${vis} m`, 36, 668);
  ctx.fillStyle = '#cfe2ee'; ctx.font = '700 14.5px "Segoe UI", sans-serif';
  const lines = checklistLines(s);
  ctx.fillText(lines[0], 36, 690);
  ctx.fillText(lines[1], 36, 708);
  ctx.fillStyle = '#ffd34d'; ctx.font = '700 13.5px "Segoe UI", sans-serif';
  ctx.fillText(`Grade forecast: ${gradeForecast(s)}`, 218, 622);
}

function drawMinimap(ctx, s, obj) {
  const x0 = VIEW.w - 218; const y0 = 566; const size = 196;
  panel(ctx, x0 - 8, y0 - 26, size + 16, size + 36, 0.66);
  ctx.fillStyle = '#a9c4d6'; ctx.font = '700 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'left'; ctx.fillText('CANYON SCOPE · N ↑', x0, y0 - 10);
  const mx = (x) => x0 + (x / WORLD.size) * size;
  const my = (y) => y0 + size - (y / WORLD.size) * size;
  ctx.strokeStyle = 'rgba(120,220,190,0.65)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y <= WORLD.size; y += 160) {
    const rx = 2100 + Math.sin(y * 0.0016) * 330 + Math.sin(y * 0.00043) * 180;
    if (y === 0) ctx.moveTo(mx(rx), my(y)); else ctx.lineTo(mx(rx), my(y));
  }
  ctx.stroke();
  drawWindBarbs(ctx, s, { x: x0, y: y0, size });
  GATES.forEach((g, i) => {
    ctx.fillStyle = i < s.gateIndex ? '#3f7d5a' : i === s.gateIndex ? '#ffd34d' : 'rgba(255,211,77,0.4)';
    ctx.beginPath(); ctx.arc(mx(g.x), my(g.y), 6, 0, Math.PI * 2); ctx.fill();
  });
  SURVIVORS.forEach((v, i) => {
    ctx.fillStyle = i < s.rescueIndex ? '#3f7d5a' : v.flare;
    ctx.beginPath(); ctx.arc(mx(v.x), my(v.y), 6, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#ffffff'; ctx.font = '800 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('H', mx(PAD.x), my(PAD.y) + 5);
  // Helicopter wedge.
  ctx.save(); ctx.translate(mx(s.x), my(s.y)); ctx.rotate(s.heading - Math.PI);
  ctx.fillStyle = '#ff8a3d';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill(); ctx.restore();
  // Objective pulse ring.
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mx(obj.x), my(obj.y), 11 + Math.sin(s.time * 4) * 3, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawTitle(ctx, s) {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, 'rgba(8,18,28,0.18)'); grad.addColorStop(1, 'rgba(8,18,28,0.62)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d'; ctx.font = '800 21px "Segoe UI", sans-serif';
  ctx.fillText('DAWN SORTIE · VERDIGRIS CANYON', VIEW.w / 2, 128);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 76px "Segoe UI", sans-serif';
  ctx.fillText('CANYON RESCUE', VIEW.w / 2, 202);
  ctx.fillStyle = '#cfe2ee'; ctx.font = '600 21px "Segoe UI", sans-serif';
  ctx.fillText('Thread 4 survey gates · winch 2 climbers off the walls · land on the rim hospital pad', VIEW.w / 2, 244);
  panel(ctx, VIEW.w / 2 - 430, 264, 860, 302, 0.74);
  ctx.textAlign = 'left'; ctx.fillStyle = '#eaf6ff'; ctx.font = '600 19px "Segoe UI", sans-serif';
  const lines = [
    'W / S — cyclic pitch (speed)        A / D — bank and turn        Q / E — pedal yaw',
    'R / F or Shift / Ctrl — collective (climb / descend)        Mouse wheel — collective trim',
    'H — hover-hold assist        C — chase / cockpit camera        P — pause        M — mute',
    'Rescue: hover slow inside the flare ring. Landing: centred, slow, gentle sink.',
    'Watch fuel, hull, rotor RPM, rim gusts and the bird flocks on their thermals.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2 - 392, 336 + i * 38));
  ctx.fillStyle = '#a9c4d6'; ctx.font = '600 15.5px "Segoe UI", sans-serif';
  briefingLines(s.time).slice(0, 2).forEach((line, i) => {
    ctx.fillText(line, VIEW.w / 2 - 392, 336 + lines.length * 38 + 8 + i * 24);
  });
  const pulse = 0.75 + Math.sin(s.time * 3.2) * 0.25;
  ctx.save(); ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd34d'; ctx.font = '800 27px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER TO FLY KESTREL-9', VIEW.w / 2, 614);
  ctx.restore();
  ctx.restore();
}

export function drawDebrief(ctx, s, log = null) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,18,28,0.55)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 400, 150, 800, 520, 0.86);
  ctx.textAlign = 'center';
  if (s.phase === 'landed') {
    ctx.fillStyle = '#7ee2a8'; ctx.font = '900 52px "Segoe UI", sans-serif';
    ctx.fillText('SURVIVORS DELIVERED', VIEW.w / 2, 272);
    ctx.fillStyle = '#ffd34d'; ctx.font = '900 92px "Segoe UI", sans-serif';
    ctx.fillText(s.grade, VIEW.w / 2, 378);
    ctx.fillStyle = '#a9c4d6'; ctx.font = '700 16px "Segoe UI", sans-serif';
    ctx.fillText('SORTIE GRADE', VIEW.w / 2, 404);
  } else {
    ctx.fillStyle = '#ff8a7e'; ctx.font = '900 52px "Segoe UI", sans-serif';
    ctx.fillText('KESTREL-9 IS DOWN', VIEW.w / 2, 286);
  }
  ctx.fillStyle = '#eaf6ff'; ctx.font = '600 20px "Segoe UI", sans-serif';
  s.debrief.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 448 + i * 34));
  if (log) {
    ctx.fillStyle = '#a9c4d6'; ctx.font = '600 15.5px "Segoe UI", sans-serif';
    debriefLines(log, s).slice(0, 2).forEach((line, i) => {
      ctx.fillText(line, VIEW.w / 2, 448 + s.debrief.length * 34 + 44 + i * 24);
    });
    const breakdown = scoreBreakdown(s).map((row) => `${row.label}: ${row.points}`).join(' · ');
    ctx.fillStyle = '#7d94a8'; ctx.font = '600 13.5px "Segoe UI", sans-serif';
    ctx.fillText(breakdown, VIEW.w / 2, 448 + s.debrief.length * 34 + 96);
  }
  ctx.fillStyle = '#ffffff'; ctx.font = '800 26px "Segoe UI", sans-serif';
  ctx.fillText(`FINAL SCORE ${s.score}`, VIEW.w / 2, 448 + s.debrief.length * 34 + 16);
  ctx.fillStyle = '#ffd34d'; ctx.font = '800 21px "Segoe UI", sans-serif';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW.w / 2, 552);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,18,28,0.5)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 54px "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('PAUSED', VIEW.w / 2, 250);
  ctx.font = '600 20px "Segoe UI", sans-serif'; ctx.fillStyle = '#cfe2ee';
  ctx.fillText('Press P to resume the sortie', VIEW.w / 2, 292);
  panel(ctx, VIEW.w / 2 - 430, 330, 860, 300, 0.78);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd34d'; ctx.font = '800 17px "Segoe UI", sans-serif';
  ctx.fillText('PILOT NOTES — VERDIGRIS CANYON', VIEW.w / 2 - 392, 368);
  ctx.fillStyle = '#eaf6ff'; ctx.font = '600 16.5px "Segoe UI", sans-serif';
  pilotTips().forEach((tip, i) => {
    ctx.fillText(`• ${tip}`, VIEW.w / 2 - 392, 404 + i * 32);
  });
  ctx.restore();
}
