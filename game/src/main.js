// Neon Orchard Kart GP — race orchestration.
// States: title (karts on the grid) -> countdown -> race -> results.
import { VIEW_W, VIEW_H, TOTAL_LAPS } from "./config.js";
import { CRATE_ROWS, BOOST_PADS, pointAt } from "./track.js";
import { makeGrid, updateKart, collideKarts, grantItem, useItem, updateMines, rankKarts } from "./karts.js";
import { keys, installInput, consumeItemPress, consumeStartPress } from "./input.js";
import { drawWorld } from "./render.js";
import { drawHud, drawTitle, drawCountdown, drawResults, drawPaused } from "./hud.js";
import { sfx, engine, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = VIEW_W;
canvas.height = VIEW_H;

function makeCrates() {
  const crates = [];
  for (const index of CRATE_ROWS) {
    for (const lane of [-72, -24, 24, 72]) {
      const p = pointAt(index, lane);
      crates.push({ x: p.x, y: p.y, taken: 0 });
    }
  }
  return crates;
}

let race;
function newRace(state = "title") {
  race = {
    state, time: 0, countdown: 3.2, lastCount: 4,
    karts: makeGrid(), crates: makeCrates(), mines: [],
    particles: [], bursts: [], finishOrder: [],
    banner: "", bannerT: 0, playerFinished: false, paused: false,
    cam: { x: 0, y: 0 },
    rankOf(k) { return rankKarts(this.karts).indexOf(k) + 1; },
    get playerProgress() { return this.karts[0].progress; },
  };
  race.karts.forEach((k, i) => { k.number = i + 1; });
  return race;
}
newRace();

function startCountdown() {
  newRace("countdown");
  race.countdown = 3.2;
}

installInput(
  () => { if (race.state === "race") race.paused = !race.paused; },
  () => toggleMute(),
  () => startCountdown(),
);
document.getElementById("start-btn").addEventListener("click", () => {
  if (race.state === "title" || race.state === "results") startCountdown();
});

function playerInput() {
  return {
    steer: (keys.left ? -1 : 0) + (keys.right ? 1 : 0),
    throttle: keys.up ? 1 : keys.down ? -1 : 0,
    brake: keys.down && Math.hypot(race.karts[0].vx, race.karts[0].vy) > 60,
    drift: keys.drift,
  };
}

function step(dt) {
  race.time += dt;
  if (race.bannerT > 0) race.bannerT -= dt;
  for (const p of race.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  race.particles = race.particles.filter((p) => p.t < p.life);
  for (const b of race.bursts) b.t += dt;
  race.bursts = race.bursts.filter((b) => b.t < 0.6);

  if (race.state === "title" || race.state === "results") {
    if (consumeStartPress()) startCountdown();
    return;
  }
  if (race.state === "countdown") {
    race.countdown -= dt;
    const n = Math.ceil(race.countdown);
    if (n !== race.lastCount && n >= 0) { race.lastCount = n; sfx.count(n === 0); }
    if (race.countdown <= -0.55) {
      race.state = "race";
      race.time = 0;
      race.karts.forEach((k) => { k.lapStart = 0; });
      race.banner = "GO!"; race.bannerT = 1.1;
    }
    return;
  }
  if (race.paused) return;

  const input = playerInput();
  if (consumeItemPress()) useItem(race.karts[0], race);
  for (const k of race.karts) {
    if (k.finished && !k.isPlayer) continue;
    updateKart(k, input, dt, race);
    // Drift smoke + boost sparks.
    if ((k.drifting || k.boost > 0) && Math.random() < 0.65) {
      race.particles.push({
        x: k.x - Math.cos(k.angle) * 30, y: k.y - Math.sin(k.angle) * 30,
        vx: -k.vx * 0.15 + (Math.random() - 0.5) * 40,
        vy: -k.vy * 0.15 + (Math.random() - 0.5) * 40,
        t: 0, life: 0.55, r: 7,
        color: k.boost > 0 ? "#ff9e00" : "rgba(240,240,240,0.9)",
      });
    }
  }
  collideKarts(race.karts);
  updateMines(race, dt);

  // Item crates respawn after a few seconds.
  for (const crate of race.crates) {
    if (crate.taken > 0) { crate.taken -= dt; continue; }
    for (const k of race.karts) {
      if (!k.item && Math.hypot(k.x - crate.x, k.y - crate.y) < 40) {
        if (grantItem(k, race)) crate.taken = 6;
        break;
      }
    }
  }
  // Boost pads.
  for (const pad of BOOST_PADS) {
    const p = pointAt(pad.index, pad.lane);
    for (const k of race.karts) {
      if (Math.hypot(k.x - p.x, k.y - p.y) < 52 && k.boost <= 0.2) {
        k.boost = 1.15;
        if (k.isPlayer) sfx.boost();
      }
    }
  }
  engine(Math.hypot(race.karts[0].vx, race.karts[0].vy) / 560, true);

  if (race.playerFinished) {
    race.state = "results";
    const place = rankKarts(race.karts).indexOf(race.karts[0]) + 1;
    sfx.finish(place === 1);
    engine(0, false);
  }
}

function frame(now) {
  const dt = Math.min(0.033, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  step(dt);
  drawWorld(ctx, race);
  if (race.state === "title") drawTitle(ctx, race);
  else {
    drawHud(ctx, race);
    if (race.state === "countdown") drawCountdown(ctx, race);
    if (race.state === "results") drawResults(ctx, race);
    if (race.paused) drawPaused(ctx);
  }
  requestAnimationFrame(frame);
}

// --- Screenshot staging (?shot=grid|race|items|finish) ---------------------
// Poses the real game state so screenshots are honest renders of play.
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  const place = (k, index, lane, speed) => {
    const p = pointAt(index, lane);
    k.x = p.x; k.y = p.y; k.angle = p.angle;
    k.vx = Math.cos(p.angle) * speed; k.vy = Math.sin(p.angle) * speed;
    k.index = index; k.progress = index;
  };
  if (shot === "grid") {
    // Cover shot: eight karts on the grid under the gantry, lights counting.
    race.state = "countdown";
    race.countdown = 2.4;
    race.time = 0;
    race.karts[0].item = "chili";
  } else if (shot === "race") {
    race.state = "race";
    race.time = 31.2;
    const spots = [[118, 0, 390], [112, -52, 370], [110, 54, 360], [104, -20, 345],
      [102, 30, 335], [97, -58, 325], [94, 12, 315], [90, 58, 300]];
    race.karts.forEach((k, i) => {
      place(k, spots[i][0], spots[i][1], spots[i][2]);
      k.lap = 3; k.progress += 728; k.bestLap = 13.4;
    });
    race.karts[0].item = "chili";
    race.karts[0].boost = 1.4;
    race.karts[1].shield = 5;
    race.banner = "LAP 3"; race.bannerT = 2;
  } else if (shot === "items") {
    race.state = "race";
    race.time = 58.6;
    const spots = [[206, -24, 350], [200, 40, 340], [196, -58, 330], [192, 8, 320],
      [188, 62, 310], [184, -34, 300], [180, 26, 290], [176, -64, 280]];
    race.karts.forEach((k, i) => {
      place(k, spots[i][0], spots[i][1], spots[i][2]);
      k.lap = 5; k.progress += 1456; k.bestLap = 13.1;
    });
    race.karts[0].item = "magnet";
    race.karts[0].magnet = 4;
    race.karts[2].driftCharge = 1;
    race.mines.push({ x: race.karts[3].x - 70, y: race.karts[3].y + 30, owner: race.karts[3], armed: 0, life: 20 });
    race.banner = "FINAL LAP!"; race.bannerT = 2;
  } else if (shot === "finish") {
    race.state = "results";
    race.time = 69.4;
    const spots = [[100, 0, 380], [94, -50, 360], [88, 52, 350], [82, -18, 335],
      [78, 30, 325], [74, -58, 315], [70, 10, 305], [66, 58, 295]];
    race.karts.forEach((k, i) => {
      place(k, spots[i][0], spots[i][1], spots[i][2]);
      k.lap = TOTAL_LAPS;
      k.progress = 364 * TOTAL_LAPS - i * 6;
      k.bestLap = 12.8 + i * 0.25;
    });
    race.karts[0].finished = true; race.karts[0].finishTime = 69.4;
    race.karts[1].finished = true; race.karts[1].finishTime = 70.9;
    race.karts[0].boost = 1.2;
  }
  drawWorld(ctx, race);
  if (race.state === "title") drawTitle(ctx, race);
  else {
    drawHud(ctx, race);
    if (race.state === "countdown") drawCountdown(ctx, race);
    if (race.state === "results") drawResults(ctx, race);
  }
} else {
  requestAnimationFrame(frame);
}
