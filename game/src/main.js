// Emberwing Courier — game state, sortie flow, scoring and the main loop.

import { MISSIONS, clamp } from './config.js';
import { buildCourse, terrainHeight } from './world.js';
import { createPlane, stepFlight, groundContact, ringCrossing } from './flight.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { drawPlane, drawCockpit } from './aircraft.js';
import { drawHud, drawTitle, drawHelp, drawDebrief } from './hud.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const renderer = createRenderer(ctx);
const audio = createAudio();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261219);
const shot = params.get('shot');

const state = {
  mode: 'title',           // title | flying | paused | debrief
  help: false,
  missionIndex: 0,
  mission: MISSIONS[0],
  course: null,
  plane: null,
  camera: 'chase',
  nextRingIndex: 0,
  score: 0,
  elapsed: 0,
  time: 0,
  popups: [],
  message: null,
  cargo: { dropped: false, x: 0, y: 0, z: 0, vy: 0, landed: false, onTarget: false },
  result: null,
  warnClock: 0,
  finishedAt: 0,
};

function setupSortie(index) {
  state.missionIndex = index;
  state.mission = MISSIONS[index];
  state.course = buildCourse(state.mission, seed + index * 131);
  state.plane = createPlane(state.mission);
  state.nextRingIndex = 0;
  state.score = 0;
  state.elapsed = 0;
  state.popups = [];
  state.message = null;
  state.result = null;
  state.cargo = { dropped: false, x: 0, y: 0, z: 0, vy: 0, landed: false, onTarget: false };
}

function say(text, life = 3.2) {
  state.message = { text, life };
}
function popup(text, col = '#ffcf5e') {
  state.popups.push({ text, col, life: 1.6, x: (Math.random() - 0.5) * 90, y: (Math.random() - 0.5) * 26 });
}

function startSortie() {
  setupSortie(state.missionIndex);
  state.mode = 'flying';
  state.help = false;
  audio.unlock();
  audio.click();
  say(`${state.mission.name} — ${state.mission.brief}`, 4.5);
}

function finishSortie(contact) {
  state.result = contact;
  state.mode = 'debrief';
  state.finishedAt = state.time;
  const p = state.plane;
  if (contact.kind === 'landed') {
    const base = { greased: 1250, firm: 950, heavy: 620, field: 380 }[contact.quality] || 600;
    const timeBonus = Math.max(0, Math.round((state.mission.par - state.elapsed) * 6));
    state.score += base + Math.round(p.fuel * 4) + Math.round(p.hull * 3) + timeBonus;
    audio.thud();
    audio.fanfare();
  } else {
    audio.crash();
  }
}

function dropCargo() {
  const p = state.plane;
  if (!state.mission.cargo || state.cargo.dropped || state.mode !== 'flying') return;
  state.cargo = { dropped: true, x: p.x, y: p.y - 6, z: p.z + 8, vy: p.vy - 2, landed: false, onTarget: false };
  audio.drop();
  say('Mail away — watch her drift to the meadow mark.');
}

function stepCargo(dt) {
  const c = state.cargo;
  if (!c.dropped || c.landed) return;
  // A little parachute: falls slow, keeps some forward way, drifts with wind.
  c.vy = Math.max(c.vy - 9.8 * dt, -11);
  c.y += c.vy * dt;
  c.z += state.plane.speed * 0.30 * dt;
  c.x += state.mission.wind * 0.7 * dt;
  const ground = terrainHeight(c.x, c.z, state.mission);
  if (c.y <= ground + 2) {
    c.y = ground + 2;
    c.landed = true;
    const zone = state.course.cargoZone;
    const d = zone ? Math.hypot(c.x - zone.x, c.z - zone.z) : 9999;
    c.onTarget = d < zone.r;
    if (c.onTarget) {
      const pts = d < zone.r * 0.35 ? 900 : 650;
      state.score += pts;
      popup(`MAIL ON THE MARK +${pts}`, '#8ff0b3');
      audio.ring(1);
    } else if (d < zone.r * 2.1) {
      state.score += 250;
      popup('MAIL CLOSE +250', '#ffe1ae');
      audio.ring(0.3);
    } else {
      popup('MAIL LOST IN THE VALLEY', '#ff7a5c');
      audio.miss();
    }
  }
}

