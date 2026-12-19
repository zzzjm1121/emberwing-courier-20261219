// Flight model: throttle, pitch, bank and the consequences of each.
// Forgiving like a mail plane should be, but stall, fuel and terrain all bite.

import { PLANE, clamp, wrapHeading } from './config.js';
import { terrainHeight } from './world.js';

export function createPlane(mission) {
  return {
    x: 0, y: 235, z: 0,
    heading: 0,          // degrees, 0 = down the valley
    pitch: 0,            // -1 nose down .. 1 nose up
    roll: 0,             // -1 left bank .. 1 right bank
    speed: 112,          // knots
    throttle: 0.62,
    vy: 0,               // vertical speed m/s
    fuel: mission.fuel,
    hull: 100,
    gear: false,
    flaps: false,
    boost: false,
    stalled: false,
    landed: false,
    crashed: false,
    shake: 0,
    propAngle: 0,
  };
}

// controls: { pitch, roll, throttleDelta, boost } each in [-1, 1] / boolean.
export function stepFlight(plane, controls, mission, dt, time) {
  const p = plane;
  if (p.landed || p.crashed) return [];

  const events = [];
  p.throttle = clamp(p.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  p.boost = controls.boost && p.fuel > 0.5;

  // Gusts push the nose and wings around in rough air.
  const gust = mission.turbulence;
  const gustPitch = Math.sin(time * 2.1) * 0.10 * gust + Math.sin(time * 5.7) * 0.05 * gust;
  const gustRoll = Math.sin(time * 1.6 + 2.0) * 0.14 * gust;

  const authority = clamp(p.speed / 95, 0.35, 1.15);
  p.pitch += ((controls.pitch + gustPitch) - p.pitch) * Math.min(1, dt * 3.2);
  p.roll += ((controls.roll + gustRoll) - p.roll) * Math.min(1, dt * 2.6);
  p.pitch = clamp(p.pitch, -1, 1);
  p.roll = clamp(p.roll, -1, 1);

  // Bank turns the nose; a steep bank bleeds speed and drops the nose.
  p.heading = wrapHeading(p.heading + p.roll * PLANE.turnRate * authority * dt);
  const bankLoss = Math.abs(p.roll) * 7;

  // Energy: throttle and dive add speed, climb and drag take it away.
  const thrust = p.fuel > 0 ? p.throttle : 0;
  const target = PLANE.minSpeed + thrust * (PLANE.maxSpeed - PLANE.minSpeed)
               + (p.boost ? PLANE.boostSpeed - PLANE.maxSpeed : 0)
               - p.pitch * 34 - bankLoss - (p.gear ? 9 : 0) - (p.flaps ? 13 : 0);
  p.speed += (target - p.speed) * Math.min(1, dt * (target > p.speed ? 0.32 : 0.5));
  p.speed = clamp(p.speed, 24, PLANE.boostSpeed + 30);

  // Stall: too slow with the nose up and the wing stops flying.
  const wasStalled = p.stalled;
  p.stalled = p.speed < PLANE.stallSpeed + (p.flaps ? -9 : 0) && p.pitch > -0.25;
  if (p.stalled) {
    p.shake = Math.max(p.shake, 0.55);
    if (!wasStalled) events.push('stall');
  }

  const lift = clamp((p.speed - 34) / 70, 0, 1.25);
  p.vy = p.pitch * PLANE.climbRate * lift * authority
       - (p.stalled ? 17 : 0)
       - Math.abs(p.roll) * 3.2
       + (p.flaps ? 1.1 : 0)
       // Slow with the gear down, she settles whether you ask or not.
       - (p.gear ? clamp((78 - p.speed) / 30, 0, 1) * 3.4 : 0);

  const ms = p.speed * 0.514;                       // knots to m/s
  const rad = (p.heading * Math.PI) / 180;
  p.x += (Math.sin(rad) * ms + mission.wind) * dt;
  p.z += Math.cos(rad) * ms * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, -1500, 1500);
  p.propAngle += dt * (6 + p.throttle * 46);

  // Fuel is the sortie clock: cruise is cheap, boost is not.
  if (p.fuel > 0) {
    p.fuel = Math.max(0, p.fuel - dt * (0.08 + p.throttle * PLANE.fuelBurn + (p.boost ? PLANE.boostBurn : 0)));
    if (p.fuel === 0) events.push('fuel-empty');
  }
  p.shake = Math.max(0, p.shake - dt * 1.4);
  return events;
}

// What the ground does to you, judged once per frame after the move.
export function groundContact(plane, course, mission) {
  const p = plane;
  const ground = terrainHeight(p.x, p.z, mission);
  const rw = course.runway;
  const onStrip = Math.abs(p.x - rw.x) < rw.width / 2 + 6
               && p.z > rw.zStart - 30 && p.z < rw.zStart + rw.length;
  const surface = onStrip ? rw.elevation : ground;
  // Wheels touch a little above the surveyed surface — gear legs have length.
  if (p.y > surface + (p.gear ? 7 : 3)) return null;

  const sink = -p.vy;
  const aligned = Math.abs(((p.heading + 180) % 360) - 180) < 24;
  if (onStrip && p.gear && aligned && sink < 9 && p.speed < 132 && Math.abs(p.roll) < 0.45) {
    p.y = surface + 3; p.landed = true;
    const quality = sink < 2.4 && p.speed < 96 ? 'greased' : sink < 5 ? 'firm' : 'heavy';
    return { kind: 'landed', quality, sink, speed: p.speed };
  }
  if (!onStrip && p.gear && sink < 5 && p.speed < 92 && Math.abs(p.roll) < 0.4 && ground < 120) {
    p.y = surface + 3; p.landed = true; p.hull = Math.max(8, p.hull - 34);
    return { kind: 'landed', quality: 'field', sink, speed: p.speed };
  }
  p.y = surface + 3; p.crashed = true; p.hull = 0; p.shake = 1;
  const why = !p.gear ? 'gear-up' : sink >= 9 ? 'sink' : !aligned ? 'sideways' : 'terrain';
  return { kind: 'crashed', why, sink, speed: p.speed };
}

// Ring threading is judged on the frame the plane crosses the ring's plane.
export function ringCrossing(plane, prevZ, ring) {
  if (ring.taken || ring.missed) return null;
  if (prevZ < ring.z && plane.z >= ring.z) {
    const d = Math.hypot(plane.x - ring.x, plane.y - ring.y);
    if (d < ring.r) return { hit: true, centre: 1 - d / ring.r };
    if (d < ring.r * 2.6) return { hit: false, near: true };
    return { hit: false, near: false };
  }
  return null;
}
