// The Emberwing herself: a cream-and-ember mail plane seen from chase view,
// and her lit instrument panel for cockpit view.

import { VIEW, clamp } from './config.js';

const W = VIEW.width, H = VIEW.height;
const CREAM = '#f3e5c8', EMBER = '#e8763a', EMBER_DARK = '#b44e26';
const TEAL = '#2e6f73', INK = '#26303c';

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Chase view: fuselage, broad wings that flex with bank, tail, prop blur.
export function drawPlane(ctx, plane, time) {
  const cx = W / 2 + plane.roll * 46;
  const cy = H * 0.635 - plane.pitch * 34 + Math.sin(time * 2.2) * 3;
  const bank = plane.roll * 0.42;
  const wingSpan = 470, wingY = cy + 6;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  // Soft shadow of the plane thrown on nothing in particular — grounds her.
  ctx.fillStyle = 'rgba(20,26,40,.18)';
  ctx.beginPath(); ctx.ellipse(0, 128, 210, 26, 0, 0, 6.29); ctx.fill();

  // Wings, with dihedral that deepens as she banks.
  for (const side of [-1, 1]) {
    const tipX = side * wingSpan / 2;
    const tipY = wingY - cy - Math.abs(plane.roll) * 26 - 14;
    const grad = ctx.createLinearGradient(0, 0, tipX, 0);
    grad.addColorStop(0, CREAM);
    grad.addColorStop(0.72, '#ecd9b4');
    grad.addColorStop(1, EMBER);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 34, -16);
    ctx.quadraticCurveTo(side * wingSpan * 0.32, tipY - 8, tipX, tipY + 4);
    ctx.quadraticCurveTo(side * wingSpan * 0.34, tipY + 30, side * 40, 30);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,35,.45)'; ctx.lineWidth = 2; ctx.stroke();
    // Wing ribs and the ember roundel.
    ctx.strokeStyle = 'rgba(120,86,50,.35)'; ctx.lineWidth = 1.6;
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      ctx.beginPath();
      ctx.moveTo(side * (40 + (wingSpan / 2 - 40) * t), -14 + (tipY + 14) * t);
      ctx.lineTo(side * (44 + (wingSpan / 2 - 44) * t), 28 + (tipY - 2) * t);
      ctx.stroke();
    }
    ctx.fillStyle = TEAL;
    ctx.beginPath(); ctx.arc(side * wingSpan * 0.36, tipY + 16, 17, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd977';
    ctx.beginPath(); ctx.arc(side * wingSpan * 0.36, tipY + 16, 8, 0, 6.29); ctx.fill();
    // Aileron deflection shows the roll input.
    ctx.fillStyle = EMBER_DARK;
    const ail = plane.roll * side * 9;
    ctx.beginPath();
    ctx.moveTo(side * wingSpan * 0.30, tipY + 26);
    ctx.lineTo(side * wingSpan * 0.47, tipY + 12 + ail);
    ctx.lineTo(side * wingSpan * 0.47, tipY + 24 + ail);
    ctx.lineTo(side * wingSpan * 0.30, tipY + 36);
    ctx.closePath(); ctx.fill();
    // Navigation lights: red port, green starboard, blinking.
    const blink = (time * 1.4 + (side > 0 ? 0.5 : 0)) % 1 < 0.72;
    ctx.fillStyle = blink ? (side < 0 ? '#ff5a4e' : '#57ff9a') : 'rgba(255,255,255,.25)';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = blink ? 16 : 0;
    ctx.beginPath(); ctx.arc(tipX - side * 4, tipY + 6, 5.5, 0, 6.29); ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Tailplane and fin, nearer the camera so drawn larger and lower.
  for (const side of [-1, 1]) {
    ctx.fillStyle = EMBER;
    ctx.beginPath();
    ctx.moveTo(side * 16, 86);
    ctx.lineTo(side * 128, 66);
    ctx.lineTo(side * 132, 84);
    ctx.lineTo(side * 20, 104);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.moveTo(-7, 58);
  ctx.quadraticCurveTo(0, 6, 9, 58);
  ctx.lineTo(13, 104); ctx.lineTo(-13, 104);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd977';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('✉', 0, 88);

  // Fuselage tapering away to the engine.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#d9c49c');
  body.addColorStop(0.5, CREAM);
  body.addColorStop(1, '#cbb086');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-30, 108);
  ctx.quadraticCurveTo(-48, 30, -34, -38);
  ctx.quadraticCurveTo(-20, -96, 0, -104);
  ctx.quadraticCurveTo(20, -96, 34, -38);
  ctx.quadraticCurveTo(48, 30, 30, 108);
  ctx.quadraticCurveTo(0, 122, -30, 108);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,35,.4)'; ctx.lineWidth = 2; ctx.stroke();
  // Ember cheatline.
  ctx.strokeStyle = EMBER; ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-38, 62); ctx.quadraticCurveTo(0, 46, 38, 62);
  ctx.stroke();
  // Canopy glass with the pilot's scarf streaming.
  const glass = ctx.createLinearGradient(0, -78, 0, -6);
  glass.addColorStop(0, '#bfe6f2');
  glass.addColorStop(1, '#4d7d99');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -40, 25, 42, 0, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.ellipse(-9, -58, 7, 18, 0.35, 0, 6.29); ctx.fill();
  ctx.strokeStyle = EMBER; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, -18);
  ctx.quadraticCurveTo(38 + Math.sin(time * 7) * 7, -4, 58 + Math.sin(time * 7 + 1) * 10, 16);
  ctx.stroke();
  ctx.lineCap = 'butt';

  // Propeller blur disc and spinner at the nose.
  const propR = 74;
  ctx.fillStyle = `rgba(240,244,248,${0.10 + plane.throttle * 0.13})`;
  ctx.beginPath(); ctx.ellipse(0, -108, propR, propR * 0.30, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(60,50,40,.5)'; ctx.lineWidth = 3;
  for (let i = 0; i < 2; i++) {
    const a = plane.propAngle + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -propR, -108 + Math.sin(a) * -propR * 0.30);
    ctx.lineTo(Math.cos(a) * propR, -108 + Math.sin(a) * propR * 0.30);
    ctx.stroke();
  }
  ctx.fillStyle = EMBER_DARK;
  ctx.beginPath(); ctx.ellipse(0, -108, 13, 10, 0, 0, 6.29); ctx.fill();

  // Landing gear legs when the wheels are down.
  if (plane.gear) {
    ctx.strokeStyle = INK; ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 30, 66); ctx.lineTo(side * 58, 116);
      ctx.stroke();
      ctx.fillStyle = '#22262e';
      ctx.beginPath(); ctx.ellipse(side * 60, 124, 13, 17, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath(); ctx.arc(side * 60, 124, 5.5, 0, 6.29); ctx.fill();
    }
  }
  // Exhaust puffs at full chat.
  if (plane.throttle > 0.82 && plane.fuel > 0) {
    for (let i = 0; i < 5; i++) {
      const t = (time * 2.6 + i * 0.21) % 1;
      ctx.fillStyle = `rgba(245,240,232,${0.34 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc((i % 2 ? 30 : -30) + Math.sin(i * 9) * 8, 96 + t * 90, 7 + t * 20, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.restore();
}

function gauge(ctx, x, y, r, label, value01, text, dangerBelow = null) {
  ctx.fillStyle = '#1d242e';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#c8a86a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, r - 2, 0, 6.29); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r - 13 : r - 9;
    ctx.strokeStyle = dangerBelow !== null && i / 10 < dangerBelow ? '#ff7a5c' : '#e8ddc2';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(value01, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffb35c'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(a) * 7, y - Math.sin(a) * 7);
  ctx.lineTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12));
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#f3e5c8';
  ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 6.29); ctx.fill();
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b8c4cf';
  ctx.fillText(label, x, y + r * 0.52);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText(text, x, y + r * 0.78);
}

// Cockpit: coaming, six lit gauges, artificial horizon, throttle quadrant.
export function drawCockpit(ctx, plane, time) {
  const panelY = H - 196;
  // Nose and prop ahead of the glass.
  ctx.fillStyle = EMBER_DARK;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 118, panelY + 26);
  ctx.quadraticCurveTo(W / 2, panelY - 96, W / 2 + 118, panelY + 26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(240,244,248,${0.05 + plane.throttle * 0.08})`;
  ctx.beginPath(); ctx.ellipse(W / 2, panelY - 44, 168, 96, 0, 0, 6.29); ctx.fill();
  // Windscreen frame.
  ctx.strokeStyle = 'rgba(28,34,44,.88)'; ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(38, H); ctx.quadraticCurveTo(120, 92, W / 2, 62);
  ctx.quadraticCurveTo(W - 120, 92, W - 38, H);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(W / 2, 62); ctx.lineTo(W / 2, 168); ctx.stroke();

  // Panel slab with a leather top roll.
  const slab = ctx.createLinearGradient(0, panelY, 0, H);
  slab.addColorStop(0, '#39424e');
  slab.addColorStop(1, '#20262f');
  ctx.fillStyle = slab;
  ctx.fillRect(0, panelY, W, H - panelY);
  ctx.fillStyle = '#5e3b2c';
  rounded(ctx, -10, panelY - 14, W + 20, 30, 14); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,170,.25)';
  ctx.fillRect(0, panelY + 12, W, 2);

  const gy = panelY + 92;
  gauge(ctx, 168, gy, 62, 'AIRSPEED KT', plane.speed / 240, String(Math.round(plane.speed)), 0.25);
  gauge(ctx, 322, gy, 62, 'ALTITUDE FT', (plane.y * 3.28) / 3000, String(Math.round(plane.y * 3.28)));
  gauge(ctx, 958, gy, 62, 'FUEL', plane.fuel / 100, `${Math.round(plane.fuel)}%`, 0.18);
  gauge(ctx, 1112, gy, 62, 'HULL', plane.hull / 100, `${Math.round(plane.hull)}%`, 0.3);

  // Artificial horizon in the middle, rolling with the wings.
  const hx = W / 2, hy = gy, hr = 76;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 6.29); ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-plane.roll * 0.55);
  const pitchPx = plane.pitch * 44;
  ctx.fillStyle = '#5d94c4'; ctx.fillRect(-hr * 1.6, -hr * 1.6 + pitchPx, hr * 3.2, hr * 1.6);
  ctx.fillStyle = '#8a6a48'; ctx.fillRect(-hr * 1.6, pitchPx, hr * 3.2, hr * 1.6);
  ctx.fillStyle = '#f7ecd2'; ctx.fillRect(-hr * 1.6, pitchPx - 2, hr * 3.2, 4);
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2;
  for (const off of [-34, -17, 17, 34]) {
    ctx.beginPath();
    ctx.moveTo(-26, pitchPx + off); ctx.lineTo(26, pitchPx + off);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#c8a86a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 52, hy); ctx.lineTo(hx - 16, hy); ctx.lineTo(hx, hy + 10);
  ctx.lineTo(hx + 16, hy); ctx.lineTo(hx + 52, hy);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillStyle = '#b8c4cf';
  ctx.fillText('ATTITUDE', hx, hy - hr - 8);

  // Heading compass card beside the horizon.
  const cx2 = hx - 196, cy2 = gy;
  ctx.fillStyle = '#1d242e';
  ctx.beginPath(); ctx.arc(cx2, cy2, 56, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#c8a86a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx2, cy2, 54, 0, 6.29); ctx.stroke();
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const [deg, label] of [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']]) {
    const a = ((deg - plane.heading) * Math.PI) / 180 - Math.PI / 2;
    ctx.fillStyle = label === 'N' ? '#ff9a6a' : '#e8ddc2';
    ctx.fillText(label, cx2 + Math.cos(a) * 38, cy2 + Math.sin(a) * 38 + 5);
  }
  ctx.fillStyle = '#ffd977';
  ctx.beginPath();
  ctx.moveTo(cx2, cy2 - 50); ctx.lineTo(cx2 - 6, cy2 - 38); ctx.lineTo(cx2 + 6, cy2 - 38);
  ctx.closePath(); ctx.fill();
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`${String(Math.round(plane.heading)).padStart(3, '0')}°`, cx2, cy2 + 6);

  // Vertical-speed needle and the throttle quadrant.
  gauge(ctx, hx + 196, gy, 56, 'CLIMB FPM', (plane.vy * 197 + 2000) / 4000,
        `${plane.vy >= 0 ? '+' : ''}${Math.round(plane.vy * 197)}`);
  const qx = W - 66, qy = panelY + 30, qh = 116;
  ctx.fillStyle = '#161c24';
  rounded(ctx, qx - 24, qy - 12, 52, qh + 26, 10); ctx.fill();
  ctx.strokeStyle = '#8a94a2'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(qx, qy + qh); ctx.stroke();
  const leverY = qy + qh * (1 - plane.throttle);
  ctx.strokeStyle = '#c8a86a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(qx, qy + qh); ctx.lineTo(qx, leverY); ctx.stroke();
  ctx.fillStyle = EMBER;
  ctx.beginPath(); ctx.arc(qx, leverY, 13, 0, 6.29); ctx.fill();
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillStyle = '#b8c4cf'; ctx.textAlign = 'center';
  ctx.fillText('THR', qx, qy + qh + 24);

  // Gear and flap lamps.
  const lamp = (x, label, on, col) => {
    ctx.fillStyle = on ? col : '#2c343f';
    ctx.shadowColor = col; ctx.shadowBlur = on ? 13 : 0;
    ctx.beginPath(); ctx.arc(x, panelY + 40, 9, 0, 6.29); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillStyle = '#b8c4cf';
    ctx.fillText(label, x, panelY + 66);
  };
  lamp(528, 'GEAR', plane.gear, '#57ff9a');
  lamp(752, 'FLAP', plane.flaps, '#ffd977');
  if (Math.sin(time * 6) > 0 && plane.stalled) lamp(W / 2, 'STALL', true, '#ff5a4e');
}
