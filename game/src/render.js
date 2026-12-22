// All drawing: orchard scenery, the road ribbon, karts, crates and effects.
// North-up camera that follows the player; the whole circuit is pre-rendered
// once to an offscreen canvas so each frame is a single blit plus actors.
import { VIEW_W, VIEW_H, TRACK_HALF_WIDTH, ITEMS, clamp } from "./config.js";
import { SAMPLES, START_INDEX, SHORTCUT, WORLD, pointAt, CRATE_ROWS, BOOST_PADS } from "./track.js";

function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function ribbon(ctx, halfWidth, style) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES.length; i++) {
    const s = SAMPLES[i % SAMPLES.length];
    const x = s.x + s.nx * halfWidth, y = s.y + s.ny * halfWidth;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = SAMPLES.length; i >= 0; i--) {
    const s = SAMPLES[i % SAMPLES.length];
    ctx.lineTo(s.x - s.nx * halfWidth, s.y - s.ny * halfWidth);
  }
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

function drawTree(ctx, x, y, r, rnd) {
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath(); ctx.ellipse(x + 6, y + 8, r, r * 0.8, 0, 0, 7); ctx.fill();
  const greens = ["#2d6a4f", "#40916c", "#52b788", "#74c69d"];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = greens[Math.floor(rnd() * greens.length)];
    ctx.beginPath();
    ctx.arc(x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r, r * (0.55 + rnd() * 0.3), 0, 7);
    ctx.fill();
  }
  // Orchard fruit dots.
  ctx.fillStyle = "#ffb703";
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(x + (rnd() - 0.5) * r * 1.5, y + (rnd() - 0.5) * r * 1.5, 4, 0, 7);
    ctx.fill();
  }
}

