// Pre-flight briefing: route legs, fuel planning and pilot notes computed
// from the mission layout, shown on the title screen and reused in the
// debrief so the plan and the flown sortie can be compared leg by leg.
import { WORLD, GATES, SURVIVORS, PAD, terrainHeight } from './config.js';
import { forecastLines } from './weather.js';

function leg(from, to, label) {
  const distance = Math.round(Math.hypot(to.x - from.x, to.y - from.y));
  const bearing = Math.round(((Math.atan2(to.x - from.x, to.y - from.y) * 180 / Math.PI) + 360) % 360);
  const climb = Math.round((to.alt ?? terrainHeight(to.x, to.y) + 46) - (from.alt ?? WORLD.start.alt));
  return { label, distance, bearing, climb, to };
}

export function routeLegs() {
  const legs = [];
  let from = { x: WORLD.start.x, y: WORLD.start.y, alt: WORLD.start.alt };
  for (const gate of GATES) {
    legs.push(leg(from, gate, gate.name));
    from = gate;
  }
  for (const survivor of SURVIVORS) {
    const hover = { x: survivor.x, y: survivor.y, alt: terrainHeight(survivor.x, survivor.y) + 46 };
    legs.push(leg(from, hover, `Winch hover · ${survivor.name}`));
    from = hover;
  }
  legs.push(leg(from, PAD, PAD.name));
  return legs;
}

export function routeTotals() {
  const legs = routeLegs();
  const distance = legs.reduce((sum, item) => sum + item.distance, 0);
  const climb = legs.reduce((sum, item) => sum + Math.max(0, item.climb), 0);
  return { legs, distance, climb };
}

// Rough fuel plan at a cruise of 40 m/s with hover time at each rescue and
// a reserve for the pad approach. Deliberately pessimistic: a plan that
// only just works on paper does not work in a gust front.
export function fuelPlan() {
  const { distance } = routeTotals();
  const cruiseSeconds = distance / 40;
  const hoverSeconds = SURVIVORS.length * 26;
  const approachSeconds = 42;
  const plannedSeconds = cruiseSeconds + hoverSeconds + approachSeconds;
  const burnPerSecond = 100 / WORLD.fuelSeconds;
  const plannedFuel = Math.min(100, plannedSeconds * burnPerSecond * 1.12);
  return {
    distance,
    cruiseSeconds: Math.round(cruiseSeconds),
    hoverSeconds,
    approachSeconds,
    plannedSeconds: Math.round(plannedSeconds),
    plannedFuel: Math.round(plannedFuel),
    reserveFuel: Math.round(100 - plannedFuel),
  };
}

export function briefingLines(time = 0) {
  const plan = fuelPlan();
  const lines = [];
  lines.push(`Route ${(plan.distance / 1000).toFixed(1)} km up the canyon, `
    + `${GATES.length} gates, ${SURVIVORS.length} winch rescues, rim pad finish.`);
  lines.push(`Fuel plan: about ${plan.plannedFuel}% for the sortie, `
    + `${plan.reserveFuel}% reserve if you fly the gates cleanly.`);
  lines.push('Hover slow inside each flare ring; hover-hold (H) steadies the '
    + 'aircraft but burns extra fuel.');
  lines.push('Land centred on the H, under 10 m/s, sinking gently. '
    + 'Arrive slow: the pad shelf is high and the rim gusts are real.');
  for (const line of forecastLines(time)) lines.push(line);
  return lines;
}

export function legSummaryLines() {
  return routeLegs().map((item, i) => {
    const climbText = item.climb > 8 ? `climb ${item.climb} m`
      : item.climb < -8 ? `descend ${-item.climb} m` : 'level';
    return `Leg ${i + 1}: ${item.label} — ${item.distance} m, `
      + `heading ${String(item.bearing).padStart(3, '0')}°, ${climbText}.`;
  });
}

export function pilotTips() {
  return [
    'Cyclic pitch is speed: nose down to hurry, nose up to arrive slow.',
    'Collective is climb, but pulling hard droops the rotor — watch RPM.',
    'Banked turns bleed speed; pedal yaw (Q/E) is for lining up the hover.',
    'Bird flocks circle fixed thermals. Give the chevrons a wide berth.',
    'Mist banks sit over the river early and burn off by the return leg.',
    'The canyon scope (bottom right) always shows the next objective ring.',
    'Cockpit view (C) puts five gauges in front of you for the pad approach.',
  ];
}

// Grade forecast from the current state, for pilots who want to know what
// the sortie is worth before committing to the final approach.
export function gradeForecast(state) {
  if (state.phase === 'landed') return state.grade;
  const hullScore = state.hull > 92 ? 2 : state.hull > 78 ? 1 : 0;
  const fuelScore = state.fuel > 34 ? 1 : 0;
  const rescueScore = state.rescued >= SURVIVORS.length ? 1 : 0;
  const total = hullScore + fuelScore + rescueScore;
  if (total >= 4) return 'S pace';
  if (total >= 3) return 'A pace';
  if (total >= 2) return 'B pace';
  return 'bring her home';
}
