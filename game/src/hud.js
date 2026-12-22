// Heads-up display and full-screen states: title/grid, countdown, pause,
// results. Everything a screenshot needs to read at a glance lives here:
// lap counter, race position, item slot, minimap and standings.
import { VIEW_W, VIEW_H, TOTAL_LAPS, ITEMS, formatTime, clamp } from "./config.js";
import { SAMPLES, WORLD } from "./track.js";
import { rankKarts } from "./karts.js";

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = "rgba(18,18,38,0.72)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 2; ctx.stroke();
}

function drawMinimap(ctx, race) {
  const x = VIEW_W - 252, y = VIEW_H - 196, w = 232, h = 176;
  panel(ctx, x, y, w, h);
  const sx = (wx) => x + 14 + (wx / WORLD.w) * (w - 28);
  const sy = (wy) => y + 14 + (wy / WORLD.h) * (h - 28);
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 7; ctx.lineJoin = "round";
  ctx.beginPath();
  SAMPLES.forEach((s, i) => i ? ctx.lineTo(sx(s.x), sy(s.y)) : ctx.moveTo(sx(s.x), sy(s.y)));
  ctx.closePath(); ctx.stroke();
  for (const k of race.karts) {
    ctx.fillStyle = k.color;
    ctx.strokeStyle = k.isPlayer ? "#fff" : "rgba(0,0,0,0.5)";
    ctx.lineWidth = k.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 7 : 5.5, 0, 7);
    ctx.fill(); ctx.stroke();
  }
}

export function drawHud(ctx, race) {
  const player = race.karts[0];
  const ranked = rankKarts(race.karts);
  const position = ranked.indexOf(player) + 1;
  // Lap + position, top-left.
  panel(ctx, 18, 16, 356, 104);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd60a";
  ctx.font = "900 52px system-ui, sans-serif";
  ctx.fillText(position + ordinal(position), 36, 72);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 27px system-ui, sans-serif";
  ctx.fillText("LAP " + clamp(player.lap, 1, TOTAL_LAPS) + " / " + TOTAL_LAPS, 150, 58);
  ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText("TIME " + formatTime(race.time) + "   BEST " + formatTime(player.bestLap), 150, 90);
  // Item slot, top-right.
  panel(ctx, VIEW_W - 212, 16, 194, 104);
  ctx.textAlign = "center";
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = item.color;
    ctx.font = "900 46px system-ui, sans-serif";
    ctx.fillText(item.icon, VIEW_W - 115, 66);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.fillText(item.label, VIEW_W - 115, 94);
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText("SPACE / E to use", VIEW_W - 115, 112);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = "900 40px system-ui, sans-serif";
    ctx.fillText("?", VIEW_W - 115, 64);
    ctx.font = "bold 15px system-ui, sans-serif";
    ctx.fillText("GRAB A ? CRATE", VIEW_W - 115, 94);
  }
  // Speedometer, bottom-left.
  const kmh = Math.round(Math.hypot(player.vx, player.vy) * 0.42);
  panel(ctx, 18, VIEW_H - 130, 218, 112);
  ctx.textAlign = "left";
  ctx.fillStyle = player.boost > 0 ? "#00f5d4" : "#fff";
  ctx.font = "900 54px system-ui, sans-serif";
  ctx.fillText(String(kmh), 36, VIEW_H - 66);
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText("km/h", 152, VIEW_H - 66);
  // Drift charge bar.
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.beginPath(); ctx.roundRect(36, VIEW_H - 52, 180, 12, 6); ctx.fill();
  ctx.fillStyle = player.driftCharge > 0.55 ? "#00f5d4" : "#ffd60a";
  ctx.beginPath();
  ctx.roundRect(36, VIEW_H - 52, 180 * clamp(player.driftCharge / 1.2, 0, 1), 12, 6);
  ctx.fill();
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText("DRIFT BOOST", 36, VIEW_H - 26);
  drawMinimap(ctx, race);
  // Live standings, right edge.
  panel(ctx, VIEW_W - 212, 134, 194, 8 * 27 + 16);
  ctx.textAlign = "left";
  ranked.forEach((k, i) => {
    const y = 162 + i * 27;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(VIEW_W - 188, y - 6, 8, 0, 7); ctx.fill();
    ctx.fillStyle = k.isPlayer ? "#ffd60a" : "#fff";
    ctx.font = (k.isPlayer ? "900" : "600") + " 17px system-ui, sans-serif";
    ctx.fillText((i + 1) + ". " + k.name + (k.finished ? " 🏁" : ""), VIEW_W - 172, y);
  });
  // Centre banner (lap calls, shield pops).
  if (race.bannerT > 0 && race.banner) {
    ctx.textAlign = "center";
    ctx.font = "900 58px system-ui, sans-serif";
    ctx.lineWidth = 10; ctx.strokeStyle = "rgba(18,18,38,0.85)";
    ctx.strokeText(race.banner, VIEW_W / 2, 150);
    ctx.fillStyle = "#ffd60a";
    ctx.fillText(race.banner, VIEW_W / 2, 150);
  }
  if (player.surface === "grass" && race.state === "race") {
    ctx.textAlign = "center";
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillText("GRASS SLOWS YOU DOWN — FIND THE DIRT SHORTCUT!", VIEW_W / 2, VIEW_H - 26);
  }
}

