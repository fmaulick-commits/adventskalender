import { h, statusLine } from "../ui.js?v=428b541127";

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const winner = (b) => {
  for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  return null;
};

export default function mount(root, ctx) {
  const ME = "⭐", CPU = "🎄";
  let b, over, wins = 0;
  const status = statusLine("Du fängst an.");
  const board = h("div", { class: "board", style: { gridTemplateColumns: "repeat(3, 1fr)", maxWidth: "280px" } });
  const free = () => b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  const findLine = (who) => {
    for (const line of LINES) {
      const vals = line.map((i) => b[i]);
      if (vals.filter((v) => v === who).length === 2 && vals.includes("")) return line[vals.indexOf("")];
    }
    return -1;
  };
  const cpuMove = () => {
    let m = findLine(CPU);
    if (m < 0 && Math.random() < 0.65) m = findLine(ME);
    if (m < 0 && !b[4] && Math.random() < 0.5) m = 4;
    if (m < 0) { const f = free(); m = f[Math.floor(Math.random() * f.length)]; }
    b[m] = CPU;
  };
  const render = () => {
    board.replaceChildren(...b.map((v, i) => h("button", { class: "cell", type: "button", disabled: over || Boolean(v), onClick: () => play(i) }, v)));
  };
  const end = (msg) => { over = true; status.set(msg + " Neues Spiel in Kürze."); setTimeout(start, 1600); };
  const play = (i) => {
    if (over || b[i]) return;
    b[i] = ME;
    if (winner(b) === ME) { render(); over = true; return ctx.win("Du hast gewonnen!"); }
    if (!free().length) { render(); return end("Unentschieden."); }
    cpuMove();
    render();
    if (winner(b) === CPU) return end("Der Computer hat gewonnen.");
    if (!free().length) return end("Unentschieden.");
  };
  const start = () => { b = Array(9).fill(""); over = false; status.set("Du bist ⭐ und fängst an."); render(); };
  start();
  root.append(board, status);
}