function stepSortie(dt) {
  const p = state.plane;
  const prevZ = p.z;
  const controls = input.controls();
  const events = stepFlight(p, controls, state.mission, dt, state.time);
  state.elapsed += dt;

  for (const event of events) {
    if (event === 'stall') { say('Stall! Nose down, throttle up.', 2.4); audio.warn(); }
    if (event === 'fuel-empty') { say('Tank dry — glide her home, keep the speed up.', 3.6); audio.miss(); }
  }

  // Rings in order; a missed ring is gone, the next one lights.
  const ring = state.course.rings[state.nextRingIndex];
  if (ring) {
    const crossing = ringCrossing(p, prevZ, ring);
    if (crossing && crossing.hit) {
      ring.taken = true;
      const pts = 500 + Math.round(crossing.centre * 400);
      state.score += pts;
      popup(crossing.centre > 0.72 ? `DEAD CENTRE +${pts}` : `RING +${pts}`,
            crossing.centre > 0.72 ? '#8ff0b3' : '#ffcf5e');
      audio.ring(crossing.centre);
      state.nextRingIndex++;
      if (state.nextRingIndex >= state.course.rings.length) {
        say(state.mission.cargo && !state.cargo.dropped
          ? 'All rings! Drop the mail (X), then land on Ember Field.'
          : 'All rings! Bring her home to Ember Field — gear down with G.', 4.2);
      }
    } else if (crossing && !crossing.hit) {
      ring.missed = true;
      popup(crossing.near ? 'CLIPPED THE RIM — MISSED' : 'RING MISSED', '#ff7a5c');
      audio.miss();
      state.nextRingIndex++;
    }
  }

  stepCargo(dt);

  // Terrain scrape warning before it becomes a landing judgement.
  const clearance = p.y - terrainHeight(p.x, p.z, state.mission);
  if (clearance < 26 && p.vy < -4) p.shake = Math.max(p.shake, 0.3);

  const contact = groundContact(p, state.course, state.mission);
  if (contact) finishSortie(contact);

  // Repeating stall / low-fuel beeper, polite about it.
  state.warnClock -= dt;
  if ((p.stalled || (p.fuel > 0 && p.fuel < 10)) && state.warnClock <= 0) {
    audio.warn();
    state.warnClock = 1.15;
  }
}

// Title backdrop: the Emberwing flies the valley on her own, gently.
function stepDemo(dt) {
  const p = state.plane;
  p.z += 52 * dt;
  p.x = Math.sin(state.time * 0.24) * 190;
  p.y = 238 + Math.sin(state.time * 0.4) * 34;
  p.roll = Math.cos(state.time * 0.24) * 0.42;
  p.pitch = Math.cos(state.time * 0.4) * 0.3;
  p.heading = Math.cos(state.time * 0.24) * 16;
  p.speed = 118;
  p.throttle = 0.62;
  p.propAngle += dt * 34;
  if (p.z > state.course.runway.zStart - 500) p.z = 0;
}

