// Keyboard + mouse/touch buttons. One state object the kart physics reads.
export const keys = { up: false, down: false, left: false, right: false, drift: false, item: false };
export let itemPressed = false;
export let anyStartPressed = false;

const MAP = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ShiftLeft: "drift", ShiftRight: "drift",
  Space: "item", KeyE: "item", KeyF: "item",
};

export function installInput(onPause, onMute, onRestart) {
  addEventListener("keydown", (e) => {
    const k = MAP[e.code];
    if (k) {
      if (k === "item" && !keys.item) itemPressed = true;
      keys[k] = true;
      anyStartPressed = true;
      e.preventDefault();
    }
    if (e.code === "KeyP" || e.code === "Escape") onPause();
    if (e.code === "KeyM") onMute();
    if (e.code === "KeyR") onRestart();
    if (e.code === "Enter") anyStartPressed = true;
  });
  addEventListener("keyup", (e) => {
    const k = MAP[e.code];
    if (k) keys[k] = false;
  });
  // On-screen pedals for mouse players: hold to steer / drive.
  document.querySelectorAll("[data-hold]").forEach((el) => {
    const k = el.getAttribute("data-hold");
    const on = (e) => { e.preventDefault(); if (k === "item") itemPressed = true; keys[k] = true; anyStartPressed = true; el.classList.add("held"); };
    const off = () => { keys[k] = false; el.classList.remove("held"); };
    el.addEventListener("pointerdown", on);
    el.addEventListener("pointerup", off);
    el.addEventListener("pointerleave", off);
  });
}

export function consumeItemPress() {
  const v = itemPressed;
  itemPressed = false;
  return v;
}
export function consumeStartPress() {
  const v = anyStartPressed;
  anyStartPressed = false;
  return v;
}
