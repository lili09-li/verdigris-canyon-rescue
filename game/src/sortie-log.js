// Sortie log: achievements, landmark spotting and a score breakdown that
// explains where every point came from. The flight model stays in charge of
// physics and objectives; this module only watches the state each frame and
// remembers the moments a pilot would write in the logbook afterwards.

export const LANDMARKS = [
  { x: 2050, y: 1250, name: 'River Bend survey ring', note: 'First gate over the jade river.' },
  { x: 2380, y: 1980, name: 'Ochre Arch', note: 'Wind-polished arch on the east wall.' },
  { x: 1760, y: 2320, name: 'Ana\'s ledge', note: 'Climber Ana waited here with a yellow flare.' },
  { x: 1900, y: 2720, name: 'Twin Mesas', note: 'Two flat-topped sentinels mid-canyon.' },
  { x: 2520, y: 3080, name: 'Bo\'s survey cairn', note: 'Surveyor Bo marked the rim route from here.' },
  { x: 2260, y: 3380, name: 'Rim Light gate', note: 'Last ring, catching the first direct sun.' },
  { x: 2140, y: 3820, name: 'Rim Hospital Pad H', note: 'Home plate above the canyon.' },
];

const ACHIEVEMENTS = [
  {
    id: 'first-gate', title: 'Threading the Needle',
    detail: 'Cleared the first survey gate.',
    test: (s) => s.gateIndex >= 1,
  },
  {
    id: 'all-gates', title: 'Survey Complete',
    detail: 'Cleared all four survey gates.',
    test: (s) => s.gateIndex >= 4,
  },
  {
    id: 'first-rescue', title: 'Winch Hand',
    detail: 'Brought the first survivor aboard.',
    test: (s) => s.rescued >= 1,
  },
  {
    id: 'both-aboard', title: 'Nobody Left on the Wall',
    detail: 'Both survivors are aboard Kestrel-9.',
    test: (s) => s.rescued >= 2,
  },
  {
    id: 'steady-hover', title: 'Steady Hand',
    detail: 'Held a winch hover without hover-hold assist.',
    test: (s, log) => log.steadyHoverSeconds >= 3,
  },
  {
    id: 'clean-hull', title: 'Not a Scratch',
    detail: 'Reached the pad with the hull untouched.',
    test: (s) => s.phase === 'landed' && s.hull >= 100,
  },
  {
    id: 'fuel-to-spare', title: 'Fuel to Spare',
    detail: 'Landed with more than a third of the tank left.',
    test: (s) => s.phase === 'landed' && s.fuel > 34,
  },
  {
    id: 'centred', title: 'On the H',
    detail: 'Touched down near the centre of the pad.',
    test: (s, log) => s.phase === 'landed' && log.padCentring > 0.55,
  },
  {
    id: 'bird-dodger', title: 'Bird Dodger',
    detail: 'Finished the sortie without a bird strike.',
    test: (s) => s.phase === 'landed' && s.birdsHit === 0,
  },
  {
    id: 'dawn-patrol', title: 'Dawn Patrol',
    detail: 'Spotted five canyon landmarks in one sortie.',
    test: (s, log) => log.spotted.size >= 5,
  },
];

export function createSortieLog() {
  return {
    earned: new Map(),
    spotted: new Set(),
    events: [],
    steadyHoverSeconds: 0,
    padCentring: 0,
    peakAltitude: 0,
    peakSpeed: 0,
    closestGate: Infinity,
    lastGateIndex: 0,
    lastRescued: 0,
  };
}

function stamp(seconds) {
  const mm = Math.floor(seconds / 60);
  const ss = String(Math.floor(seconds % 60)).padStart(2, '0');
  return `${mm}:${ss}`;
}

function record(log, state, text) {
  log.events.push({ at: state.sortieTime, text });
  if (log.events.length > 14) log.events.shift();
}

