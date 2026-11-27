import { h, statusLine } from "../ui.js";

export default function mount(root, ctx) {
  const target = ctx.params.target || 20;
  const seconds = ctx.params.seconds || 40;
  const arena = h("div", { class: "arena" });
  const status = statusLine();
  let caught = 0, left = seconds, running = false, raf = 0, timer = 0, spawn = 0;
  const flakes = new Set();
  ctx.cleanup(() => { cancelAnimationFrame(raf); clearInterval(timer); clearInterval(spawn); });

  const addFlake = () => {
    const w = arena.clientWidth;
    const el = h("span", { class: "flake", role: "button", "aria-label": "Schneeflocke" }, "❄");
    const f = { el, x: 20 + Math.random() * (w - 40), y: -20, vy: 55 + Math.random() * 60, drift: (Math.random() - 0.5) * 30 };
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (!running) return;
      flakes.delete(f);
      el.remove();
      caught++;
      update();
      if (caught >= target) finish(true);
    });
    arena.append(el);
    flakes.add(f);
  };
  let lastT = 0;
  const frame = (t) => {
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0;
    lastT = t;
    for (const f of flakes) {
      f.y += f.vy * dt;
      f.x += f.drift * dt;
      f.el.style.transform = `translate(${f.x}px, ${f.y}px) translate(-50%,-50%)`;
      if (f.y > arena.clientHeight + 20) { flakes.delete(f); f.el.remove(); }
    }
    raf = requestAnimationFrame(frame);
  };
  const update = () => status.set(`Gefangen: ${caught} / ${target} · Zeit: ${left} s`);
  const finish = (won) => {
    running = false;
    clearInterval(timer); clearInterval(spawn); cancelAnimationFrame(raf);
    flakes.forEach((f) => f.el.remove());
    flakes.clear();
    if (won) return ctx.win(`${caught} Flocken gefangen!`);
    status.set(`Zeit um: ${caught} von ${target}. Noch einmal?`);
    arena.append(h("button", { class: "btn btn-primary", type: "button", style: { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)" }, onClick: start }, "Noch einmal"));
  };
  const start = () => {
    arena.replaceChildren();
    caught = 0; left = seconds; running = true; lastT = 0;
    update();
    timer = setInterval(() => { left--; update(); if (left <= 0) finish(false); }, 1000);
    spawn = setInterval(addFlake, 650);
    raf = requestAnimationFrame(frame);
  };
  root.append(arena, status);
  arena.append(h("button", { class: "btn btn-primary", type: "button", style: { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)" }, onClick: start }, "Los geht's"));
  status.set(`Fang ${target} Flocken in ${seconds} Sekunden.`);
}
