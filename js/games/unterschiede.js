import { h, svg, statusLine, shuffle } from "../ui.js?v=428b541127";

// Eine Szene, gezeichnet mit Schaltern. Rechts werden fünf davon umgelegt.
function scene(opts, onHit) {
  const s = svg("svg", { viewBox: "0 0 200 200", role: "img" });
  s.append(
    svg("rect", { width: 200, height: 200, fill: "#3b1f4a" }),
    svg("circle", { cx: 160, cy: 36, r: 16, fill: opts.moon ? "#f6dfb3" : "#3b1f4a" }),
    svg("ellipse", { cx: 100, cy: 195, rx: 130, ry: 30, fill: "#fbe9f3" }),
    svg("polygon", { points: "100,45 65,110 135,110", fill: "#1f7a46" }),
    svg("polygon", { points: "100,80 55,160 145,160", fill: "#2aa35a" }),
    svg("rect", { x: 92, y: 158, width: 16, height: 18, fill: "#6b3f1d" }),
    svg("polygon", { points: "100,28 104,40 117,40 107,47 111,60 100,52 89,60 93,47 83,40 96,40", fill: opts.starGold ? "#f3c74f" : "#e63946" }),
    svg("circle", { cx: 85, cy: 100, r: 5, fill: "#e63946" }),
    svg("circle", { cx: 115, cy: 135, r: 5, fill: "#4ea8de" }),
    opts.ballLow && svg("circle", { cx: 80, cy: 148, r: 5, fill: "#f3c74f" }),
    svg("circle", { cx: 35, cy: 165, r: 13, fill: "#fff" }),
    svg("circle", { cx: 35, cy: 145, r: 10, fill: "#fff" }),
    svg("polygon", { points: "35,146 45,148 35,150", fill: "#f4a261" }),
    opts.hat && svg("rect", { x: 27, y: 131, width: 16, height: 7, fill: "#222" }),
    opts.hat && svg("rect", { x: 30, y: 122, width: 10, height: 10, fill: "#222" }),
    svg("rect", { x: 150, y: 160, width: 28, height: 24, fill: opts.giftRed ? "#e06aa3" : "#5bb8c9" }),
    svg("rect", { x: 161, y: 160, width: 6, height: 24, fill: "#f3c74f" }),
    svg("g", { fill: "#fff" }, svg("circle", { cx: 20, cy: 30, r: 2 }), svg("circle", { cx: 60, cy: 20, r: 2 }), svg("circle", { cx: 130, cy: 15, r: 2 }), opts.extraStar && svg("circle", { cx: 40, cy: 70, r: 2.5 })),
  );
  if (onHit) {
    const hits = { moon: [160, 36], starGold: [100, 44], ballLow: [80, 148], hat: [35, 130], giftRed: [164, 172], extraStar: [40, 70] };
    for (const [key, [cx, cy]] of Object.entries(hits)) {
      const c = svg("circle", { class: "hit", cx, cy, r: 24, dataset: { key } });
      c.addEventListener("click", () => onHit(key, c));
      s.append(c);
    }
  }
  return s;
}

export default function mount(root, ctx) {
  const base = { moon: true, starGold: true, ballLow: true, hat: true, giftRed: true, extraStar: false };
  const keys = shuffle(Object.keys(base)).slice(0, 5);
  const changed = { ...base };
  for (const k of keys) changed[k] = !changed[k];
  const found = new Set();
  const status = statusLine(`Gefunden: 0 / ${keys.length}`);
  const onHit = (key, el) => {
    if (!keys.includes(key)) return ctx.toast("Hier ist alles gleich.", 1000);
    if (found.has(key)) return;
    found.add(key);
    el.classList.add("found");
    status.set(`Gefunden: ${found.size} / ${keys.length}`);
    if (found.size === keys.length) ctx.win("Alle Unterschiede entdeckt!");
  };
  root.append(h("div", { class: "diff" }, scene(base), scene(changed, onHit)), status);
}
