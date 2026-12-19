// Heads-up display and the paper screens: title, help, debrief.
// Altitude, speed and heading are always on glass, whichever camera flies.

import { VIEW, clamp, headingName, gradeFor, MISSIONS } from './config.js';

const W = VIEW.width, H = VIEW.height;
const PAPER = 'rgba(24,30,42,.78)';
const CREAM = '#f7ecd2', GOLD = '#ffcf5e', MINT = '#8ff0b3', RED = '#ff7a5c';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,207,94,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function bar(ctx, x, y, w, label, frac, col) {
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.fillStyle = '#c9d4de';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.fillRect(x, y, w, 9);
  ctx.fillStyle = frac < 0.2 ? RED : col;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), 9);
}

// Compass tape across the top, heading bug in the middle.
function compassTape(ctx, plane) {
  const w = 460, x0 = W / 2 - w / 2, y = 16;
  panel(ctx, x0, y, w, 44, 10);
  ctx.save();
  ctx.beginPath(); ctx.rect(x0 + 4, y + 2, w - 8, 40); ctx.clip();
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let d = -70; d <= 70; d += 10) {
    const heading = Math.round((plane.heading + d) / 10) * 10;
    const offset = ((heading - plane.heading + 540) % 360) - 180;
    const x = W / 2 + offset * 3.1;
    const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[((heading % 360) + 360) % 360];
    ctx.fillStyle = label ? GOLD : 'rgba(230,238,246,.75)';
    ctx.fillText(label || String((((heading % 360) + 360) % 360) / 10), x, y + 20);
    ctx.fillRect(x - 1, y + 27, 2, label ? 10 : 6);
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(W / 2, y + 46); ctx.lineTo(W / 2 - 7, y + 58); ctx.lineTo(W / 2 + 7, y + 58);
  ctx.closePath(); ctx.fill();
  panel(ctx, W / 2 - 52, y + 60, 104, 28, 8);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillStyle = CREAM;
  ctx.fillText(`${String(Math.round(plane.heading)).padStart(3, '0')}° ${headingName(plane.heading)}`, W / 2, y + 80);
}

// Speed tape left, altitude tape right — the two numbers that keep you alive.
function tape(ctx, x, label, value, unit, step, danger) {
  const h = 300, y0 = H / 2 - h / 2;
  panel(ctx, x, y0, 86, h, 12);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 2, y0 + 6, 82, h - 12); ctx.clip();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const base = Math.round(value / step) * step;
  for (let v = base - step * 6; v <= base + step * 6; v += step) {
    if (v < 0) continue;
    const y = H / 2 - (v - value) * (h / (step * 7));
    ctx.fillStyle = danger && v < danger ? RED : 'rgba(230,238,246,.8)';
    ctx.fillText(String(v), x + 62, y + 4);
    ctx.fillRect(x + 68, y - 1, v % (step * 2) === 0 ? 14 : 8, 2);
  }
  ctx.restore();
  ctx.fillStyle = '#141a24';
  ctx.fillRect(x + 6, H / 2 - 19, 74, 38);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  ctx.strokeRect(x + 6, H / 2 - 19, 74, 38);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillStyle = CREAM;
  ctx.fillText(String(Math.round(value)), x + 43, H / 2 + 8);
  ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = '#c9d4de';
  ctx.fillText(`${label} ${unit}`, x + 43, H / 2 + 36);
}

function objectiveCard(ctx, state) {
  const { mission, course, nextRingIndex, score, elapsed, cargo } = state;
  panel(ctx, 18, 16, 318, 118, 12);
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px Georgia, serif'; ctx.fillStyle = GOLD;
  ctx.fillText(mission.name.toUpperCase(), 34, 42);
  ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = CREAM;
  const ringsDone = course.rings.filter((r) => r.taken).length;
  let line;
  if (nextRingIndex < course.rings.length) {
    const ring = course.rings[nextRingIndex];
    const dist = Math.max(0, Math.round(ring.z - state.plane.z));
    line = `Ring ${nextRingIndex + 1} of ${course.rings.length} · ${dist} m ahead`;
  } else if (mission.cargo && !cargo.dropped) {
    line = 'Rings done — drop the mail crate with X';
  } else {
    const dist = Math.max(0, Math.round(course.runway.zStart - state.plane.z));
    line = `Land on Ember Field · ${dist} m · gear G`;
  }
  ctx.fillText(line, 34, 66);
  ctx.fillText(`Rings ${ringsDone}/${course.rings.length}   Score ${score}`, 34, 88);
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(elapsed % 60)).padStart(2, '0');
  ctx.fillStyle = '#c9d4de';
  ctx.fillText(`Time ${mm}:${ss} · par ${mission.par}s`, 34, 110);
  // Ring pips.
  course.rings.forEach((ring, i) => {
    ctx.fillStyle = ring.taken ? MINT : ring.missed ? RED : i === nextRingIndex ? GOLD : 'rgba(255,255,255,.3)';
    ctx.beginPath(); ctx.arc(40 + i * 22, 124, 6, 0, 6.29); ctx.fill();
  });
}

