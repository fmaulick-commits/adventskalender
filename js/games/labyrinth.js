import { h, statusLine, directionPad, DIRS, shuffle } from "../ui.js";

function generate(cells) {
  // Rekursiver Backtracker auf einem Zellraster; Ausgabe als (2n+1)² Wand/Weg-Gitter.
  const size = cells * 2 + 1;
  const g = Array.from({ length: size }, () => Array(size).fill(1));
  const visited = Array.from({ length: cells }, () => Array(cells).fill(false));
  const stack = [[0, 0]];
  visited[0][0] = true;
  g[1][1] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const next = shuffle(Object.values(DIRS))
      .map(([dx, dy]) => [cx + dx, cy + dy, dx, dy])
      .find(([nx, ny]) => nx >= 0 && ny >= 0 && nx < cells && ny < cells && !visited[ny][nx]);
    if (!next) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = next;
    visited[ny][nx] = true;
    g[cy * 2 + 1 + dy][cx * 2 + 1 + dx] = 0;
    g[ny * 2 + 1][nx * 2 + 1] = 0;
    stack.push([nx, ny]);
  }
  return g;
}

export default function mount(root, ctx) {
  const cells = 6;
  const g = generate(cells);
  const size = g.length;
  const player = { x: 1, y: 1 };
  const goal = { x: size - 2, y: size - 2 };
  let steps = 0;
  const status = statusLine("Schritte: 0");
  const maze = h("div", { class: "maze", style: { gridTemplateColumns: `repeat(${size}, 1fr)` } });
  const tiles = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const t = h("div", { class: `m ${g[y][x] ? "wall" : "path"}` });
    tiles.push(t);
    maze.append(t);
  }
  const render = () => {
    tiles.forEach((t, i) => { t.textContent = ""; });
    tiles[goal.y * size + goal.x].textContent = "🎁";
    tiles[player.y * size + player.x].textContent = "🧝";
  };
  const move = (dir) => {
    const [dx, dy] = DIRS[dir];
    const nx = player.x + dx, ny = player.y + dy;
    if (g[ny]?.[nx] !== 0) return;
    player.x = nx; player.y = ny;
    steps++;
    status.set(`Schritte: ${steps}`);
    render();
    if (nx === goal.x && ny === goal.y) ctx.win("Geschenk erreicht!");
  };
  render();
  root.append(maze, status, directionPad(move, { ctx, swipeTarget: maze }));
}
