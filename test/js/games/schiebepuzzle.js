import { h, statusLine, DIRS } from "../ui.js?v=eb71335f4c";

export default function mount(root, ctx) {
  const N = 3;
  let tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  // Mischen durch echte Züge, damit es lösbar bleibt.
  let blank = 8;
  let last = -1;
  for (let i = 0; i < 300; i++) {
    const bx = blank % N, by = Math.floor(blank / N);
    const opts = Object.values(DIRS)
      .map(([dx, dy]) => [bx + dx, by + dy])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N)
      .map(([x, y]) => y * N + x)
      .filter((p) => p !== last);
    const p = opts[Math.floor(Math.random() * opts.length)];
    [tiles[blank], tiles[p]] = [tiles[p], tiles[blank]];
    last = blank;
    blank = p;
  }
  let moves = 0;
  const status = statusLine("Züge: 0");
  const board = h("div", { class: "board", style: { gridTemplateColumns: `repeat(${N}, 1fr)`, maxWidth: "300px" } });
  const render = () => {
    board.replaceChildren(
      ...tiles.map((t, i) =>
        h("button", { class: `cell${t === 0 ? " empty" : " dark"}`, type: "button", disabled: t === 0, onClick: () => move(i) }, t || ""),
      ),
    );
  };
  const move = (i) => {
    const b = tiles.indexOf(0);
    const adjacent = (Math.abs(i - b) === 1 && Math.floor(i / N) === Math.floor(b / N)) || Math.abs(i - b) === N;
    if (!adjacent) return;
    [tiles[i], tiles[b]] = [tiles[b], tiles[i]];
    moves++;
    status.set(`Züge: ${moves}`);
    render();
    if (tiles.slice(0, 8).every((t, k) => t === k + 1)) ctx.win(`Gelöst in ${moves} Zügen!`);
  };
  render();
  root.append(board, status);
}
