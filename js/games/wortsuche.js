import { h, statusLine, shuffle, pick } from "../ui.js?v=428b541127";

const LETTERS = "ABCDEFGHIJKLMNOPRSTUVWZ";
const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [-1, 1]];

function build(words, size) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const grid = Array.from({ length: size }, () => Array(size).fill(""));
    const placed = [];
    let ok = true;
    for (const w of shuffle(words)) {
      let done = false;
      for (let t = 0; t < 100 && !done; t++) {
        const [dx, dy] = pick(DIRECTIONS);
        const x0 = Math.floor(Math.random() * size), y0 = Math.floor(Math.random() * size);
        const x1 = x0 + dx * (w.length - 1), y1 = y0 + dy * (w.length - 1);
        if (x1 < 0 || y1 < 0 || x1 >= size || y1 >= size) continue;
        let fits = true;
        for (let i = 0; i < w.length; i++) {
          const c = grid[y0 + dy * i][x0 + dx * i];
          if (c && c !== w[i]) { fits = false; break; }
        }
        if (!fits) continue;
        for (let i = 0; i < w.length; i++) grid[y0 + dy * i][x0 + dx * i] = w[i];
        placed.push({ w, cells: Array.from({ length: w.length }, (_, i) => (y0 + dy * i) * size + (x0 + dx * i)) });
        done = true;
      }
      if (!done) { ok = false; break; }
    }
    if (!ok) continue;
    for (const row of grid) for (let x = 0; x < size; x++) if (!row[x]) row[x] = pick(LETTERS.split(""));
    return { grid, placed };
  }
  throw new Error("Wortsuche: kein Gitter gefunden");
}

export default function mount(root, ctx) {
  const words = ctx.params.words || ["STERN", "KERZE", "ENGEL"];
  const size = ctx.params.size || 7;
  const { grid, placed } = build(words, size);
  const found = new Set();
  let first = null;
  const status = statusLine(`Gefunden: 0 / ${words.length}`);
  const list = h("ul", { class: "word-list" }, ...words.map((w) => h("li", { dataset: { w } }, w)));
  const cells = [];
  const board = h("div", { class: "board ws", style: { gridTemplateColumns: `repeat(${size}, 1fr)` } });
  grid.flat().forEach((ch, i) => {
    const cell = h("button", { class: "cell", type: "button" }, ch);
    cell.addEventListener("click", () => {
      if (first === null) {
        first = i;
        cell.classList.add("selected");
        return;
      }
      const a = first, b = i;
      first = null;
      cells.forEach((c) => c.classList.remove("selected"));
      const hit = placed.find((p) => !found.has(p.w) && ((p.cells[0] === a && p.cells[p.cells.length - 1] === b) || (p.cells[0] === b && p.cells[p.cells.length - 1] === a)));
      if (!hit) {
        ctx.toast("Das ist kein gesuchtes Wort.", 1200);
        return;
      }
      found.add(hit.w);
      hit.cells.forEach((k) => cells[k].classList.add("found"));
      list.querySelector(`[data-w="${hit.w}"]`).classList.add("done");
      status.set(`Gefunden: ${found.size} / ${words.length}`);
      if (found.size === words.length) ctx.win("Alle Wörter gefunden!");
    });
    cells.push(cell);
    board.append(cell);
  });
  root.append(board, list, status);
}
