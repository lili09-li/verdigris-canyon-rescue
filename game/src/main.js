// Verdigris Canyon Rescue — game loop, camera choice and screenshot scenes.
// One dawn sortie in Kestrel-9: four survey gates, two winch rescues and a
// rim-pad landing, flown with keyboard and mouse in a static page.
import { createState, startSortie, stepFlight, currentObjective } from './flight-model.js';
import { drawSkyAndCanyon, drawGroundObjects, drawObjective, drawFutureMarkers, project, VIEW } from './world-render.js';
import { drawHelicopter, drawShadow, drawCockpit } from './helicopter-render.js';
import { drawHud, drawTitle, drawDebrief, drawPaused } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { GATES, PAD, clamp, angleWrap } from './config.js';
import { drawMist } from './weather.js';
import { createSortieLog, updateSortieLog } from './sortie-log.js';
import { createRadio, updateRadio, drawRadio, radioReset } from './radio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const state = createState();
const audio = createAudio();
let lastObjectiveKey = '';
let lastWarning = '';
const sortieLog = createSortieLog();
let freshLog = sortieLog;
const radio = createRadio();

const input = createInput(canvas, {
  onConfirm() {
    audio.unlock();
    if (state.phase === 'title' || state.phase === 'landed' || state.phase === 'crashed') {
      startSortie(state); audio.confirm();
      freshLog = createSortieLog();
      Object.assign(sortieLog, freshLog);
      radioReset(radio);
    }
  },
  onCamera() { state.camera = state.camera === 'chase' ? 'cockpit' : 'chase'; },
  onHoverHold() {
    if (state.phase === 'flying') {
      state.hoverHold = !state.hoverHold;
      state.message = state.hoverHold ? 'Hover-hold engaged. Extra fuel burn.' : 'Hover-hold off. You have the aircraft.';
      state.messageUntil = state.time + 2.6;
    }
  },
  onPause() {
    if (state.phase === 'flying') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'flying';
  },
  onMute() { audio.toggleMute(); },
  onPointer() { audio.unlock(); },
});

// Screenshot scenes: real game states posed for the cover and dossier shots.
function poseShot(name) {
  startSortie(state);
  if (name === 'flight') {
    // Closing on Gate 2 with the ring ahead and the river below.
    Object.assign(state, { x: 2260, y: 1640, alt: 232, heading: 2.72, speed: 41,
      collective: 0.58, pitch: 0.3, roll: 0.24, gateIndex: 1, score: 400,
      fuel: 88, hull: 100, sortieTime: 74, rotor: 99 });
  } else if (name === 'cockpit') {
    Object.assign(state, { x: 2010, y: 2400, alt: 296, heading: -2.72, speed: 34,
      collective: 0.55, pitch: 0.18, roll: -0.16, gateIndex: 2, score: 800,
      fuel: 76, hull: 96, sortieTime: 158, rotor: 98, camera: 'cockpit' });
  } else if (name === 'landing') {
    // Final approach to the rim pad, both survivors aboard.
    Object.assign(state, { x: PAD.x - 60, y: PAD.y - 430, alt: PAD.alt + 64, heading: 3.02,
      speed: 17, vspeed: -2.4, collective: 0.47, pitch: 0.1, roll: 0.08,
      gateIndex: GATES.length, rescueIndex: 2, rescued: 2, score: 3400,
      fuel: 41, hull: 93, sortieTime: 386, rotor: 101 });
  } else {
    Object.assign(state, { phase: 'title', x: 2180, y: 980, alt: 220, heading: 3.34,
      speed: 30, pitch: 0.2, roll: 0.18, rotor: 100 });
  }
  state.message = ''; state.warning = '';
  radioReset(radio);
  updateRadio(radio, state, currentObjective(state));
  window.__shotReady = true;
}

// Losing the tab mid-sortie should not cost the aircraft: auto-pause.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.phase === 'flying') state.phase = 'paused';
});

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) poseShot(shot);