let scenery = null;
function buildScenery() {
  const c = document.createElement("canvas");
  c.width = WORLD.w; c.height = WORLD.h;
  const ctx = c.getContext("2d");
  const rnd = seeded(20261223);
  // Mown grass stripes.
  ctx.fillStyle = "#57a773";
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let x = 0; x < WORLD.w; x += 160) {
    ctx.fillStyle = (x / 160) % 2 ? "rgba(255,255,255,0.05)" : "rgba(0,60,20,0.06)";
    ctx.fillRect(x, 0, 160, WORLD.h);
  }
  // Pond inside the S-bend.
  ctx.fillStyle = "#4cc9f0";
  ctx.beginPath(); ctx.ellipse(1180, 1010, 150, 84, -0.4, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath(); ctx.ellipse(1130, 980, 80, 34, -0.4, 0, 7); ctx.fill();
  // Dirt shortcut under the road edges.
  ctx.strokeStyle = "#c19a6b";
  ctx.lineWidth = 124; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath();
  SHORTCUT.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
  ctx.strokeStyle = "rgba(120,82,45,0.5)";
  ctx.lineWidth = 6; ctx.setLineDash([26, 30]);
  ctx.beginPath();
  SHORTCUT.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
  ctx.setLineDash([]);
  // Kerbs, then asphalt, then centre dashes.
  ribbon(ctx, TRACK_HALF_WIDTH + 16, "#e63946");
  ribbon(ctx, TRACK_HALF_WIDTH + 7, "#f8f9fa");
  ribbon(ctx, TRACK_HALF_WIDTH, "#3d405b");
  ribbon(ctx, TRACK_HALF_WIDTH - 8, "#454968");
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 6; ctx.setLineDash([34, 40]);
  ctx.beginPath();
  SAMPLES.forEach((s, i) => i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y));
  ctx.closePath(); ctx.stroke();
  ctx.setLineDash([]);
  // Start / finish chequer band across the home straight.
  const s0 = SAMPLES[START_INDEX];
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(Math.atan2(s0.ty, s0.tx));
  const cell = (TRACK_HALF_WIDTH * 2) / 10;
  for (let r = 0; r < 3; r++) for (let col = 0; col < 10; col++) {
    ctx.fillStyle = (r + col) % 2 ? "#111" : "#fff";
    ctx.fillRect(-cell * 1.5 + r * cell, -TRACK_HALF_WIDTH + col * cell, cell, cell);
  }
  ctx.restore();
  // Grid slots exactly where makeGrid() places the eight karts.
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const row = Math.floor(i / 2);
    const lane = i % 2 === 0 ? -48 : 48;
    const p = pointAt(START_INDEX - (10 + row * 9), lane);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.strokeRect(-46, -36, 92, 72);
    ctx.restore();
  }
  // Boost pads: glowing chevrons.
  for (const pad of BOOST_PADS) {
    const p = pointAt(pad.index, pad.lane);
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = "rgba(0,245,212,0.28)";
    ctx.fillRect(-42, -40, 84, 80);
    ctx.fillStyle = "#00f5d4";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 26 - 12, -26); ctx.lineTo(i * 26 + 14, 0); ctx.lineTo(i * 26 - 12, 26);
      ctx.lineTo(i * 26 - 24, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Grandstand along the top (home) straight.
  ctx.fillStyle = "#6d597a";
  ctx.fillRect(880, 52, 560, 104);
  for (let i = 0; i < 340; i++) {
    ctx.fillStyle = ["#ffd166", "#ef476f", "#06d6a0", "#f8f9fa", "#4361ee"][Math.floor(rnd() * 5)];
    ctx.beginPath();
    ctx.arc(892 + rnd() * 536, 62 + rnd() * 84, 5, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = "#22223b";
  ctx.fillRect(880, 16, 560, 36);
  ctx.fillStyle = "#ffd60a";
  ctx.font = "bold 24px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("★ NEON ORCHARD GRAND PRIX ★", 1160, 42);
  // Trees and flowers, kept off the road.
  let placed = 0, guard = 0;
  while (placed < 150 && guard++ < 4000) {
    const x = 60 + rnd() * (WORLD.w - 120);
    const y = 60 + rnd() * (WORLD.h - 120);
    let clear = true;
    for (let i = 0; i < SAMPLES.length; i += 4) {
      const dx = SAMPLES[i].x - x, dy = SAMPLES[i].y - y;
      if (dx * dx + dy * dy < 190 * 190) { clear = false; break; }
    }
    if (!clear) continue;
    drawTree(ctx, x, y, 30 + rnd() * 34, rnd);
    placed++;
  }
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = ["#fff", "#ffd60a", "#ff8fab"][Math.floor(rnd() * 3)];
    ctx.beginPath();
    ctx.arc(rnd() * WORLD.w, rnd() * WORLD.h, 3, 0, 7);
    ctx.fill();
  }
  return c;
}

export function drawKart(ctx, k, time) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.ellipse(4, 7, 34, 24, 0, 0, 7); ctx.fill();
  ctx.rotate(k.angle);
  // Boost flames.
  if (k.boost > 0) {
    const flick = 26 + Math.sin(time * 40 + k.x) * 10;
    const grad = ctx.createLinearGradient(-30, 0, -30 - flick - 26, 0);
    grad.addColorStop(0, "#fff3b0"); grad.addColorStop(0.4, "#ff8500"); grad.addColorStop(1, "rgba(255,60,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-28, -11); ctx.lineTo(-30 - flick - 26, 0); ctx.lineTo(-28, 11);
    ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = "#16161d";
  for (const [wx, wy] of [[18, -24], [18, 24], [-20, -25], [-20, 25]]) {
    ctx.save(); ctx.translate(wx, wy);
    ctx.fillRect(-11, -7, 22, 14);
    ctx.fillStyle = "#495057"; ctx.fillRect(-3, -7, 6, 14);
    ctx.restore(); ctx.fillStyle = "#16161d";
  }
  // Body: nose, cockpit, rear wing.
  ctx.fillStyle = k.color;
  ctx.beginPath();
  ctx.moveTo(38, 0); ctx.quadraticCurveTo(34, -19, 12, -20);
  ctx.lineTo(-24, -21); ctx.quadraticCurveTo(-34, -12, -34, 0);
  ctx.quadraticCurveTo(-34, 12, -24, 21); ctx.lineTo(12, 20);
  ctx.quadraticCurveTo(34, 19, 38, 0);
  ctx.fill();
  ctx.fillStyle = k.dark;
  ctx.fillRect(-38, -27, 10, 54); // rear wing
  ctx.fillRect(8, -15, 20, 30);   // nose stripe base
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillRect(10, -4, 24, 8);    // racing stripe
  ctx.fillStyle = "#22223b";
  ctx.beginPath(); ctx.ellipse(-8, 0, 15, 13, 0, 0, 7); ctx.fill(); // seat
  // Driver helmet.
  ctx.fillStyle = k.helmet;
  ctx.beginPath(); ctx.arc(-8, 0, 11.5, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(20,20,40,0.85)";
  ctx.beginPath(); ctx.ellipse(-2, 0, 6, 8.5, 0, 0, 7); ctx.fill(); // visor
  ctx.fillStyle = "#fff";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(k.number || ""), -26, 5);
  ctx.restore();
  // Bubble shield + magnet aura + name tag.
  if (k.shield > 0) {
    ctx.strokeStyle = "rgba(76,201,240,0.9)";
    ctx.fillStyle = "rgba(76,201,240,0.16)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(k.x, k.y, 46 + Math.sin(time * 5) * 3, 0, 7);
    ctx.fill(); ctx.stroke();
  }
  if (k.magnet > 0) {
    ctx.strokeStyle = "rgba(247,37,133,0.8)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(k.x, k.y, 52, time * 3, time * 3 + 4.4); ctx.stroke();
  }
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  const w = ctx.measureText(k.name).width + 14;
  ctx.beginPath(); ctx.roundRect(k.x - w / 2, k.y - 66, w, 21, 10); ctx.fill();
  ctx.fillStyle = k.isPlayer ? "#ffd60a" : "#fff";
  ctx.fillText(k.name, k.x, k.y - 51);
  if (k.isPlayer) {
    ctx.fillStyle = "#ffd60a";
    ctx.beginPath();
    ctx.moveTo(k.x - 9, k.y - 78); ctx.lineTo(k.x + 9, k.y - 78); ctx.lineTo(k.x, k.y - 68);
    ctx.closePath(); ctx.fill();
  }
}

function drawCrate(ctx, x, y, time, phase) {
  const bob = Math.sin(time * 3 + phase) * 5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.sin(time * 1.6 + phase) * 0.16);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(0, 26 - bob, 24, 8, 0, 0, 7); ctx.fill();
  const grad = ctx.createLinearGradient(-24, -24, 24, 24);
  grad.addColorStop(0, "#ffe45e"); grad.addColorStop(0.5, "#ff9e00"); grad.addColorStop(1, "#f72585");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(-25, -25, 50, 50, 10); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-25, -25, 50, 50, 10); ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("?", 0, 13);
  ctx.restore();
}