function minimap(ctx, state) {
  const { course, plane, nextRingIndex } = state;
  const x = W - 150, y = 16, w = 132, h = 196;
  panel(ctx, x, y, w, h, 12);
  const zMax = course.finishZ + 300;
  const px = (wx) => x + w / 2 + (wx / 1500) * (w / 2 - 8);
  const pz = (wz) => y + h - 14 - (wz / zMax) * (h - 34);
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillStyle = '#c9d4de';
  ctx.fillText('VALLEY CHART', x + w / 2, y + 16);
  // River thread.
  ctx.strokeStyle = 'rgba(110,190,230,.8)'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let z = 0; z <= zMax; z += 400) {
    const rx = Math.sin(z * 0.00042) * 260 + Math.sin(z * 0.00131 + 1.7) * 90;
    if (z === 0) ctx.moveTo(px(rx), pz(z)); else ctx.lineTo(px(rx), pz(z));
  }
  ctx.stroke();
  // Runway.
  ctx.fillStyle = '#e8ddc2';
  ctx.fillRect(px(course.runway.x) - 3, pz(course.runway.zStart + course.runway.length), 6,
               pz(course.runway.zStart) - pz(course.runway.zStart + course.runway.length));
  if (course.cargoZone) {
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath(); ctx.arc(px(course.cargoZone.x), pz(course.cargoZone.z), 5, 0, 6.29); ctx.fill();
  }
  course.rings.forEach((ring, i) => {
    ctx.strokeStyle = ring.taken ? MINT : ring.missed ? RED : i === nextRingIndex ? GOLD : 'rgba(160,225,255,.9)';
    ctx.lineWidth = i === nextRingIndex ? 2.6 : 1.6;
    ctx.beginPath(); ctx.arc(px(ring.x), pz(ring.z), 4.6, 0, 6.29); ctx.stroke();
  });
  // The plane, a little ember dart.
  ctx.save();
  ctx.translate(px(plane.x), pz(plane.z));
  ctx.rotate((plane.heading * Math.PI) / 180);
  ctx.fillStyle = '#ff9a4e';
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 2.5); ctx.lineTo(-5.5, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function warnings(ctx, state, time) {
  const { plane, mission } = state;
  const list = [];
  if (plane.stalled) list.push(['STALL — nose down, add power', RED]);
  if (plane.fuel <= 0) list.push(['TANK DRY — glide her home', RED]);
  else if (plane.fuel < 16) list.push(['LOW FUEL', GOLD]);
  if (plane.y < 95 && !plane.gear && state.nextRingIndex >= state.course.rings.length) {
    list.push(['GEAR UP — press G to land', GOLD]);
  }
  if (plane.hull < 45) list.push(['AIRFRAME HURTING', RED]);
  if (Math.abs(mission.wind) > 3 && state.elapsed < 9) {
    list.push([`Crosswind ${Math.abs(mission.wind)} m/s from the ${mission.wind > 0 ? 'west' : 'east'}`, CREAM]);
  }
  list.slice(0, 3).forEach(([text, col], i) => {
    if (col === RED && Math.sin(time * 7) < -0.55) return;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 36;
    panel(ctx, W / 2 - w / 2, 112 + i * 42, w, 34, 9);
    ctx.fillStyle = col;
    ctx.fillText(text, W / 2, 135 + i * 42);
  });
}

// Direction arrow to the next ring when it sits off the nose.
function ringArrow(ctx, state) {
  const { course, nextRingIndex, plane } = state;
  if (nextRingIndex >= course.rings.length) return;
  const ring = course.rings[nextRingIndex];
  const dx = ring.x - plane.x, dy = ring.y - plane.y;
  if (Math.abs(dx) < 60 && Math.abs(dy) < 45) return;
  const a = Math.atan2(-dy, dx);
  const x = W / 2 + Math.cos(a) * 215, y = H / 2 - 30 + Math.sin(a) * 150;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = GOLD;
  ctx.shadowColor = 'rgba(255,190,70,.9)'; ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-5, 0); ctx.lineTo(-12, 11);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, state, time) {
  const { plane, camera } = state;
  compassTape(ctx, plane);
  if (camera !== 'cockpit') {
    tape(ctx, 18, 'SPEED', plane.speed, 'KT', 20, 60);
    tape(ctx, W - 104, 'ALTITUDE', plane.y * 3.28, 'FT', 200, null);
  }
  objectiveCard(ctx, state);
  minimap(ctx, state);
  warnings(ctx, state, time);
  ringArrow(ctx, state);

  // Bottom-left systems: throttle, fuel, hull.
  if (camera !== 'cockpit') {
    panel(ctx, 18, H - 128, 228, 112, 12);
    bar(ctx, 34, H - 92, 196, `THROTTLE ${Math.round(plane.throttle * 100)}%${plane.boost ? ' · BOOST' : ''}`,
        plane.throttle, '#ffb35c');
    bar(ctx, 34, H - 62, 196, `FUEL ${Math.round(plane.fuel)}%`, plane.fuel / 100, '#8fd0f0');
    bar(ctx, 34, H - 32, 196, `HULL ${Math.round(plane.hull)}%`, plane.hull / 100, MINT);
  }
  // Bottom-right: configuration lamps and the key reminder.
  // (Cockpit view has its own lamps on the panel, so this card stands down.)
  if (camera !== 'cockpit') {
  panel(ctx, W - 246, H - 100, 228, 84, 12);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = plane.gear ? MINT : 'rgba(230,238,246,.45)';
  ctx.fillText(plane.gear ? '● GEAR DOWN' : '○ GEAR UP (G)', W - 228, H - 72);
  ctx.fillStyle = plane.flaps ? GOLD : 'rgba(230,238,246,.45)';
  ctx.fillText(plane.flaps ? '● FLAPS' : '○ FLAPS (F)', W - 228, H - 48);
  ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#c9d4de';
  ctx.fillText('C camera · H help · P pause', W - 228, H - 26);
  }

  // Floating score popups.
  for (const pop of state.popups) {
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = pop.col;
    ctx.globalAlpha = clamp(pop.life, 0, 1);
    ctx.fillText(pop.text, W / 2 + pop.x, H * 0.30 - (1.6 - pop.life) * 44 + pop.y);
    ctx.globalAlpha = 1;
  }
  if (state.message && state.message.life > 0) {
    ctx.font = 'italic 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = CREAM;
    ctx.globalAlpha = clamp(state.message.life, 0, 1);
    ctx.fillText(state.message.text, W / 2, state.camera === 'cockpit' ? H - 238 : H - 150);
    ctx.globalAlpha = 1;
  }
}

