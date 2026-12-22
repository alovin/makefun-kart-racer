// Kart physics, rival AI and item effects.
// A kart is a heading plus a velocity vector; grip pulls velocity toward
// the heading, and drifting loosens that grip for a charged mini-boost.
import { RACERS, TOTAL_LAPS, clamp, angleWrap } from "./config.js";
import { SAMPLES, START_INDEX, pointAt, surfaceAt, nearestIndex } from "./track.js";
import { sfx } from "./audio.js";

export function makeGrid() {
  return RACERS.map((r, i) => {
    // Two staggered columns behind the start line, player in pole position.
    const row = Math.floor(i / 2);
    const lane = i % 2 === 0 ? -48 : 48;
    const back = 10 + row * 9;
    const p = pointAt(START_INDEX - back, lane);
    return {
      ...r, isPlayer: i === 0,
      x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0,
      index: START_INDEX - back, progress: -back, lap: 1,
      item: null, boost: 0, shield: 0, spin: 0, magnet: 0,
      driftCharge: 0, drifting: false, finished: false, finishTime: 0,
      laneBias: (i % 3 - 1) * 34, wobble: Math.random() * Math.PI * 2,
      bestLap: Infinity, lapStart: 0, surface: "road",
    };
  });
}

const MAX_SPEED = 430;

function driveKart(k, steer, throttle, brake, drift, dt, race) {
  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += dt * 11;
    k.vx *= Math.pow(0.12, dt); k.vy *= Math.pow(0.12, dt);
    k.x += k.vx * dt; k.y += k.vy * dt;
    return;
  }
  const speed = Math.hypot(k.vx, k.vy);
  const surfaceCap = k.surface === "grass" ? 0.42 : k.surface === "dirt" ? 0.78 : 1;
  const boostCap = k.boost > 0 ? 1.45 : 1;
  const cap = MAX_SPEED * surfaceCap * boostCap * (k.isPlayer ? 1 : k.skill);
  k.drifting = drift && speed > 150 && Math.abs(steer) > 0.1;
  const turnRate = (k.drifting ? 2.9 : 2.25) * clamp(speed / 190, 0, 1);
  k.angle += steer * turnRate * dt * (throttle < 0 ? -1 : 1);
  if (k.drifting) k.driftCharge = Math.min(1.6, k.driftCharge + dt);
  else if (k.driftCharge > 0.55) {
    k.boost = Math.max(k.boost, 0.55 + k.driftCharge * 0.5);
    if (k.isPlayer) sfx.boost();
    k.driftCharge = 0;
  } else k.driftCharge = Math.max(0, k.driftCharge - dt * 2);

  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  const forward = k.vx * fx + k.vy * fy;
  if (throttle > 0) {
    const accel = (forward < cap ? 360 : 60) * (k.boost > 0 ? 1.5 : 1);
    k.vx += fx * accel * dt; k.vy += fy * accel * dt;
  }
  if (brake) { k.vx -= fx * 420 * dt; k.vy -= fy * 420 * dt; }
  if (throttle < 0 && forward > -130) { k.vx -= fx * 240 * dt; k.vy -= fy * 240 * dt; }

  // Grip: kill sideways velocity. Drifting keeps some slide.
  const sideX = -fy, sideY = fx;
  const side = k.vx * sideX + k.vy * sideY;
  const grip = k.drifting ? 2.2 : 9;
  k.vx -= sideX * side * Math.min(1, grip * dt);
  k.vy -= sideY * side * Math.min(1, grip * dt);
  // Drag toward the surface cap.
  const drag = Math.pow(k.surface === "grass" ? 0.25 : 0.55, dt);
  k.vx *= drag; k.vy *= drag;
  const sp = Math.hypot(k.vx, k.vy);
  const hardCap = cap * 1.25;
  if (sp > hardCap) { k.vx *= hardCap / sp; k.vy *= hardCap / sp; }
  k.x += k.vx * dt; k.y += k.vy * dt;
  if (k.boost > 0) k.boost -= dt;
  if (k.shield > 0) k.shield -= dt;
  if (k.magnet > 0) k.magnet -= dt;
}

function aiControls(k, dt, race) {
  k.wobble += dt * 0.7;
  const look = 16 + Math.hypot(k.vx, k.vy) * 0.055;
  // Rubber-banding keeps the pack honest but beatable.
  const gap = race.playerProgress - k.progress;
  const lane = k.laneBias + Math.sin(k.wobble) * 22;
  const target = pointAt(k.index + look, lane);
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  const diff = angleWrap(want - k.angle);
  const steer = clamp(diff * 2.4, -1, 1);
  const sharp = Math.abs(diff) > 0.85;
  const throttle = sharp ? 0.35 : 1;
  const drift = Math.abs(diff) > 0.45 && Math.abs(diff) < 1.1;
  k.skillNow = k.skill * clamp(1 + gap * 0.00035, 0.94, 1.07);
  return { steer, throttle, brake: sharp && Math.hypot(k.vx, k.vy) > 330, drift };
}

