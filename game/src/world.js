// The valley: deterministic terrain, a winding river, sky-rings, Ember Field.
// Everything is a pure function of (x, z) so the world never needs storing.

import { clamp } from './config.js';

// Small deterministic hash noise, smooth enough for hills.
function hash(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}
function smoothNoise(x, z, scale) {
  const gx = x / scale, gz = z / scale;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

// The river centreline wanders east-west as it runs down the valley.
export function riverX(z) {
  return Math.sin(z * 0.00042) * 260 + Math.sin(z * 0.00131 + 1.7) * 90;
}

// Ember Field: a flat shelf the terrain is pressed down to near the strip.
export const RUNWAY = { x: 0, zStart: 0, length: 760, width: 64, elevation: 42 };
export function runwayZ(mission) {
  return 1400 + mission.rings * mission.ringSpacing + 900;
}

export function terrainHeight(x, z, mission) {
  const relief = mission ? mission.relief : 1;
  // Valley walls rise away from the centreline; the floor stays flyable.
  const wall = Math.pow(clamp((Math.abs(x) - 420) / 900, 0, 1.6), 1.7) * 340 * relief;
  const hills = smoothNoise(x, z, 520) * 120 * relief
              + smoothNoise(x + 9000, z, 210) * 46 * relief
              + smoothNoise(x, z + 5000, 90) * 12;
  let h = 18 + wall + hills * clamp(Math.abs(x) / 700, 0.25, 1);
  // Carve the river channel.
  const rd = Math.abs(x - riverX(z));
  if (rd < 130) h = Math.min(h, 14 + (rd / 130) * 26 + smoothNoise(x, z, 300) * 6);
  // Flatten the airfield shelf.
  if (mission) {
    const rz = runwayZ(mission);
    const dx = Math.abs(x - RUNWAY.x), dz = z - rz;
    if (dz > -420 && dz < RUNWAY.length + 420 && dx < 420) {
      const t = clamp(1 - Math.max(dx - 150, Math.abs(dz - RUNWAY.length / 2) - RUNWAY.length / 2 - 160, 0) / 260, 0, 1);
      h = h * (1 - t) + RUNWAY.elevation * t;
    }
  }
  return h;
}

export function groundKind(x, z, h, mission) {
  // The airfield shelf is mown grass, never river, whatever the centreline says.
  if (mission && Math.abs(x) < 190 && z > runwayZ(mission) - 260 && z < runwayZ(mission) + RUNWAY.length + 260) {
    return 'field';
  }
  const rd = Math.abs(x - riverX(z));
  if (rd < 62) return 'river';
  if (rd < 92) return 'bank';
  if (h > 235 * (mission ? mission.relief : 1)) return 'rock';
  const patch = smoothNoise(x + 3000, z + 3000, 340);
  if (patch > 0.68) return 'dry';
  if (patch < 0.34) return 'hill';
  return 'field';
}

// Rings are laid out once per sortie: a slalom that rewards planning the turn.
export function buildCourse(mission, seed = 7) {
  const rings = [];
  let s = seed * 2654435761 % 4294967296;
  const rand = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  let x = 0, y = 210;
  for (let i = 0; i < mission.rings; i++) {
    const z = 1300 + i * mission.ringSpacing;
    x = clamp(x + (rand() - 0.5) * 620, -430, 430);
    y = clamp(y + (rand() - 0.5) * 190, 130, 330);
    // Keep low rings clear of the ground they hang over.
    y = Math.max(y, terrainHeight(x, z, mission) + mission.ringRadius + 34);
    rings.push({ x, y, z, r: mission.ringRadius, taken: false, missed: false, pulse: rand() * 6.28 });
  }
  const rz = runwayZ(mission);
  const cargoZone = mission.cargo
    ? { x: clamp(rings[4].x + 160, -380, 380), z: rings[4].z + 430, r: 130 }
    : null;
  if (cargoZone) cargoZone.y = terrainHeight(cargoZone.x, cargoZone.z, mission);
  return { rings, runway: { ...RUNWAY, zStart: rz }, cargoZone, finishZ: rz + RUNWAY.length };
}

// Scattered dressing: pines on the slopes, farmhouses on the floor, clouds above.
// Positions are generated per 400 m tile from the same hash, so they are stable.
export function tileProps(tileZ, mission) {
  const props = [];
  for (let i = 0; i < 26; i++) {
    const hx = hash(tileZ * 31 + i, 17), hz = hash(tileZ * 57 + i, 91);
    const x = (hx - 0.5) * 2100;
    const z = tileZ * 400 + hz * 400;
    const h = terrainHeight(x, z, mission);
    if (Math.abs(x - riverX(z)) < 80) continue;
    if (mission && Math.abs(z - runwayZ(mission) - 380) < 620 && Math.abs(x) < 260) continue;
    props.push({ kind: h > 150 || Math.abs(x) > 520 ? 'pine' : (i % 9 === 0 ? 'house' : 'pine'),
                 x, z, y: h, size: 13 + hash(i, tileZ) * 12, lean: hash(i * 3, tileZ) - 0.5 });
  }
  return props;
}

export function cloudField(planeZ) {
  const clouds = [];
  const base = Math.floor(planeZ / 700);
  for (let t = base - 1; t < base + 7; t++) {
    for (let i = 0; i < 3; i++) {
      clouds.push({
        x: (hash(t * 13 + i, 5) - 0.5) * 2600,
        y: 470 + hash(t * 29 + i, 9) * 230,
        z: t * 700 + hash(t * 7 + i, 3) * 700,
        w: 130 + hash(t + i, 21) * 180,
      });
    }
  }
  return clouds;
}