export function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(16,20,34,.34)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('· THE VALLEY POSTAL SERVICE PRESENTS ·', W / 2, 92);
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillStyle = CREAM;
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
  ctx.fillText('EMBERWING COURIER', W / 2, 172);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillStyle = '#ffe1ae';
  ctx.fillText('Thread the sky-rings. Drop the mail. Land her gentle.', W / 2, 212);

  MISSIONS.forEach((mission, i) => {
    const x = W / 2 - 480 + i * 330, y = 452, w = 300, h = 128;
    const chosen = state.missionIndex === i;
    panel(ctx, x, y, w, h, 14);
    if (chosen) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    }
    ctx.textAlign = 'left';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillStyle = chosen ? GOLD : CREAM;
    ctx.fillText(mission.name, x + 18, y + 34);
    ctx.font = '13.5px system-ui, sans-serif';
    ctx.fillStyle = '#dbe5ee';
    wrapText(ctx, mission.brief, x + 18, y + 58, w - 36, 19);
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = '#9fb2c2';
    ctx.fillText(`${mission.rings} rings · fuel ${mission.fuel}% · par ${mission.par}s`, x + 18, y + h - 14);
  });

  ctx.textAlign = 'center';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = Math.sin(time * 3.2) > -0.35 ? CREAM : 'rgba(247,236,210,.45)';
  ctx.fillText('Press 1–3 to choose a sortie · ENTER to take off', W / 2, 640);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(230,238,246,.85)';
  ctx.fillText('↑↓ pitch · ←→ / A D bank · W S throttle · SPACE boost · G gear · F flaps · C camera · mouse-drag steers', W / 2, 672);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word; yy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(12,16,28,.72)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 360, 92, 720, 536, 16);
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px Georgia, serif'; ctx.fillStyle = GOLD;
  ctx.fillText('PILOT’S HANDBOOK', W / 2, 150);
  const rows = [
    ['↑ / ↓', 'Pitch — climb and descend'],
    ['← → or A / D', 'Bank into a turn (steep banks bleed speed)'],
    ['W / S', 'Throttle up / down'],
    ['SPACE', 'Boost — fast, thirsty'],
    ['G / F', 'Landing gear / flaps (flaps lower the stall)'],
    ['X', 'Drop the mail crate (Canyon Mail)'],
    ['C', 'Chase view ⇄ cockpit with lit gauges'],
    ['Mouse drag', 'Steer with the stick instead'],
    ['P · M · R', 'Pause · mute · restart the sortie'],
  ];
  ctx.font = '16px system-ui, sans-serif';
  rows.forEach(([key, what], i) => {
    const y = 196 + i * 36;
    ctx.textAlign = 'right'; ctx.fillStyle = GOLD;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(key, W / 2 - 24, y);
    ctx.textAlign = 'left'; ctx.fillStyle = CREAM;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(what, W / 2 + 8, y);
  });
  ctx.textAlign = 'center';
  ctx.font = 'italic 16px Georgia, serif'; ctx.fillStyle = '#ffe1ae';
  ctx.fillText('Fly through every ring, mind the fuel gauge, then land on Ember Field:', W / 2, 544);
  ctx.fillText('gear down, nose straight, sink gentle, under 130 knots.', W / 2, 570);
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = CREAM;
  ctx.fillText('H or ENTER to return to the sky', W / 2, 606);
}

