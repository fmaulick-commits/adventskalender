import { h, statusLine } from "../ui.js?v=428b541127";

// Vier gewinnt gegen den Computer. Du bist Gold und fängst an.
const COLS = 7, ROWS = 6, ME = 1, CPU = 2;

export function winnerOf(g) {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const who = g[r][c];
    if (!who) continue;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      let n = 1;
      while (n < 4 && g[r + dr * n]?.[c + dc * n] === who) n++;
      if (n === 4) return who;
    }
  }
  return 0;
}
const landing = (g, c) => { for (let r = ROWS - 1; r >= 0; r--) if (!g[r][c]) return r; return -1; };
function wouldWin(g, c, who) {
  const r = landing(g, c);
  if (r < 0) return false;
  g[r][c] = who;
  const won = winnerOf(g) === who;
  g[r][c] = 0;
  return won;
}

export default function mount(root, ctx) {
  let g, busy, over;
  const status = statusLine();
  const board = h("div", { class: "board c4", style: { gridTemplateColumns: `repeat(${COLS}, 1fr)`, maxWidth: "380px" } });
  const free = () => Array.from({ length: COLS }, (_, c) => c).filter((c) => landing(g, c) >= 0);
  function cpuChoice() {
    const open = free();
    const win = open.find((c) => wouldWin(g, c, CPU));
    if (win !== undefined) return win;
    // Der Computer übersieht eine Drohung gelegentlich, sonst wäre er für ein Türchen zu zäh.
    const block = open.find((c) => wouldWin(g, c, ME));
    if (block !== undefined && Math.random() < 0.8) return block;
    // Nichts setzen, worauf du direkt gewinnen könntest, wenn es sich vermeiden lässt.
    const safe = open.filter((c) => { const r = landing(g, c); g[r][c] = CPU; const bad = r > 0 && wouldWin(g, c, ME); g[r][c] = 0; return !bad; });
    const pool = safe.length ? safe : open;
    const weights = pool.map((c) => 4 - Math.abs(3 - c));
    let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll <= 0) return pool[i]; }
    return pool[0];
  }
  function render() {
    board.replaceChildren(...g.flatMap((line, r) => line.map((who, c) =>
      h("button", { class: `cell c4-cell${who === ME ? " me" : who === CPU ? " cpu" : ""}`, type: "button", dataset: { c, r }, "aria-label": `Spalte ${c + 1}`, disabled: over || landing(g, c) < 0, onClick: () => play(c) }))));
  }
  function finish(text) {
    over = true;
    render();
    status.set(`${text} Neue Runde in Kürze.`);
    setTimeout(start, 1800);
  }
  function play(c) {
    if (busy || over) return;
    const r = landing(g, c);
    if (r < 0) return;
    g[r][c] = ME;
    if (winnerOf(g) === ME) { over = true; render(); return ctx.win("Vier in einer Reihe!"); }
    if (!free().length) return finish("Unentschieden.");
    busy = true;
    render();
    status.set("Der Computer überlegt …");
    setTimeout(() => {
      const cc = cpuChoice();
      g[landing(g, cc)][cc] = CPU;
      busy = false;
      if (winnerOf(g) === CPU) return finish("Der Computer hat vier in einer Reihe.");
      if (!free().length) return finish("Unentschieden.");
      render();
      status.set("Du bist dran: tipp eine Spalte an.");
    }, 380);
  }
  function start() {
    g = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    busy = false; over = false;
    render();
    status.set("Du bist Gold und fängst an: tipp eine Spalte an.");
  }
  start();
  root.append(board, status);
}
