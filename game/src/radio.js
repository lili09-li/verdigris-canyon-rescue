// Radio traffic for Kestrel-9: a small callout queue that turns sortie
// events into tower, crew and survivor transmissions, drawn as a fading
// log in the corner of the HUD. Lines are written for this canyon and this
// mission; the queue keeps the newest few and ages them out quietly.

const SPEAKERS = {
  tower: { name: 'RIM TOWER', colour: '#8fd0ff' },
  crew: { name: 'CREW CHIEF', colour: '#7ee2a8' },
  ana: { name: 'CLIMBER ANA', colour: '#ffcf4d' },
  bo: { name: 'SURVEYOR BO', colour: '#ff7a59' },
  kestrel: { name: 'KESTREL-9', colour: '#ffffff' },
};

const SCRIPT = {
  takeoff: [
    ['tower', 'Kestrel-9, rim tower. Wind light, canyon is yours.'],
    ['kestrel', 'Airborne. Survey gates first, then the walls.'],
  ],
  gate1: [['crew', 'Gate 1 clean. River Bend behind us.']],
  gate2: [['tower', 'Ochre Arch gate logged. Gusts building mid-canyon.']],
  gate3: [['crew', 'Twin Mesas cleared. Flares should be visible soon.']],
  gate4: [['tower', 'All gates complete. Two climbers still waiting.']],
  anaSpotted: [['ana', 'Kestrel, I see you! Yellow flare, east ledge.']],
  anaAboard: [
    ['ana', 'I am aboard. Thank you — Bo is further north.'],
    ['crew', 'Ana secure. Winch cable stowed.'],
  ],
  boSpotted: [['bo', 'Orange flare here. Mind the cairn rocks below.']],
  boAboard: [
    ['bo', 'Both of us aboard. Hospital pad, please.'],
    ['tower', 'Pad H is clear, Kestrel-9. Bring them home.'],
  ],
  lowFuel: [['crew', 'Fuel is getting honest back here. No detours.']],
  birdStrike: [['crew', 'Bird strike! Hull took it, we are still flying.']],
  hoverHold: [['kestrel', 'Hover-hold engaged. Holding over the flare.']],
  landed: [['tower', 'Touchdown on Pad H. Medical team is rolling.']],
  crashed: [['tower', 'Kestrel-9, tower. Say again your position…']],
};

export function createRadio() {
  return { queue: [], heard: new Set(), lastWarning: '' };
}

export function radioSay(radio, event, time) {
  const lines = SCRIPT[event];
  if (!lines || radio.heard.has(event)) return false;
  radio.heard.add(event);
  for (const [speaker, text] of lines) {
    radio.queue.push({ speaker, text, at: time });
  }
  while (radio.queue.length > 5) radio.queue.shift();
  return true;
}

export function radioReset(radio) {
  radio.queue.length = 0;
  radio.heard.clear();
  radio.lastWarning = '';
}

// Watch the state each frame and fire scripted calls as events happen, so
// the main loop only has to hand over the state it already has.
export function updateRadio(radio, state, objective) {
  if (state.phase === 'flying') {
    radioSay(radio, 'takeoff', state.time);
    if (state.gateIndex >= 1) radioSay(radio, 'gate1', state.time);
    if (state.gateIndex >= 2) radioSay(radio, 'gate2', state.time);
    if (state.gateIndex >= 3) radioSay(radio, 'gate3', state.time);
    if (state.gateIndex >= 4) radioSay(radio, 'gate4', state.time);
    if (objective && objective.kind === 'rescue') {
      const d = Math.hypot(state.x - objective.x, state.y - objective.y);
      if (d < 420 && state.rescueIndex === 0) radioSay(radio, 'anaSpotted', state.time);
      if (d < 420 && state.rescueIndex === 1) radioSay(radio, 'boSpotted', state.time);
    }
    if (state.rescued >= 1) radioSay(radio, 'anaAboard', state.time);
    if (state.rescued >= 2) radioSay(radio, 'boAboard', state.time);
    if (state.fuel < 18) radioSay(radio, 'lowFuel', state.time);
    if (state.birdsHit > 0) radioSay(radio, 'birdStrike', state.time);
    if (state.hoverHold) radioSay(radio, 'hoverHold', state.time);
  }
  if (state.phase === 'landed') radioSay(radio, 'landed', state.time);
  if (state.phase === 'crashed') radioSay(radio, 'crashed', state.time);
  radio.queue = radio.queue.filter((line) => state.time - line.at < 26);
}

export function drawRadio(ctx, radio, state, view) {
  const lines = radio.queue.slice(-3);
  if (!lines.length || state.phase === 'title') return;
  const width = 392;
  const x = 18;
  const y = 156;
  ctx.save();
  ctx.fillStyle = 'rgba(10,20,28,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, 26 + lines.length * 23, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,200,220,0.30)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, width, 26 + lines.length * 23, 10);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a9c4d6';
  ctx.font = '700 11.5px "Segoe UI", sans-serif';
  ctx.fillText('RADIO · CANYON COMMON 118.7', x + 14, y + 18);
  lines.forEach((line, i) => {
    const age = state.time - line.at;
    const alpha = age > 20 ? Math.max(0.25, 1 - (age - 20) / 6) : 1;
    const speaker = SPEAKERS[line.speaker] || SPEAKERS.kestrel;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = speaker.colour;
    ctx.font = '800 12.5px "Segoe UI", sans-serif';
    ctx.fillText(speaker.name, x + 14, y + 42 + i * 23);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '600 12.5px "Segoe UI", sans-serif';
    ctx.fillText(line.text, x + 104, y + 42 + i * 23);
  });
  ctx.restore();
  void view;
}
