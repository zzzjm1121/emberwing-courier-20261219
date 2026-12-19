// Emberwing Courier — mission catalogue and shared tuning.
// Three sorties over the same valley, each asking for a different kind of flying.

export const VIEW = { width: 1280, height: 720, focal: 820 };

export const PLANE = {
  minSpeed: 38,          // knots, below this the wing gives up
  stallSpeed: 58,
  cruiseSpeed: 118,
  maxSpeed: 196,
  boostSpeed: 238,
  climbRate: 26,         // metres per second at full pitch and cruise
  turnRate: 34,          // degrees of heading per second at full bank
  fuelBurn: 0.55,        // percent per second at full throttle
  boostBurn: 2.6,
};

export const MISSIONS = [
  {
    id: 'ring-run',
    name: '1 · Ring Run at Dawn',
    brief: 'Thread 8 sky-rings over the river, then land on Ember Field.',
    rings: 8,
    ringRadius: 46,
    ringSpacing: 620,
    relief: 1.0,
    wind: 0,
    turbulence: 0,
    fuel: 100,
    cargo: false,
    par: 150,
    palette: {
      skyTop: '#2e5f9e', skyMid: '#7db3dd', skyLow: '#f6cf9a',
      sun: '#fff3c4', sunX: 0.78, sunY: 0.20,
      far: '#6d8fb4', hill: '#4d7a52', field: '#79a75a', dry: '#c2b06a',
      rock: '#8a7a68', river: '#3f8fb8', cloud: 'rgba(255,250,238,.92)',
    },
  },
  {
    id: 'canyon-mail',
    name: '2 · Canyon Mail',
    brief: '10 low rings through the gorge. Drop the mail crate (X) on the marked meadow, then land.',
    rings: 10,
    ringRadius: 40,
    ringSpacing: 560,
    relief: 1.55,
    wind: 7,
    turbulence: 0.35,
    fuel: 92,
    cargo: true,
    par: 185,
    palette: {
      skyTop: '#3a6ea8', skyMid: '#9cc3e2', skyLow: '#f2ddae',
      sun: '#fff7d6', sunX: 0.22, sunY: 0.16,
      far: '#7d94b0', hill: '#5d7d4a', field: '#8aa85c', dry: '#cdb26e',
      rock: '#9a7a5c', river: '#4799bd', cloud: 'rgba(255,252,244,.9)',
    },
  },
  {
    id: 'storm-landing',
    name: '3 · Storm Landing at Dusk',
    brief: '6 rings in gusting dusk air on a short tank. Bring her home gentle.',
    rings: 6,
    ringRadius: 44,
    ringSpacing: 600,
    relief: 1.15,
    wind: -11,
    turbulence: 1.0,
    fuel: 56,
    cargo: false,
    par: 130,
    palette: {
      skyTop: '#2c2a55', skyMid: '#7a4a72', skyLow: '#f08a4b',
      sun: '#ffd9a0', sunX: 0.5, sunY: 0.34,
      far: '#4c466e', hill: '#3c5a48', field: '#5d7d4e', dry: '#a8895a',
      rock: '#6e5c55', river: '#4a6f9e', cloud: 'rgba(70,54,84,.88)',
    },
  },
];

export const GRADES = [
  [5200, 'S — Sky Postmaster'],
  [4200, 'A — Emberwing Ace'],
  [3200, 'B — Valley Regular'],
  [2100, 'C — Licensed, Barely'],
  [0, 'D — The Post Office Apologises'],
];

export function gradeFor(score) {
  for (const [floor, label] of GRADES) if (score >= floor) return label;
  return GRADES[GRADES.length - 1][1];
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapHeading = (deg) => ((deg % 360) + 360) % 360;
export function headingName(deg) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(wrapHeading(deg) / 45) % 8];
}