// Optional autopilot used to prove the sortie is completable end to end.
const autopilot = params.get('auto') === '1';
if (autopilot) startSortie(state);
function flyAutopilot(dt) {
  const obj = currentObjective(state);
  const bearing = Math.atan2(obj.x - state.x, -(obj.y - state.y));
  const rel = angleWrap(bearing - state.heading);
  input.rollRight = rel > 0.09; input.rollLeft = rel < -0.09;
  const dist = Math.hypot(obj.x - state.x, obj.y - state.y);
  const wantSpeed = obj.kind === 'gate' ? 42 : clamp(dist / 7, 1.5, 34);
  input.pitchDown = state.speed < wantSpeed - 2;
  input.pitchUp = state.speed > wantSpeed + 2;
  const wantAlt = obj.kind === 'pad' ? obj.alt + (dist > 170 ? 58 : dist > 75 ? 30 : 3) : obj.alt;
  state.collective = clamp(0.5 + (wantAlt - state.alt) * 0.0045 - state.vspeed * 0.022, 0.12, 0.88);
  input.collectiveUp = false; input.collectiveDown = false;
  state.hoverHold = obj.kind === 'rescue' && dist < 60;
  if (obj.kind === 'pad' && dist < 60) state.hoverHold = false;
  void dt;
}

function render() {
  const obj = currentObjective(state);
  ctx.save();
  if (state.shake > 0.05 && state.phase === 'flying') {
    ctx.translate((Math.random() - 0.5) * state.shake * 4, (Math.random() - 0.5) * state.shake * 4);
  }
  drawSkyAndCanyon(ctx, state);
  drawGroundObjects(ctx, state);
  drawFutureMarkers(ctx, state);
  drawObjective(ctx, state, obj);
  drawMist(ctx, state, project, VIEW);
  if (state.camera === 'chase') {
    drawShadow(ctx, state);
    drawHelicopter(ctx, state);
  } else {
    drawCockpit(ctx, state);
  }
  ctx.restore();

  if (state.phase === 'title') drawTitle(ctx, state);
  else {
    drawHud(ctx, state, obj);
    drawRadio(ctx, radio, state, VIEW);
    if (state.phase === 'paused') drawPaused(ctx);
    if (state.phase === 'landed' || state.phase === 'crashed') drawDebrief(ctx, state, sortieLog);
  }
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shot) {
    if (autopilot && state.phase === 'flying') flyAutopilot(dt);
    // Mouse drag banks the aircraft when no bank key is held.
    if (input.mouseRoll && !input.rollLeft && !input.rollRight) {
      state.roll += (input.mouseRoll * 0.5 - state.roll) * Math.min(1, dt * 3);
    }
    const before = `${state.gateIndex}/${state.rescueIndex}/${state.phase}`;
    stepFlight(state, input, dt);
    const after = `${state.gateIndex}/${state.rescueIndex}/${state.phase}`;
    if (after !== before && state.phase === 'flying') audio.confirm();
    if ((state.phase === 'landed' || state.phase === 'crashed') && before !== after) {
      if (state.phase === 'landed') audio.confirm(); else audio.thud();
    }
    if (state.warning && state.warning !== lastWarning) audio.warn();
    lastWarning = state.warning;
    const key = `${state.gateIndex}-${state.rescueIndex}`;
    if (key !== lastObjectiveKey) lastObjectiveKey = key;
    updateRadio(radio, state, currentObjective(state));
    const earned = updateSortieLog(sortieLog, state, currentObjective(state), dt);
    if (earned.length && state.phase === 'flying') {
      state.message = `Achievement unlocked: ${earned[earned.length - 1]}`;
      state.messageUntil = state.time + 3.4;
      audio.confirm();
    }
    audio.update(state);
  } else {
    state.time += dt; // rotor, flares and gates keep living in shot scenes
    state.gustPhase += dt;
  }
  render();
  window.__state = {
    phase: state.phase, gateIndex: state.gateIndex, rescueIndex: state.rescueIndex,
    rescued: state.rescued, score: state.score, fuel: Math.round(state.fuel),
    hull: Math.round(state.hull), alt: Math.round(state.alt), grade: state.grade,
  };
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
