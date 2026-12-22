// Neon Orchard Kart GP — shared tuning constants.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOTAL_LAPS = 5;
export const TRACK_HALF_WIDTH = 104;
export const KART_RADIUS = 24;

export const RACERS = [
  { name: "YOU", color: "#ffcf3f", dark: "#b97d12", helmet: "#e63946", skill: 1.0 },
  { name: "MIRA", color: "#ef476f", dark: "#9d2447", helmet: "#ffd166", skill: 0.985 },
  { name: "JUNIPER", color: "#06d6a0", dark: "#04805f", helmet: "#118ab2", skill: 0.975 },
  { name: "COBALT", color: "#4361ee", dark: "#263a96", helmet: "#f1fa8c", skill: 0.965 },
  { name: "PLUM", color: "#9b5de5", dark: "#5f3496", helmet: "#00f5d4", skill: 0.955 },
  { name: "EMBER", color: "#f15bb5", dark: "#9c2f74", helmet: "#fee440", skill: 0.945 },
  { name: "FERN", color: "#70e000", dark: "#3f7d00", helmet: "#ffffff", skill: 0.935 },
  { name: "SLATE", color: "#8ecae6", dark: "#4a7d99", helmet: "#023047", skill: 0.925 },
];

export const ITEMS = {
  chili: { label: "CHILI BOOST", icon: "🌶", color: "#ff5a3c" },
  bubble: { label: "BUBBLE SHIELD", icon: "◯", color: "#4cc9f0" },
  spark: { label: "SPARK MINE", icon: "✦", color: "#ffd60a" },
  magnet: { label: "MAGNET STAR", icon: "★", color: "#f72585" },
};

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function formatTime(seconds) {
  if (!isFinite(seconds)) return "--:--.-";
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ":" + s.toFixed(1).padStart(4, "0");
}