function drawCargoCrate() {
  const c = state.cargo;
  if (!c.dropped) return;
  const project = renderer.projectorFor(state.plane, state.camera);
  const p = project(c.x, c.y, c.z);
  if (!p) return;
  const s = Math.max(4, 15 * p.s);
  if (!c.landed) {
    ctx.fillStyle = '#e8763a';
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 1.5, s * 1.25, Math.PI, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(60,45,30,.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p.x - s * 1.2, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
    ctx.moveTo(p.x + s * 1.2, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.fillStyle = '#a9713f';
  ctx.fillRect(p.x - s / 2, p.y, s, s * 0.78);
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 2;
  ctx.strokeRect(p.x - s / 2, p.y, s, s * 0.78);
  ctx.fillStyle = '#f7ecd2';
  ctx.font = `bold ${Math.max(8, s * 0.5)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('✉', p.x, p.y + s * 0.58);
}

function render() {
  renderer.drawScene({
    plane: state.plane,
    mission: state.mission,
    course: state.course,
    time: state.time,
    camera: state.camera,
    nextRingIndex: state.nextRingIndex,
    cargoDropped: state.cargo.dropped,
  });
  drawCargoCrate();
  if (state.mode !== 'title' || shot === 'title') {
    if (state.camera === 'cockpit' && state.mode !== 'title') drawCockpit(ctx, state.plane, state.time);
    else drawPlane(ctx, state.plane, state.time);
  }
  if (state.mode === 'flying' || state.mode === 'paused' || state.mode === 'debrief') {
    drawHud(ctx, state, state.time);
  }
  if (state.mode === 'title') drawTitle(ctx, state, state.time);
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(12,16,28,.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 44px Georgia, serif';
    ctx.textAlign = 'center'; ctx.fillStyle = '#f7ecd2';
    ctx.fillText('HOLDING PATTERN', canvas.width / 2, canvas.height / 2);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('P or ENTER to resume · R to restart', canvas.width / 2, canvas.height / 2 + 38);
  }
  if (state.mode === 'debrief') drawDebrief(ctx, state);
  if (state.help) drawHelp(ctx);
}

const input = createInput(canvas, (action) => {
  if (action === 'click') {
    audio.unlock();
    if (state.mode === 'title') startSortie();
    return;
  }
  if (action === 'mute') { audio.unlock(); say(audio.toggleMute() ? 'Sound off.' : 'Sound on.', 1.6); return; }
  if (action === 'help') {
    state.help = !state.help;
    return;
  }
  if (state.help && action !== 'confirm' && action !== 'back') return;
  if (action === 'back') { state.help = false; return; }

  const missionPick = { mission1: 0, mission2: 1, mission3: 2 }[action];
  if (missionPick !== undefined && (state.mode === 'title' || state.mode === 'debrief')) {
    if (state.mode === 'debrief') { state.missionIndex = missionPick; startSortie(); }
    else { setupSortie(missionPick); audio.click(); }
    return;
  }
  if (action === 'confirm') {
    if (state.help) { state.help = false; return; }
    if (state.mode === 'title' || state.mode === 'debrief') startSortie();
    else if (state.mode === 'paused') state.mode = 'flying';
    return;
  }
  if (action === 'restart' && state.mode !== 'title') { startSortie(); return; }
  if (action === 'pause' && (state.mode === 'flying' || state.mode === 'paused')) {
    state.mode = state.mode === 'flying' ? 'paused' : 'flying';
    return;
  }
  if (state.mode !== 'flying') return;
  if (action === 'camera') {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    say(state.camera === 'cockpit' ? 'Cockpit view — mind the gauges.' : 'Chase view.', 1.8);
  }
  if (action === 'gear') {
    state.plane.gear = !state.plane.gear;
    say(state.plane.gear ? 'Gear down and locked.' : 'Gear up — cleaner, faster.', 1.8);
    audio.click();
  }
  if (action === 'flaps') {
    state.plane.flaps = !state.plane.flaps;
    say(state.plane.flaps ? 'Flaps out — slower, steadier.' : 'Flaps in.', 1.8);
    audio.click();
  }
  if (action === 'drop') dropCargo();
});

// Staged scenes for the entry screenshots: real game state, frozen mid-sortie.
function stageShot(name) {
  if (name === 'title') {
    setupSortie(0);
    state.mode = 'title';
    state.time = 14;
    state.plane.z = 780;
    stepDemo(0);
    state.plane.z = 780;
    return;
  }
  if (name === 'ring') {
    setupSortie(0);
    state.mode = 'flying';
    state.time = 32;
    const ring = state.course.rings[2];
    state.course.rings[0].taken = true;
    state.course.rings[1].taken = true;
    state.nextRingIndex = 2;
    state.score = 1740;
    state.elapsed = 41;
    Object.assign(state.plane, {
      x: ring.x - 34, y: ring.y + 7, z: ring.z - 315,
      heading: 4, pitch: 0.16, roll: 0.34, speed: 126, throttle: 0.7, fuel: 81,
    });
    popup('DEAD CENTRE +880', '#8ff0b3');
    say('Ring 3 ahead — ease her through the gold.', 9);
    return;
  }
  if (name === 'cockpit') {
    setupSortie(2);
    state.mode = 'flying';
    state.camera = 'cockpit';
    state.time = 58;
    state.course.rings.forEach((r, i) => { if (i < 5) r.taken = true; });
    state.nextRingIndex = 5;
    state.score = 3980;
    state.elapsed = 104;
    const ring = state.course.rings[5];
    Object.assign(state.plane, {
      x: ring.x - 40, y: ring.y + 16, z: ring.z - 520,
      heading: 352, pitch: 0.08, roll: -0.22, speed: 104, throttle: 0.58,
      fuel: 19, hull: 88, gear: true, flaps: true,
    });
    say('Last ring in the dusk — then Ember Field, gentle now.', 9);
    return;
  }
  if (name === 'landing') {
    setupSortie(1);
    state.mode = 'flying';
    state.time = 76;
    state.course.rings.forEach((r) => { r.taken = true; });
    state.nextRingIndex = state.course.rings.length;
    state.score = 6120;
    state.elapsed = 158;
    state.cargo = { dropped: true, x: state.course.cargoZone.x + 20, y: state.course.cargoZone.y + 2,
                    z: state.course.cargoZone.z, vy: 0, landed: true, onTarget: true };
    const rw = state.course.runway;
    Object.assign(state.plane, {
      x: rw.x + 9, y: rw.elevation + 74, z: rw.zStart - 560,
      heading: 2, pitch: -0.14, roll: 0.07, speed: 88, throttle: 0.34,
      fuel: 37, hull: 96, gear: true, flaps: true, vy: -3.4,
    });
    say('Ember Field ahead — gear down, flaps out, grease her on.', 9);
  }
}

setupSortie(0);
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shot) {
    state.time += dt;
    if (state.mode === 'title') stepDemo(dt);
    else if (state.mode === 'flying' && !state.help) stepSortie(dt);
    for (const pop of state.popups) pop.life -= dt;
    state.popups = state.popups.filter((p) => p.life > 0);
    if (state.message) state.message.life -= dt;
    audio.update(state.plane, state.mode === 'flying');
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
