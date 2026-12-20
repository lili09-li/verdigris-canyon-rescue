// Flight model and mission logic for Kestrel-9, the rescue helicopter.
// Deliberately readable arcade physics: collective trades climb against
// rotor load, cyclic pitch trades speed against altitude, banked turns bleed
// speed, and a winch rescue demands a disciplined slow hover in gusty air.
import { WORLD, GATES, SURVIVORS, PAD, BIRDS, SCORE, terrainHeight, clamp, angleWrap } from './config.js';
import { windAt, mistAt, weatherLabel } from './weather.js';

export function createState() {
  return {
    phase: 'title',            // title | flying | paused | landed | crashed
    time: 0, sortieTime: 0,
    x: WORLD.start.x, y: WORLD.start.y, alt: WORLD.start.alt,
    heading: WORLD.start.heading, speed: 26, vspeed: 0,
    collective: 0.52, pitch: 0, roll: 0, yawRate: 0, rotor: 100,
    fuel: 100, hull: 100, camera: 'chase', hoverHold: false,
    gateIndex: 0, rescueIndex: 0, winch: 0, rescued: 0,
    score: 0, message: '', messageUntil: 0, warning: '',
    gust: 0, gustPhase: 0, shake: 0, grade: '', debrief: [],
    birdsHit: 0, hardTouch: false,
  };
}

export function currentObjective(s) {
  if (s.gateIndex < GATES.length) {
    const g = GATES[s.gateIndex];
    return { kind: 'gate', ...g, label: g.name, hint: 'Thread the glowing ring at its altitude' };
  }
  if (s.rescueIndex < SURVIVORS.length) {
    const v = SURVIVORS[s.rescueIndex];
    return { kind: 'rescue', ...v, alt: terrainHeight(v.x, v.y) + 46, r: 70,
      label: `Winch rescue · ${v.name}`, hint: 'Hover slow and steady inside the flare ring' };
  }
  return { kind: 'pad', ...PAD, label: PAD.name, hint: 'Land centred, slow, with a gentle sink rate' };
}

function say(s, text, seconds = 3.2) {
  s.message = text;
  s.messageUntil = s.time + seconds;
}

export function startSortie(s) {
  const fresh = createState();
  Object.assign(s, fresh, { phase: 'flying' });
  say(s, 'Kestrel-9 airborne. Gate 1 ahead — mind the canyon walls.', 4);
}

