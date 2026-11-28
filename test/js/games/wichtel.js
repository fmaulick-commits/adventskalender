import { h, statusLine } from "../ui.js?v=eb71335f4c";

export default function mount(root, ctx) {
  const target = ctx.params.target || 15;
  const seconds = ctx.params.seconds || 30;
  let hits = 0, left = seconds, running = false, timer = 0, popper = 0;
  ctx.cleanup(() => { clearInterval(timer); clearTimeout(popper); });
  const status = statusLine();
  const holes = Array.from({ length: 9 }, (_, i) => {
    const w = h("span", { class: "w" }, "🧝");
    const hole = h("button", { class: "hole", type: "button", "aria-label": `Loch ${i + 1}` }, w);
    hole.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (!running || !hole.classList.contains("up")) return;
      hole.classList.remove("up");
      hits++;
      update();
      if (hits >= target) finish(true);
    });
    return hole;
  });
  const update = () => status.set(`Treffer: ${hits} / ${target} · Zeit: ${left} s`);
  const pop = () => {
    holes.forEach((hh) => hh.classList.remove("up"));
    const n = Math.random() < 0.3 ? 2 : 1;
    for (let i = 0; i < n; i++) holes[Math.floor(Math.random() * 9)].classList.add("up");
    popper = setTimeout(pop, 650 + Math.random() * 400);
  };
  const finish = (won) => {
    running = false;
    clearInterval(timer); clearTimeout(popper);
    holes.forEach((hh) => hh.classList.remove("up"));
    if (won) return ctx.win(`${hits} Wichtel getroffen!`);
    status.set(`Zeit um: ${hits} von ${target}.`);
    startBtn.hidden = false;
  };
  const start = () => {
    hits = 0; left = seconds; running = true; startBtn.hidden = true;
    update();
    timer = setInterval(() => { left--; update(); if (left <= 0) finish(false); }, 1000);
    pop();
  };
  const startBtn = h("button", { class: "btn btn-primary", type: "button", onClick: start }, "Los geht's");
  status.set(`Triff ${target} Wichtel in ${seconds} Sekunden.`);
  root.append(h("div", { class: "holes" }, ...holes), h("div", { class: "row" }, startBtn), status);
}
