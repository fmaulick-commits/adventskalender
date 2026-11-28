import { h, statusLine, shuffle } from "../ui.js?v=428b541127";

function makePuzzle() {
  // Basislösung, dann Ziffern permutieren und Zeilen/Spalten innerhalb der Bänder tauschen.
  let s = [[1, 2, 3, 4], [3, 4, 1, 2], [2, 1, 4, 3], [4, 3, 2, 1]];
  const perm = shuffle([1, 2, 3, 4]);
  s = s.map((r) => r.map((v) => perm[v - 1]));
  const rows = shuffle([0, 1]).concat(shuffle([2, 3]));
  s = rows.map((r) => s[r]);
  const cols = shuffle([0, 1]).concat(shuffle([2, 3]));
  s = s.map((r) => cols.map((c) => r[c]));
  if (Math.random() < 0.5) s = s[0].map((_, c) => s.map((r) => r[c]));
  const given = s.map((r) => r.slice());
  // 8 Felder leeren, aus jeder Zeile zwei.
  for (let r = 0; r < 4; r++) for (const c of shuffle([0, 1, 2, 3]).slice(0, 2)) given[r][c] = 0;
  return { solution: s, given };
}

export default function mount(root, ctx) {
  const { given } = makePuzzle();
  const grid = given.map((r) => r.slice());
  const status = statusLine("Tippen wechselt 1 → 2 → 3 → 4 → leer.");
  const board = h("div", { class: "board", style: { gridTemplateColumns: "repeat(4, 1fr)", maxWidth: "300px", gap: "4px" } });
  const cells = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const fixed = given[r][c] !== 0;
    const cell = h("button", { class: `cell${fixed ? " dark" : ""}`, type: "button", disabled: fixed,
      style: { marginRight: c === 1 ? "6px" : "", marginBottom: r === 1 ? "6px" : "" } }, grid[r][c] || "");
    if (!fixed) cell.addEventListener("click", () => {
      grid[r][c] = (grid[r][c] + 1) % 5;
      cell.textContent = grid[r][c] || "";
      cells.forEach((x) => x.classList.remove("bad"));
    });
    cells.push(cell);
    board.append(cell);
  }
  const valid = () => {
    const groups = [];
    for (let i = 0; i < 4; i++) {
      groups.push(grid[i]);
      groups.push(grid.map((r) => r[i]));
    }
    for (const br of [0, 2]) for (const bc of [0, 2]) groups.push([grid[br][bc], grid[br][bc + 1], grid[br + 1][bc], grid[br + 1][bc + 1]]);
    return groups.every((g) => new Set(g).size === 4 && !g.includes(0));
  };
  const check = () => {
    if (grid.flat().includes(0)) return status.set("Es sind noch Felder leer.");
    if (valid()) return ctx.win("Sudoku gelöst!");
    status.set("Da stimmt noch etwas nicht. Prüf Zeilen, Spalten und Blöcke.");
    cells.forEach((x, i) => { if (!given[Math.floor(i / 4)][i % 4]) x.classList.add("bad"); });
  };
  root.append(board, h("div", { class: "row" }, h("button", { class: "btn btn-primary", type: "button", onClick: check }, "Prüfen")), status);
}