export function stepFlight(s, input, dt) {
  s.time += dt;
  s.gustPhase += dt;
  s.gust = Math.sin(s.gustPhase * 0.7) * 0.6 + Math.sin(s.gustPhase * 1.9 + 1.3) * 0.4;
  if (s.phase !== 'flying') return;
  s.sortieTime += dt;

  // --- controls -----------------------------------------------------------
  const pitchIn = (input.pitchDown ? 1 : 0) - (input.pitchUp ? 1 : 0);
  const rollIn = (input.rollRight ? 1 : 0) - (input.rollLeft ? 1 : 0);
  const collIn = (input.collectiveUp ? 1 : 0) - (input.collectiveDown ? 1 : 0);
  s.pitch += (pitchIn * 0.42 - s.pitch) * Math.min(1, dt * 3.2);
  s.roll += (rollIn * 0.55 - s.roll) * Math.min(1, dt * 3.0);
  s.collective = clamp(s.collective + collIn * dt * 0.55, 0, 1);
  if (input.wheel) { s.collective = clamp(s.collective + input.wheel * 0.05, 0, 1); input.wheel = 0; }

  if (s.hoverHold) {
    // Assisted hover: damps speed and holds altitude, at extra fuel cost.
    s.speed += (0 - s.speed) * Math.min(1, dt * 0.8);
    s.vspeed += (0 - s.vspeed) * Math.min(1, dt * 1.6);
    s.fuel -= dt * 0.55;
  }

  // --- rotor and energy ---------------------------------------------------
  const load = s.collective * 0.72 + Math.abs(s.roll) * 0.34 + Math.max(0, s.pitch) * 0.22;
  s.rotor = clamp(104 - load * 26 + (s.speed > 8 ? 3 : 0), 68, 112);
  const lift = (s.collective - 0.5) * 19 + (s.rotor - 100) * 0.14;
  s.vspeed += (lift - s.pitch * s.speed * 0.055 - s.vspeed * 0.55) * dt * 2.1;
  s.vspeed = clamp(s.vspeed, -22, 18);

  const thrust = s.pitch * 26 - Math.abs(s.roll) * 7 - s.speed * 0.16;
  s.speed = clamp(s.speed + thrust * dt, -6, 68);
  const turnAuthority = 0.32 + Math.min(1, Math.abs(s.speed) / 34) * 0.75;
  s.yawRate = s.roll * turnAuthority + ((input.yawRight ? 1 : 0) - (input.yawLeft ? 1 : 0)) * 0.35;
  s.heading = angleWrap(s.heading + s.yawRate * dt);

  const gustPush = s.gust * (s.alt > 300 ? 3.4 : 1.7);
  // Travelling weather fronts add a real wind field on top of the local
  // gust ripple: the HUD reports the same wind the airframe feels here.
  const wind = windAt(s.x, s.y, s.alt, s.time, WORLD.size);
  s.wind = wind;
  s.mist = mistAt(s.x, s.y, s.alt, s.time);
  s.weather = weatherLabel(wind, s.alt);
  const windDrift = s.hoverHold ? 0.12 : 0.32;
  s.x += (Math.sin(s.heading) * s.speed + gustPush * 0.35 + wind.east * windDrift) * dt;
  s.y += (-Math.cos(s.heading) * s.speed + gustPush * 0.18 + wind.north * windDrift) * dt;
  s.alt += s.vspeed * dt;
  s.x = clamp(s.x, 90, WORLD.size - 90);
  s.y = clamp(s.y, 90, WORLD.size - 90);
  s.alt = Math.min(s.alt, WORLD.ceiling);

  // --- consumables and warnings ------------------------------------------
  s.fuel = Math.max(0, s.fuel - dt * (100 / WORLD.fuelSeconds) * (0.75 + s.collective * 0.7));
  const ground = terrainHeight(s.x, s.y);
  const agl = s.alt - ground;
  s.warning = '';
  if (s.fuel <= 0) { s.warning = 'FUEL EMPTY — ROTOR SPOOLING DOWN'; s.collective = Math.max(0, s.collective - dt * 0.2); }
  else if (s.fuel < 18) s.warning = 'LOW FUEL';
  else if (agl < 26 && s.vspeed < -6) s.warning = 'SINK RATE — PULL COLLECTIVE';
  else if (s.rotor < 82) s.warning = 'ROTOR RPM LOW — EASE THE COLLECTIVE';
  else if (Math.abs(s.gust) > 0.92 && s.alt > 300) s.warning = 'RIM GUSTS';
  s.shake = clamp(Math.abs(s.gust) * 0.35 + (s.speed > 56 ? 0.5 : 0) + (s.rotor < 84 ? 0.6 : 0), 0, 1.4);

  // --- birds --------------------------------------------------------------
  for (const flock of BIRDS) {
    const bx = flock.cx + Math.cos(s.time * flock.speed + flock.phase) * flock.radius;
    const by = flock.cy + Math.sin(s.time * flock.speed + flock.phase) * flock.radius;
    if (Math.hypot(s.x - bx, s.y - by) < 34 && Math.abs(s.alt - flock.alt) < 26 && s.time - (s.lastBird || -9) > 4) {
      s.lastBird = s.time; s.birdsHit += 1; s.hull -= 7; s.shake = 1.6;
      say(s, 'Bird strike! Hull stressed — keep clear of the flocks.');
    }
  }

  // --- objective ----------------------------------------------------------
  const obj = currentObjective(s);
  const dist = Math.hypot(s.x - obj.x, s.y - obj.y);
  if (obj.kind === 'gate') {
    if (dist < obj.r && Math.abs(s.alt - obj.alt) < 46) {
      s.gateIndex += 1; s.score += SCORE.gate;
      say(s, s.gateIndex < GATES.length
        ? `${obj.name} cleared. Next gate on the scope.`
        : 'All gates cleared. Two climbers are waiting on the walls.');
    }
  } else if (obj.kind === 'rescue') {
    const steady = dist < obj.r && agl > 22 && agl < 95 && Math.abs(s.speed) < 13 && Math.abs(s.vspeed) < 5;
    if (steady) {
      s.winch = Math.min(1, s.winch + dt / 3.4);
      if (s.winch >= 1) {
        s.rescueIndex += 1; s.rescued += 1; s.winch = 0; s.score += SCORE.rescue;
        say(s, s.rescueIndex < SURVIVORS.length
          ? `${obj.name} is aboard. One more flare on the scope.`
          : 'Both survivors aboard. Bring them home to the rim pad.');
      }
    } else {
      s.winch = Math.max(0, s.winch - dt / 6);
    }
  }

  // --- ground contact -----------------------------------------------------
  if (agl <= 2.5) {
    const onPad = obj.kind === 'pad' && Math.hypot(s.x - PAD.x, s.y - PAD.y) < PAD.r;
    const gentle = s.vspeed > -5.5 && Math.abs(s.speed) < 10 && Math.abs(s.roll) < 0.3;
    if (onPad && gentle) {
      s.phase = 'landed'; s.alt = PAD.alt + 2.5; s.speed = 0; s.vspeed = 0;
      const centre = 1 - Math.hypot(s.x - PAD.x, s.y - PAD.y) / PAD.r;
      s.score += Math.round(SCORE.landingBase + centre * 500 + s.fuel * 6 + s.hull * 4);
      s.grade = s.hull > 92 && s.fuel > 34 && centre > 0.55 ? 'S'
        : s.hull > 78 && centre > 0.3 ? 'A' : 'B';
      s.debrief = [
        `Survivors delivered: ${s.rescued} / ${SURVIVORS.length}`,
        `Sortie time: ${Math.floor(s.sortieTime / 60)}:${String(Math.floor(s.sortieTime % 60)).padStart(2, '0')}`,
        `Fuel remaining: ${Math.round(s.fuel)}% · Hull: ${Math.round(s.hull)}%`,
        `Pad centring: ${Math.round(centre * 100)}% · Bird strikes: ${s.birdsHit}`,
      ];
    } else if (gentle && agl > -4 && s.vspeed > -3) {
      // A soft touch on open ground: bounce back into the air, hull complains.
      s.alt = ground + 6; s.vspeed = 3.5; s.hull -= 4; s.hardTouch = true;
      say(s, 'Skids brushed the canyon floor. Climb away, Kestrel-9.');
    } else {
      s.phase = 'crashed'; s.hull = Math.max(0, s.hull - 55);
      s.debrief = [
        onPad ? 'The pad was right there — arrive slower and flatter.' : 'The canyon wall always wins an argument.',
        `Gates cleared: ${s.gateIndex} / ${GATES.length} · Survivors aboard: ${s.rescued}`,
        `Hull at impact: ${Math.round(s.hull)}%`,
      ];
    }
  }
  if (s.hull <= 0 && s.phase === 'flying') {
    s.phase = 'crashed';
    s.debrief = ['Kestrel-9 could not stay airborne.', `Score banked: ${s.score}`];
  }
}