function ordinal(n) { return ["th", "st", "nd", "rd"][n] || "th"; }

export function drawTitle(ctx, race) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, "rgba(18,18,52,0.28)");
  grad.addColorStop(1, "rgba(18,18,52,0.72)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.font = "900 92px system-ui, sans-serif";
  ctx.lineWidth = 16; ctx.strokeStyle = "rgba(18,18,38,0.9)";
  ctx.strokeText("NEON ORCHARD", VIEW_W / 2, 150);
  ctx.fillStyle = "#ffd60a";
  ctx.fillText("NEON ORCHARD", VIEW_W / 2, 150);
  ctx.font = "900 64px system-ui, sans-serif";
  ctx.strokeText("KART GRAND PRIX", VIEW_W / 2, 224);
  ctx.fillStyle = "#00f5d4";
  ctx.fillText("KART GRAND PRIX", VIEW_W / 2, 224);
  ctx.font = "bold 25px system-ui, sans-serif";
  ctx.fillStyle = "#fff";
  ctx.fillText("8 karts · 5 laps · ? crates, drift boosts & a dirt shortcut", VIEW_W / 2, 272);
  panel(ctx, VIEW_W / 2 - 330, 496, 660, 168);
  ctx.font = "600 21px system-ui, sans-serif";
  ctx.fillStyle = "#fff";
  const lines = [
    "WASD / arrows — drive      SHIFT — drift (release for boost)",
    "SPACE / E — use item      P — pause      M — mute      R — restart",
    "Cross the chequered line first. Grass is slow; the dirt cut is not.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 540 + i * 36));
  const pulse = 0.75 + Math.sin(race.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.fillStyle = "#ffd60a";
  ctx.fillText("▶  PRESS ENTER OR CLICK START", VIEW_W / 2, 462);
  ctx.globalAlpha = 1;
}

export function drawCountdown(ctx, race) {
  ctx.textAlign = "center";
  const n = Math.ceil(race.countdown);
  const label = race.countdown <= 0 ? "GO!" : String(n);
  ctx.font = "900 104px system-ui, sans-serif";
  ctx.lineWidth = 18; ctx.strokeStyle = "rgba(18,18,38,0.9)";
  ctx.strokeText(label, VIEW_W / 2, 238);
  ctx.fillStyle = race.countdown <= 0 ? "#06d6a0" : "#ffd60a";
  ctx.fillText(label, VIEW_W / 2, 238);
  // Start lights.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = race.countdown <= 0 ? "#06d6a0" : i < 4 - n ? "#e63946" : "rgba(255,255,255,0.25)";
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 70 + i * 70, 104, 26, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(18,18,38,0.9)"; ctx.lineWidth = 5; ctx.stroke();
  }
}

export function drawResults(ctx, race) {
  ctx.fillStyle = "rgba(18,18,52,0.66)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const ranked = rankKarts(race.karts);
  const place = ranked.indexOf(race.karts[0]) + 1;
  ctx.textAlign = "center";
  ctx.font = "900 76px system-ui, sans-serif";
  ctx.lineWidth = 14; ctx.strokeStyle = "rgba(18,18,38,0.9)";
  const headline = place === 1 ? "🏆 YOU WIN!" : "FINISHED " + place + ordinal(place);
  ctx.strokeText(headline, VIEW_W / 2, 128);
  ctx.fillStyle = place === 1 ? "#ffd60a" : "#fff";
  ctx.fillText(headline, VIEW_W / 2, 128);
  panel(ctx, VIEW_W / 2 - 300, 162, 600, 8 * 46 + 30);
  ranked.forEach((k, i) => {
    const y = 208 + i * 46;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 252, y - 9, 13, 0, 7); ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = k.isPlayer ? "#ffd60a" : "#fff";
    ctx.font = (k.isPlayer ? "900" : "600") + " 27px system-ui, sans-serif";
    ctx.fillText((i + 1) + ".  " + k.name, VIEW_W / 2 - 222, y);
    ctx.textAlign = "right";
    ctx.fillText(k.finished ? formatTime(k.finishTime) : "LAP " + clamp(k.lap, 1, TOTAL_LAPS), VIEW_W / 2 + 252, y);
  });
  ctx.textAlign = "center";
  ctx.font = "bold 24px system-ui, sans-serif";
  ctx.fillStyle = "#fff";
  ctx.fillText("Your best lap " + formatTime(race.karts[0].bestLap) + " · press R or ENTER to race again", VIEW_W / 2, 640);
}

export function drawPaused(ctx) {
  ctx.fillStyle = "rgba(18,18,52,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.font = "900 72px system-ui, sans-serif";
  ctx.fillStyle = "#fff";
  ctx.fillText("PAUSED", VIEW_W / 2, VIEW_H / 2);
  ctx.font = "bold 23px system-ui, sans-serif";
  ctx.fillText("P to resume · R to restart", VIEW_W / 2, VIEW_H / 2 + 52);
}