export function drawDebrief(ctx, state) {
  const { result, score, mission, course, elapsed, plane } = state;
  ctx.fillStyle = 'rgba(12,16,28,.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 118, 660, 470, 16);
  ctx.textAlign = 'center';
  const won = result && result.kind === 'landed';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillStyle = won ? GOLD : RED;
  ctx.fillText(won ? 'MAIL DELIVERED' : 'THE VALLEY KEEPS HER', W / 2, 188);
  ctx.font = 'italic 19px Georgia, serif'; ctx.fillStyle = '#ffe1ae';
  const sub = !result ? ''
    : result.quality === 'greased' ? 'A greased landing — the postmaster felt nothing.'
    : result.quality === 'firm' ? 'Firm, honest, on the strip. The mail survives.'
    : result.quality === 'heavy' ? 'Heavy arrival. The parcels are… mostly round.'
    : result.quality === 'field' ? 'Down in a meadow. Walk the mail in, hero.'
    : result.why === 'gear-up' ? 'Belly first. The gear lever was right there (G).'
    : result.why === 'sink' ? 'She fell out of the sky like a dropped piano.'
    : result.why === 'sideways' ? 'Sideways is not a landing direction.'
    : 'The terrain rose up and objected.';
  ctx.fillText(sub, W / 2, 226);

  const ringsDone = course.rings.filter((r) => r.taken).length;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(elapsed % 60)).padStart(2, '0');
  const lines = [
    ['Sortie', mission.name],
    ['Rings threaded', `${ringsDone} of ${course.rings.length}`],
    ['Time', `${mm}:${ss} (par ${mission.par}s)`],
    ['Fuel remaining', `${Math.round(plane.fuel)}%`],
    ['Airframe', `${Math.round(plane.hull)}%`],
  ];
  if (state.cargo.dropped) lines.push(['Mail crate', state.cargo.onTarget ? 'On the meadow mark' : 'Somewhere in the valley']);
  ctx.font = '17px system-ui, sans-serif';
  lines.forEach(([k, v], i) => {
    const y = 278 + i * 34;
    ctx.textAlign = 'right'; ctx.fillStyle = '#9fb2c2';
    ctx.fillText(k, W / 2 - 18, y);
    ctx.textAlign = 'left'; ctx.fillStyle = CREAM;
    ctx.fillText(v, W / 2 + 18, y);
  });
  const scoreY = 278 + lines.length * 34 + 26;
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px Georgia, serif'; ctx.fillStyle = GOLD;
  ctx.fillText(`${score} pts`, W / 2, scoreY);
  ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillStyle = MINT;
  ctx.fillText(gradeFor(score), W / 2, scoreY + 36);
  ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = CREAM;
  ctx.fillText('ENTER fly again · 1–3 change sortie · R restart', W / 2, 556);
}