export function updateKart(k, input, dt, race) {
  const surf = surfaceAt(k.x, k.y, k.index);
  k.surface = surf.kind;
  const prevIndex = k.index;
  k.index = surf.index;
  // Progress in samples, unwrapped across the start line.
  let delta = k.index - prevIndex;
  const n = SAMPLES.length;
  if (delta < -n / 2) delta += n;
  if (delta > n / 2) delta -= n;
  if (Math.abs(delta) < 60) k.progress += delta;

  if (k.isPlayer) {
    driveKart(k, input.steer, input.throttle, input.brake, input.drift, dt, race);
  } else {
    const c = aiControls(k, dt, race);
    const saved = k.skill;
    k.skill = k.skillNow || k.skill;
    driveKart(k, c.steer, c.throttle, c.brake, c.drift, dt, race);
    k.skill = saved;
    // Rivals use items on a timer when someone is close.
    if (k.item && race.state === "race") {
      k.itemTimer = (k.itemTimer || 2 + Math.random() * 3) - dt;
      if (k.itemTimer <= 0) { useItem(k, race); k.itemTimer = 3 + Math.random() * 4; }
    }
  }

  // Lap counting: progress crosses each multiple of the sample count.
  const lapNow = Math.floor(k.progress / SAMPLES.length) + 1;
  if (lapNow > k.lap && race.state === "race") {
    const lapTime = race.time - k.lapStart;
    if (k.lap >= 1 && lapTime > 5) k.bestLap = Math.min(k.bestLap, lapTime);
    k.lapStart = race.time;
    k.lap = lapNow;
    if (k.isPlayer && lapNow <= TOTAL_LAPS) { race.banner = lapNow === TOTAL_LAPS ? "FINAL LAP!" : "LAP " + lapNow; race.bannerT = 2.2; sfx.lap(); }
    if (lapNow > TOTAL_LAPS && !k.finished) {
      k.finished = true;
      k.finishTime = race.time;
      race.finishOrder.push(k);
      if (k.isPlayer) race.playerFinished = true;
    }
  }
}

export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < 46) {
        const push = (46 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          a.vx += nx * rel * 0.7; a.vy += ny * rel * 0.7;
          b.vx -= nx * rel * 0.7; b.vy -= ny * rel * 0.7;
          if ((a.isPlayer || b.isPlayer) && rel < -60) sfx.bump();
        }
      }
    }
  }
}

const ITEM_KEYS = ["chili", "bubble", "spark", "magnet"];
export function grantItem(k, race) {
  if (k.item) return false;
  // Comeback weighting: trailing karts draw stronger items more often.
  const rank = race.rankOf(k);
  const roll = Math.random();
  if (rank >= 6 && roll < 0.45) k.item = "magnet";
  else k.item = ITEM_KEYS[Math.floor(Math.random() * ITEM_KEYS.length)];
  if (k.isPlayer) sfx.pickup();
  return true;
}

export function useItem(k, race) {
  if (!k.item || k.spin > 0) return;
  const item = k.item;
  k.item = null;
  if (item === "chili") { k.boost = Math.max(k.boost, 2.4); if (k.isPlayer) sfx.boost(); }
  if (item === "bubble") k.shield = 9;
  if (item === "magnet") {
    k.magnet = 6;
    k.boost = Math.max(k.boost, 1.6);
    // The star tugs every rival ahead of you briefly off line.
    for (const other of race.karts) {
      if (other !== k && other.progress > k.progress && other.shield <= 0) {
        other.vx += (Math.random() - 0.5) * 130;
        other.vy += (Math.random() - 0.5) * 130;
      }
    }
    if (k.isPlayer) sfx.boost();
  }
  if (item === "spark") {
    race.mines.push({
      x: k.x - Math.cos(k.angle) * 44,
      y: k.y - Math.sin(k.angle) * 44,
      owner: k, armed: 0.8, life: 25,
    });
  }
}

export function updateMines(race, dt) {
  for (const mine of race.mines) {
    mine.life -= dt;
    if (mine.armed > 0) mine.armed -= dt;
    if (mine.armed > 0) continue;
    for (const k of race.karts) {
      if (k === mine.owner && mine.life > 23) continue;
      if (Math.hypot(k.x - mine.x, k.y - mine.y) < 34) {
        mine.life = 0;
        if (k.shield > 0) { k.shield = 0; race.banner = k.isPlayer ? "SHIELD POPPED!" : ""; race.bannerT = 1.4; }
        else { k.spin = 1.15; k.boost = 0; if (k.isPlayer) sfx.spin(); }
        race.bursts.push({ x: mine.x, y: mine.y, t: 0, color: "#ffd60a" });
        break;
      }
    }
  }
  race.mines = race.mines.filter((m) => m.life > 0);
}

export function rankKarts(karts) {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}