// Called once per frame from the game loop. Returns achievement titles that
// were earned this frame so the caller can toast them on the radio line.
export function updateSortieLog(log, state, objective, dt) {
  const fresh = [];
  if (state.phase !== 'flying' && state.phase !== 'landed') return fresh;

  log.peakAltitude = Math.max(log.peakAltitude, state.alt);
  log.peakSpeed = Math.max(log.peakSpeed, Math.abs(state.speed));

  if (objective && objective.kind === 'gate') {
    const d = Math.hypot(state.x - objective.x, state.y - objective.y);
    log.closestGate = Math.min(log.closestGate, Math.abs(state.alt - objective.alt) + d * 0.1);
  }

  if (state.winch > 0 && !state.hoverHold && Math.abs(state.speed) < 13) {
    log.steadyHoverSeconds += dt;
  }

  if (state.gateIndex > log.lastGateIndex) {
    log.lastGateIndex = state.gateIndex;
    record(log, state, `Gate ${state.gateIndex} cleared at ${stamp(state.sortieTime)}.`);
  }
  if (state.rescued > log.lastRescued) {
    log.lastRescued = state.rescued;
    record(log, state, `Survivor ${state.rescued} winched aboard at ${stamp(state.sortieTime)}.`);
  }

  for (const mark of LANDMARKS) {
    if (log.spotted.has(mark.name)) continue;
    if (Math.hypot(state.x - mark.x, state.y - mark.y) < 260) {
      log.spotted.add(mark.name);
      record(log, state, `Spotted ${mark.name}.`);
    }
  }

  if (state.phase === 'landed') {
    const pad = LANDMARKS[LANDMARKS.length - 1];
    log.padCentring = Math.max(0, 1 - Math.hypot(state.x - pad.x, state.y - pad.y) / 58);
  }

  for (const award of ACHIEVEMENTS) {
    if (log.earned.has(award.id)) continue;
    if (award.test(state, log)) {
      log.earned.set(award.id, { ...award, at: state.sortieTime });
      fresh.push(award.title);
      record(log, state, `Achievement: ${award.title}.`);
    }
  }
  return fresh;
}

export function scoreBreakdown(state) {
  const rows = [];
  rows.push({ label: `Survey gates (${state.gateIndex} × 400)`, points: state.gateIndex * 400 });
  rows.push({ label: `Winch rescues (${state.rescued} × 900)`, points: state.rescued * 900 });
  if (state.phase === 'landed') {
    rows.push({ label: 'Landing base', points: 700 });
    rows.push({ label: 'Fuel remaining bonus', points: Math.round(state.fuel * 6) });
    rows.push({ label: 'Hull condition bonus', points: Math.round(state.hull * 4) });
    const rest = state.score - rows.reduce((sum, row) => sum + row.points, 0);
    if (rest !== 0) rows.push({ label: 'Pad centring bonus', points: rest });
  }
  rows.push({ label: 'Total', points: state.score });
  return rows;
}

export function debriefLines(log, state) {
  const lines = [];
  lines.push(`Landmarks spotted: ${log.spotted.size} / ${LANDMARKS.length}`);
  lines.push(`Achievements: ${log.earned.size} / ${ACHIEVEMENTS.length}`
    + (log.earned.size ? ` — ${[...log.earned.values()].map((a) => a.title).join(', ')}` : ''));
  lines.push(`Peak altitude ${Math.round(log.peakAltitude)} m · peak speed ${Math.round(log.peakSpeed * 1.94)} kt`);
  if (log.events.length) {
    lines.push(`Logbook: ${log.events[log.events.length - 1].text}`);
  }
  void state;
  return lines;
}

export function checklistLines(state) {
  const gateMark = (i) => (state.gateIndex > i ? '✓' : state.gateIndex === i ? '▸' : '·');
  const rescueMark = (i) => (state.rescued > i ? '✓' : state.gateIndex >= 4 && state.rescueIndex === i ? '▸' : '·');
  return [
    `${gateMark(0)} Gate 1  ${gateMark(1)} Gate 2  ${gateMark(2)} Gate 3  ${gateMark(3)} Gate 4`,
    `${rescueMark(0)} Ana  ${rescueMark(1)} Bo  ${state.phase === 'landed' ? '✓' : '·'} Rim pad`,
  ];
}
