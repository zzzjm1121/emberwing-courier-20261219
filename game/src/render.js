// Scene rendering: a painter's-algorithm valley in flat, warm shapes.
// Sky, far ridges, a faceted terrain mesh, river, runway, rings and clouds.

import { VIEW, clamp, lerp } from './config.js';
import { terrainHeight, groundKind, riverX, tileProps, cloudField } from './world.js';

function rgb(color) {
  if (color.startsWith('rgb')) return color.match(/\d+/g).slice(0, 3).map(Number);
  const n = parseInt(color.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const ca = rgb(a), cb = rgb(b);
  return `rgb(${ca.map((v, i) => Math.round(lerp(v, cb[i], t))).join(',')})`;
}
function shade(hex, f) {
  const c = rgb(hex).map((v) => clamp(Math.round(v * f), 0, 255));
  return `rgb(${c.join(',')})`;
}

export function createRenderer(ctx) {
  const W = VIEW.width, H = VIEW.height;

  // Camera sits behind and above the plane; pitch slides the horizon,
  // roll tilts the whole world the way a banked wing sees it.
  function makeProjector(plane, camera) {
    const camX = plane.x * 0.94;
    const camY = plane.y + (camera === 'cockpit' ? 4 : 17);
    const camZ = plane.z - (camera === 'cockpit' ? 2 : 34);
    const horizon = H * 0.455 + plane.pitch * 86;
    return (x, y, z) => {
      const dz = z - camZ;
      if (dz < 6) return null;
      const s = VIEW.focal / dz;
      return { x: W / 2 + (x - camX) * s, y: horizon - (y - camY) * s, s, dz };
    };
  }

  function drawSky(mission, plane, time) {
    const pal = mission.palette;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal.skyTop);
    g.addColorStop(0.52, pal.skyMid);
    g.addColorStop(0.78, pal.skyLow);
    g.addColorStop(1, pal.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Sun with a soft halo, drifting slowly against the heading.
    const sx = W * pal.sunX - plane.heading * 2.2;
    const sy = H * pal.sunY + plane.pitch * 60;
    const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 210);
    halo.addColorStop(0, 'rgba(255,240,200,.85)');
    halo.addColorStop(0.25, 'rgba(255,220,160,.35)');
    halo.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - 220, sy - 220, 440, 440);
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 6.29); ctx.fill();

    // Far ridge silhouette, two layers, parallaxed by lateral position.
    for (const [base, amp, col, par] of [[0.50, 74, pal.far, 0.012], [0.545, 52, shade(pal.far, 0.78), 0.03]]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, H * base + 90);
      for (let x = 0; x <= W; x += 32) {
        const wx = x + plane.x * par * 10 + plane.z * par;
        const y = H * base - Math.abs(Math.sin(wx * 0.011)) * amp - Math.sin(wx * 0.004 + 2) * amp * 0.4 + plane.pitch * 70;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H * base + 90);
      ctx.closePath(); ctx.fill();
    }

    // A skein of valley birds, flapping across the light.
    ctx.strokeStyle = 'rgba(30,34,52,.75)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 7; i++) {
      const bx = ((time * 26 + i * 173) % (W + 240)) - 120;
      const by = 120 + Math.sin(i * 2.3) * 44 + Math.sin(time * 2 + i) * 5;
      const flap = Math.sin(time * 9 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by + flap);
      ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + flap);
      ctx.stroke();
    }
  }

  function drawTerrain(plane, mission, project) {
    const pal = mission.palette;
    const kindColor = { river: pal.river, bank: '#c9b183', rock: pal.rock, dry: pal.dry, hill: pal.hill, field: pal.field };
    const distances = [];
    for (let d = 26; d < 3200; d *= 1.16) distances.push(d);
    distances.push(3400);
    const xs = [];
    for (let x = -1500; x <= 1500; x += 125) xs.push(x);

    // Far strips first so nearer ground paints over them.
    for (let i = distances.length - 2; i >= 0; i--) {
      const z0 = plane.z + distances[i], z1 = plane.z + distances[i + 1];
      const fog = clamp(distances[i] / 3200, 0, 1) * 0.72;
      for (let j = 0; j < xs.length - 1; j++) {
        const x0 = plane.x * 0.55 + xs[j], x1 = plane.x * 0.55 + xs[j + 1];
        const h00 = terrainHeight(x0, z0, mission), h10 = terrainHeight(x1, z0, mission);
        const h11 = terrainHeight(x1, z1, mission), h01 = terrainHeight(x0, z1, mission);
        const p00 = project(x0, h00, z0), p10 = project(x1, h10, z0);
        const p11 = project(x1, h11, z1), p01 = project(x0, h01, z1);
        if (!p00 || !p10 || !p11 || !p01) continue;
        const midH = (h00 + h10 + h11 + h01) / 4;
        const kind = groundKind((x0 + x1) / 2, (z0 + z1) / 2, midH, mission);
        const slope = clamp(1 + ((h01 + h11) - (h00 + h10)) / 160, 0.72, 1.22);
        const checker = ((Math.floor(z0 / 260) + j) % 2 === 0) ? 1 : 0.94;
        ctx.fillStyle = mix(shade(kindColor[kind], slope * checker), pal.skyLow, fog);
        ctx.beginPath();
        ctx.moveTo(p00.x, p00.y); ctx.lineTo(p10.x, p10.y);
        ctx.lineTo(p11.x, p11.y); ctx.lineTo(p01.x, p01.y);
        ctx.closePath(); ctx.fill();
      }
    }

    // River sparkle: bright dashes riding the centreline.
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    for (let d = 120; d < 2400; d += 170) {
      const z = plane.z + d;
      const a = project(riverX(z) - 26, terrainHeight(riverX(z), z, mission) + 1, z);
      const b = project(riverX(z + 60) + 20, terrainHeight(riverX(z + 60), z + 60, mission) + 1, z + 60);
      if (!a || !b) continue;
      ctx.lineWidth = Math.max(1, 3.2 * a.s);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }

  function drawProps(plane, mission, project) {
    const baseTile = Math.floor(plane.z / 400);
    const props = [];
    for (let t = baseTile; t < baseTile + 6; t++) props.push(...tileProps(t, mission));
    props.sort((a, b) => b.z - a.z);
    for (const prop of props) {
      const p = project(prop.x, prop.y, prop.z);
      if (!p || p.x < -80 || p.x > W + 80) continue;
      const s = prop.size * p.s;
      if (s < 2.2) continue;
      if (prop.kind === 'pine') {
        ctx.fillStyle = '#5a4230';
        ctx.fillRect(p.x - s * 0.05, p.y - s * 0.32, s * 0.1, s * 0.32);
        ctx.fillStyle = shade(mission.palette.hill, 0.72);
        for (let tier = 0; tier < 3; tier++) {
          const w = s * (0.62 - tier * 0.15), y = p.y - s * (0.28 + tier * 0.3);
          ctx.beginPath();
          ctx.moveTo(p.x - w / 2 + prop.lean * s * tier * 0.2, y);
          ctx.lineTo(p.x + w / 2 + prop.lean * s * tier * 0.2, y);
          ctx.lineTo(p.x + prop.lean * s * tier * 0.2, y - s * 0.44);
          ctx.closePath(); ctx.fill();
        }
      } else {
        const w = s * 1.5, h = s * 0.85;
        ctx.fillStyle = '#e8dcc4';
        ctx.fillRect(p.x - w / 2, p.y - h, w, h);
        ctx.fillStyle = '#a34a38';
        ctx.beginPath();
        ctx.moveTo(p.x - w * 0.62, p.y - h);
        ctx.lineTo(p.x + w * 0.62, p.y - h);
        ctx.lineTo(p.x, p.y - h - s * 0.55);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd977';
        ctx.fillRect(p.x - w * 0.28, p.y - h * 0.66, w * 0.18, h * 0.3);
        ctx.fillRect(p.x + w * 0.12, p.y - h * 0.66, w * 0.18, h * 0.3);
      }
    }
  }

  function quad(points, fill) {
    if (points.some((p) => !p)) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath(); ctx.fill();
  }

  function drawRunway(plane, course, project, time) {
    const rw = course.runway;
    const y = rw.elevation + 0.6;
    const near = Math.max(rw.zStart, plane.z + 24);
    if (plane.z > rw.zStart + rw.length + 200) return;
    // Apron, strip, threshold piano keys and centreline.
    quad([project(rw.x - rw.width, y - 0.3, rw.zStart - 60), project(rw.x + rw.width, y - 0.3, rw.zStart - 60),
          project(rw.x + rw.width, y - 0.3, rw.zStart + rw.length + 60), project(rw.x - rw.width, y - 0.3, rw.zStart + rw.length + 60)], '#7d7a6e');
    quad([project(rw.x - rw.width / 2, y, near), project(rw.x + rw.width / 2, y, near),
          project(rw.x + rw.width / 2, y, rw.zStart + rw.length), project(rw.x - rw.width / 2, y, rw.zStart + rw.length)], '#3c4149');
    for (let i = 0; i < 6; i++) {
      const x = rw.x - rw.width / 2 + 7 + i * (rw.width - 14) / 5;
      quad([project(x - 2.4, y + 0.2, rw.zStart + 12), project(x + 2.4, y + 0.2, rw.zStart + 12),
            project(x + 2.4, y + 0.2, rw.zStart + 58), project(x - 2.4, y + 0.2, rw.zStart + 58)], '#f4f1e4');
    }
    for (let z = rw.zStart + 90; z < rw.zStart + rw.length - 40; z += 92) {
      quad([project(rw.x - 1.8, y + 0.2, z), project(rw.x + 1.8, y + 0.2, z),
            project(rw.x + 1.8, y + 0.2, z + 46), project(rw.x - 1.8, y + 0.2, z + 46)], '#f7e9b8');
    }
    // Edge lights and the two green threshold lamps, breathing gently.
    for (let z = rw.zStart; z <= rw.zStart + rw.length; z += 76) {
      for (const side of [-1, 1]) {
        const p = project(rw.x + side * (rw.width / 2 + 5), y + 2, z);
        if (!p) continue;
        const glow = 0.65 + 0.35 * Math.sin(time * 3 + z * 0.02);
        ctx.fillStyle = z === rw.zStart ? `rgba(90,255,150,${glow})` : `rgba(255,214,120,${glow})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, 2.6 * p.s), 0, 6.29); ctx.fill();
      }
    }
    // Hangar and windsock beside the strip.
    const hangar = project(rw.x + 128, y, rw.zStart + 210);
    if (hangar && hangar.s > 0.04) {
      const w = 96 * hangar.s, h = 34 * hangar.s;
      ctx.fillStyle = '#8c5a44';
      ctx.beginPath();
      ctx.moveTo(hangar.x - w / 2, hangar.y);
      ctx.quadraticCurveTo(hangar.x, hangar.y - h * 1.7, hangar.x + w / 2, hangar.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5e3b2c';
      ctx.fillRect(hangar.x - w * 0.3, hangar.y - h * 0.92, w * 0.6, h * 0.92);
    }
    const sock = project(rw.x - 86, y, rw.zStart + 90);
    if (sock && sock.s > 0.04) {
      const h = 30 * sock.s;
      ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = Math.max(1, 2 * sock.s);
      ctx.beginPath(); ctx.moveTo(sock.x, sock.y); ctx.lineTo(sock.x, sock.y - h); ctx.stroke();
      ctx.fillStyle = '#e8763a';
      ctx.beginPath();
      ctx.moveTo(sock.x, sock.y - h);
      ctx.lineTo(sock.x + 26 * sock.s, sock.y - h + 4 * sock.s + Math.sin(time * 4) * 2);
      ctx.lineTo(sock.x, sock.y - h + 9 * sock.s);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawCargoZone(course, project, time, dropped) {
    const zone = course.cargoZone;
    if (!zone) return;
    for (const [r, col] of [[zone.r, 'rgba(255,120,70,.28)'], [zone.r * 0.62, 'rgba(255,190,90,.4)'], [zone.r * 0.3, 'rgba(255,240,200,.55)']]) {
      const pts = [];
      for (let a = 0; a <= 20; a++) {
        const t = (a / 20) * Math.PI * 2;
        pts.push(project(zone.x + Math.cos(t) * r, zone.y + 1.5, zone.z + Math.sin(t) * r));
      }
      if (pts.some((p) => !p)) continue;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      pts.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.closePath(); ctx.fill();
    }
    if (!dropped) {
      const beacon = project(zone.x, zone.y + 130 + Math.sin(time * 2.4) * 10, zone.z);
      if (beacon) {
        ctx.fillStyle = '#ffb35c';
        ctx.font = `bold ${Math.max(13, 30 * beacon.s)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('▼ MAIL DROP', beacon.x, beacon.y);
      }
    }
  }

  function drawRings(plane, course, project, time, nextIndex) {
    const rings = [...course.rings].sort((a, b) => b.z - a.z);
    for (const ring of rings) {
      if (ring.z < plane.z - 60) continue;
      const p = project(ring.x, ring.y, ring.z);
      if (!p) continue;
      const idx = course.rings.indexOf(ring);
      const isNext = idx === nextIndex;
      const rPx = ring.r * p.s;
      if (rPx < 3) continue;
      // Beacon pillar so the next ring reads from a mile out.
      if (isNext) {
        const ground = project(ring.x, ring.y - ring.r, ring.z);
        const top = project(ring.x, ring.y + ring.r * 2.6, ring.z);
        if (ground && top) {
          const g = ctx.createLinearGradient(0, top.y, 0, ground.y);
          g.addColorStop(0, 'rgba(255,205,90,0)');
          g.addColorStop(1, 'rgba(255,205,90,.34)');
          ctx.fillStyle = g;
          ctx.fillRect(p.x - Math.max(3, rPx * 0.16), top.y, Math.max(6, rPx * 0.32), ground.y - top.y);
        }
      }
      const pulse = isNext ? 1 + Math.sin(time * 4 + ring.pulse) * 0.045 : 1;
      ctx.save();
      ctx.shadowColor = isNext ? 'rgba(255,190,70,.95)' : 'rgba(120,220,255,.7)';
      ctx.shadowBlur = isNext ? 26 : 12;
      const farFade = clamp(1.25 - p.dz / 1700, 0.32, 0.92);
      ctx.strokeStyle = ring.taken ? 'rgba(110,255,170,.5)'
        : ring.missed ? 'rgba(255,110,110,.45)'
        : isNext ? '#ffcf5e' : `rgba(140,225,255,${farFade})`;
      ctx.lineWidth = Math.max(2.5, rPx * 0.13);
      ctx.beginPath(); ctx.arc(p.x, p.y, rPx * pulse, 0, 6.29); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = Math.max(1, rPx * 0.035);
      ctx.beginPath(); ctx.arc(p.x, p.y, rPx * pulse * 0.93, 0, 6.29); ctx.stroke();
      // Lanterns around the rim.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + time * (isNext ? 0.7 : 0.15);
        ctx.fillStyle = isNext ? '#fff0bc' : '#dff6ff';
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * rPx * pulse, p.y + Math.sin(a) * rPx * pulse,
                Math.max(1.3, rPx * 0.055), 0, 6.29);
        ctx.fill();
      }
      if (isNext && rPx > 16) {
        ctx.fillStyle = 'rgba(255,240,200,.95)';
        ctx.font = `bold ${clamp(rPx * 0.34, 13, 30)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(String(idx + 1), p.x, p.y - rPx * pulse - 10);
      }
      ctx.restore();
    }
  }

  function drawClouds(plane, mission, project) {
    const clouds = cloudField(plane.z).sort((a, b) => b.z - a.z);
    for (const cloud of clouds) {
      const p = project(cloud.x, cloud.y, cloud.z);
      if (!p || p.x < -420 || p.x > W + 420) continue;
      const w = cloud.w * p.s, h = w * 0.30;
      if (w < 8) continue;
      ctx.fillStyle = mission.palette.cloud;
      for (const [ox, oy, s] of [[-0.32, 0.08, 0.55], [0, -0.1, 0.78], [0.34, 0.06, 0.6], [0.05, 0.16, 0.66]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox * w, p.y + oy * h, w * s * 0.5, h * s * 0.62, 0, 0, 6.29);
        ctx.fill();
      }
    }
  }

  function drawSpeedStreaks(plane, time) {
    if (!plane.boost && plane.speed < 185) return;
    ctx.strokeStyle = 'rgba(255,255,255,.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + Math.sin(i * 7.3) * 0.2;
      const r0 = 330 + ((time * 900 + i * 137) % 260);
      const x0 = W / 2 + Math.cos(a) * r0, y0 = H / 2 + Math.sin(a) * r0 * 0.62;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + Math.cos(a) * 54, y0 + Math.sin(a) * 34);
      ctx.stroke();
    }
  }

  return {
    // Full scene under the aircraft and HUD.
    drawScene(state) {
      const { plane, mission, course, time, camera, nextRingIndex, cargoDropped } = state;
      drawSky(mission, plane, time);
      ctx.save();
      // Bank tilts the world; shake rattles it.
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-plane.roll * 0.30);
      if (plane.shake > 0) {
        ctx.translate((Math.random() - 0.5) * plane.shake * 13,
                      (Math.random() - 0.5) * plane.shake * 11);
      }
      ctx.translate(-W / 2, -H / 2);
      const project = makeProjector(plane, camera);
      drawTerrain(plane, mission, project);
      drawProps(plane, mission, project);
      drawRunway(plane, course, project, time);
      drawCargoZone(course, project, time, cargoDropped);
      drawRings(plane, course, project, time, nextRingIndex);
      drawClouds(plane, mission, project);
      ctx.restore();
      drawSpeedStreaks(plane, time);
      // Gentle vignette to seat the eye.
      const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, 'rgba(10,12,26,.34)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);
    },
    projectorFor(plane, camera) { return makeProjector(plane, camera); },
  };
}
