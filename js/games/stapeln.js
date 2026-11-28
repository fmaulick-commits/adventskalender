import { h, statusLine, directionPad } from "../ui.js?v=428b541127";

// Geschenke stapeln (nach Art von Tetris): fallende Teile so legen, dass Reihen
// voll werden. Volle Reihen verschwinden. Ziel ist eine feste Zahl von Reihen.
export const COLS = 10, ROWS = 16;
const CELL = 20, TICK_MS = 650;
const SHAPES = [
  { m: [[1, 1, 1, 1]], color: "#5bb8c9" },
  { m: [[1, 1], [1, 1]], color: "#e9c38a" },
  { m: [[0, 1, 0], [1, 1, 1]], color: "#9b6fc7" },
  { m: [[0, 1, 1], [1, 1, 0]], color: "#5fbf8a" },
  { m: [[1, 1, 0], [0, 1, 1]], color: "#e06aa3" },
  { m: [[1, 0, 0], [1, 1, 1]], color: "#7a8fe0" },
  { m: [[0, 0, 1], [1, 1, 1]], color: "#f28c6a" },
];
export const rotate = (m) => m[0].map((_, c) => m.map((row) => row[c]).reverse());
export function collides(grid, m, x, y) {
  for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) {
    if (!m[r][c]) continue;
    const gx = x + c, gy = y + r;
    if (gx < 0 || gx >= COLS || gy >= ROWS || (gy >= 0 && grid[gy][gx])) return true;
  }
  return false;
}

export default function mount(root, ctx) {
  const target = ctx.params.target || 5;
  const canvas = h("canvas", { class: "game-canvas", width: COLS * CELL, height: ROWS * CELL,
    style: { aspectRatio: `${COLS} / ${ROWS}`, width: `min(100%, calc(46vh * ${COLS} / ${ROWS}))`, maxWidth: "none" } });
  const g = canvas.getContext("2d");
  const status = statusLine();
  let grid, piece, lines, acc = 0, last = 0, raf = 0, alive = true, over = false, won = false, serial = 0;

  function spawn() {
    const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    piece = { m: shape.m.map((r) => r.slice()), color: shape.color, x: Math.floor((COLS - shape.m[0].length) / 2), y: 0, id: ++serial };
    if (collides(grid, piece.m, piece.x, piece.y)) {
      over = true;
      status.set(`Der Stapel ist oben angekommen: ${lines} von ${target} Reihen. Gleich noch einmal.`);
      setTimeout(() => { if (alive && !won) start(); }, 1500);
    }
  }
  function start() {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    lines = 0; over = false; acc = 0; last = 0;
    status.set(`Reihen: 0 / ${target}`);
    spawn();
  }
  function lock() {
    piece.m.forEach((row, r) => row.forEach((v, c) => { if (v && piece.y + r >= 0) grid[piece.y + r][piece.x + c] = piece.color; }));
    const kept = grid.filter((row) => row.some((v) => !v));
    const cleared = ROWS - kept.length;
    if (cleared) {
      grid = [...Array.from({ length: cleared }, () => Array(COLS).fill(null)), ...kept];
      lines += cleared;
      status.set(`Reihen: ${Math.min(lines, target)} / ${target}`);
      if (lines >= target) { won = true; draw(); return ctx.win("Alle Reihen geschafft!"); }
    }
    spawn();
  }
  function down() {
    if (!collides(grid, piece.m, piece.x, piece.y + 1)) { piece.y++; return true; }
    lock();
    return false;
  }
  function act(dir) {
    if (over || won) return;
    if (dir === "left" && !collides(grid, piece.m, piece.x - 1, piece.y)) piece.x--;
    else if (dir === "right" && !collides(grid, piece.m, piece.x + 1, piece.y)) piece.x++;
    else if (dir === "up") {
      const turned = rotate(piece.m);
      // An der Wand darf das Teil beim Drehen ein, zwei Felder ausweichen.
      const kick = [0, -1, 1, -2, 2].find((k) => !collides(grid, turned, piece.x + k, piece.y));
      if (kick !== undefined) { piece.m = turned; piece.x += kick; }
    } else if (dir === "down") { while (down()); acc = 0; }
    draw();
  }
  function block(x, y, color) {
    g.fillStyle = color;
    g.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
    g.fillStyle = "rgba(255,255,255,0.28)";
    g.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, 4);
  }
  function draw() {
    g.fillStyle = "#3b1f4a";
    g.fillRect(0, 0, COLS * CELL, ROWS * CELL);
    g.fillStyle = "rgba(255,255,255,0.05)";
    for (let c = 1; c < COLS; c++) g.fillRect(c * CELL, 0, 1, ROWS * CELL);
    grid.forEach((row, r) => row.forEach((v, c) => { if (v) block(c, r, v); }));
    if (!over && !won && piece) {
      let ghost = piece.y; // wo das Teil landen würde
      while (!collides(grid, piece.m, piece.x, ghost + 1)) ghost++;
      g.globalAlpha = 0.22;
      piece.m.forEach((row, r) => row.forEach((v, c) => { if (v) block(piece.x + c, ghost + r, piece.color); }));
      g.globalAlpha = 1;
      piece.m.forEach((row, r) => row.forEach((v, c) => { if (v) block(piece.x + c, piece.y + r, piece.color); }));
    }
  }
  function frame(t) {
    if (!alive) return;
    acc += last ? Math.min(200, t - last) : 0;
    last = t;
    if (!over && !won && acc >= TICK_MS) { acc = 0; down(); }
    draw();
    raf = requestAnimationFrame(frame);
  }
  ctx.cleanup(() => { alive = false; cancelAnimationFrame(raf); });
  const space = (e) => { if (e.key === " ") { e.preventDefault(); act("down"); } };
  document.addEventListener("keydown", space);
  ctx.cleanup(() => document.removeEventListener("keydown", space));

  // Für den automatischen Spieltest.
  root.__stack = { COLS, ROWS, get grid() { return grid; }, get piece() { return piece; }, get over() { return over; }, act };

  start();
  root.append(
    h("div", { class: "canvas-wrap" }, canvas),
    status,
    h("p", { class: "hint", style: { textAlign: "center" } }, "◀ ▶ schieben · ▲ drehen · ▼ fallen lassen"),
    directionPad(act, { ctx, swipeTarget: canvas }),
  );
  raf = requestAnimationFrame(frame);
}
