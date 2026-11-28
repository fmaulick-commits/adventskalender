import { h, statusLine, directionPad } from "../ui.js?v=428b541127";

const N = 4;
// Im Uhrzeigersinn drehen: die linke Spalte wird zur oberen Zeile.
const rot = (m) => m[0].map((_, c) => m.map((r) => r[c]).reverse());
function slideRow(row, tally) {
  const a = row.filter(Boolean);
  const out = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] === a[i + 1]) { out.push(a[i] * 2); tally.gained += a[i] * 2; i++; } else out.push(a[i]);
  }
  while (out.length < N) out.push(0);
  return out;
}
/** Schiebt das Gitter in Richtung dir. Nach einer Drehung im Uhrzeigersinn liegt
 *  die ursprüngliche UNTERSEITE links, nach drei Drehungen die OBERSEITE. */
export function slide(g, dir) {
  const turns = { left: 0, down: 1, right: 2, up: 3 }[dir];
  const tally = { gained: 0 };
  let m = g;
  for (let i = 0; i < turns; i++) m = rot(m);
  m = m.map((r) => slideRow(r, tally));
  for (let i = 0; i < (4 - turns) % 4; i++) m = rot(m);
  return { grid: m, gained: tally.gained };
}

export default function mount(root, ctx) {
  const target = ctx.params.target || 64;
  let g, score, over, won = false;
  const status = statusLine();
  let moves = 0;
  const hint = h("p", { class: "hint game-hint" }, "Du bewegst keine einzelne Kachel, immer das ganze Brett. Probier: nach links wischen.");
  const board = h("div", { class: "board t2048", style: { gridTemplateColumns: `repeat(${N}, 1fr)`, maxWidth: "320px" } });
  const addTile = () => {
    const empty = [];
    g.forEach((r, y) => r.forEach((v, x) => { if (!v) empty.push([x, y]); }));
    if (!empty.length) return;
    const [x, y] = empty[Math.floor(Math.random() * empty.length)];
    g[y][x] = Math.random() < 0.9 ? 2 : 4;
  };
  const render = () => {
    board.replaceChildren(...g.flat().map((v) => h("div", { class: "cell", dataset: { v } }, v || "")));
    status.set(over ? `Keine Züge mehr. Punkte: ${score}. Tipp eine Richtung für neu.` : moves === 0 ? `Ziel: eine Kachel mit ${target}. Probier es: nach links wischen.` : `Punkte: ${score} · Ziel: ${target}`);
    hint.hidden = moves >= 3;
  };
  const canMove = () => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!g[y][x]) return true;
      if (x < N - 1 && g[y][x] === g[y][x + 1]) return true;
      if (y < N - 1 && g[y][x] === g[y + 1][x]) return true;
    }
    return false;
  };
  const move = (dir) => {
    if (over) return start();
    const { grid, gained } = slide(g, dir);
    if (JSON.stringify(grid) === JSON.stringify(g)) { status.set("In diese Richtung rutscht gerade nichts. Probier eine andere."); return; }
    g = grid;
    moves++;
    score += gained;
    addTile();
    if (!won && g.flat().some((v) => v >= target)) { won = true; render(); return ctx.win(`Die ${target} ist da!`); }
    over = !canMove();
    render();
  };
  const start = () => { g = Array.from({ length: N }, () => Array(N).fill(0)); score = 0; over = false; moves = 0; addTile(); addTile(); render(); };
  start();
  root.append(hint, board, status, directionPad(move, { ctx, swipeTarget: board }));
}
