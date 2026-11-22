import { h, statusLine, sleep } from "../ui.js";

const PADS = [
  { color: "#e06aa3", icon: "🔔" },
  { color: "#7a4fa3", icon: "🎄" },
  { color: "#e9c38a", icon: "⭐" },
  { color: "#5bb8c9", icon: "❄️" },
];

export default function mount(root, ctx) {
  const rounds = ctx.params.rounds || 7;
  let seq = [];
  let pos = 0;
  let accepting = false;
  let alive = true;
  ctx.cleanup(() => { alive = false; });
  const status = statusLine("Schau gut hin …");
  const pads = PADS.map((p, i) =>
    h("button", { class: "pad", type: "button", style: { background: p.color, color: p.color }, "aria-label": `Licht ${i + 1}`, onClick: () => press(i) }, p.icon),
  );
  const light = async (i, ms = 420) => {
    pads[i].classList.add("lit");
    await sleep(ms);
    pads[i].classList.remove("lit");
    await sleep(140);
  };
  const play = async () => {
    accepting = false;
    seq.push(Math.floor(Math.random() * 4));
    status.set(`Runde ${seq.length} von ${rounds}: schau gut hin …`);
    await sleep(600);
    for (const i of seq) {
      if (!alive) return;
      await light(i, Math.max(220, 480 - seq.length * 30));
    }
    status.set(`Runde ${seq.length} von ${rounds}: jetzt du.`);
    pos = 0;
    accepting = true;
  };
  const press = async (i) => {
    if (!accepting) return;
    accepting = false;
    await light(i, 180);
    if (i !== seq[pos]) {
      status.set("Falsch. Es geht von vorn los.");
      seq = [];
      await sleep(900);
      return play();
    }
    pos++;
    if (pos < seq.length) { accepting = true; return; }
    if (seq.length >= rounds) return ctx.win("Alle Lichter nachgetippt!");
    await sleep(500);
    play();
  };
  root.append(h("div", { class: "simon" }, ...pads), status, h("div", { class: "row" }, h("button", { class: "btn", type: "button", onClick: () => { if (!accepting) return; seq = []; play(); } }, "Neu starten")));
  play();
}