export function drawWorld(ctx, race) {
  if (!scenery) scenery = buildScenery();
  const player = race.karts[0];
  const camX = clamp(player.x, VIEW_W / 2 - 60, WORLD.w - VIEW_W / 2 + 60);
  const camY = clamp(player.y, VIEW_H / 2 - 40, WORLD.h - VIEW_H / 2 + 40);
  race.cam = { x: camX, y: camY };
  ctx.save();
  ctx.translate(VIEW_W / 2 - camX, VIEW_H / 2 - camY);
  ctx.drawImage(scenery, 0, 0);
  // Item crates (rows of four across the road).
  race.crates.forEach((crate, i) => {
    if (crate.taken > 0) return;
    drawCrate(ctx, crate.x, crate.y, race.time, i * 1.3);
  });
  // Spark mines.
  for (const mine of race.mines) {
    const pulse = 1 + Math.sin(race.time * 9) * 0.18;
    ctx.fillStyle = "#343a40";
    ctx.beginPath(); ctx.arc(mine.x, mine.y, 15 * pulse, 0, 7); ctx.fill();
    ctx.fillStyle = mine.armed > 0 ? "#adb5bd" : "#ffd60a";
    ctx.font = "bold 19px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✦", mine.x, mine.y + 7);
  }
  // Drift smoke + bursts.
  for (const p of race.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = clamp(1 - p.t / p.life, 0, 1) * 0.75;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + p.t * 22, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const burst of race.bursts) {
    ctx.strokeStyle = burst.color;
    ctx.lineWidth = 5;
    ctx.globalAlpha = clamp(1 - burst.t * 2.2, 0, 1);
    ctx.beginPath(); ctx.arc(burst.x, burst.y, 12 + burst.t * 130, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Karts, slowest first so the leader draws on top.
  const sorted = [...race.karts].sort((a, b) => a.progress - b.progress);
  for (const k of sorted) drawKart(ctx, k, race.time);
  // Start gantry: posts either side of the line, banner pill kept readable.
  const s0 = SAMPLES[START_INDEX];
  ctx.fillStyle = "#22223b";
  ctx.beginPath(); ctx.arc(s0.x + s0.nx * (TRACK_HALF_WIDTH + 26), s0.y + s0.ny * (TRACK_HALF_WIDTH + 26), 16, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(s0.x - s0.nx * (TRACK_HALF_WIDTH + 26), s0.y - s0.ny * (TRACK_HALF_WIDTH + 26), 16, 0, 7); ctx.fill();
  ctx.fillStyle = "#e63946";
  ctx.beginPath(); ctx.roundRect(s0.x - 196, s0.y + TRACK_HALF_WIDTH + 22, 392, 46, 12); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("★ NEON ORCHARD GP ★", s0.x, s0.y + TRACK_HALF_WIDTH + 54);
  ctx.restore();
  return race.cam;
}

export { CRATE_ROWS, ITEMS };
