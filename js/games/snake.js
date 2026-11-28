import { h, statusLine, directionPad, DIRS } from "../ui.js?v=428b541127";

export default function mount(root, ctx) {
  const target = ctx.params.target || 8;
  const N = 15, PX = 24;
  const canvas = h("canvas", { class: "game-canvas", width: N * PX, height: N * PX });
  const g = canvas.getContext("2d");
  const status = statusLine();
  let snake, dir, nextDir, food, eaten, timer = 0, running = false;
  ctx.cleanup(() => clearInterval(timer));

  const placeFood = () => {
    do food = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)];
    while (snake.some(([x, y]) => x === food[0] && y === food[1]));
  };
  const draw = () => {
    g.fillStyle = "#3b1f4a";
    g.fillRect(0, 0, N * PX, N * PX);
    g.font = `${PX - 4}px serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("🕯️", food[0] * PX + PX / 2, food[1] * PX + PX / 2 + 1);
    snake.forEach(([x, y], i) => {
      g.fillStyle = i === 0 ? "#f6dfb3" : i % 2 ? "#9b6fc7" : "#e06aa3";
      if (typeof g.roundRect === "function") {
        g.beginPath();
        g.roundRect(x * PX + 2, y * PX + 2, PX - 4, PX - 4, 6);
        g.fill();
      } else {
        g.fillRect(x * PX + 2, y * PX + 2, PX - 4, PX - 4); // Safari vor 16
      }
    });
  };
  const step = () => {
    dir = nextDir;
    const [dx, dy] = DIRS[dir];
    // Der Rand ist offen: links raus heißt rechts wieder rein.
    const head = [(snake[0][0] + dx + N) % N, (snake[0][1] + dy + N) % N];
    if (snake.some(([x, y]) => x === head[0] && y === head[1])) {
      running = false;
      clearInterval(timer);
      status.set(`Autsch, in den eigenen Schwanz! ${eaten} von ${target} Kerzen. Tipp eine Richtung für ein neues Spiel.`);
      return;
    }
    snake.unshift(head);
    if (head[0] === food[0] && head[1] === food[1]) {
      eaten++;
      status.set(`Kerzen: ${eaten} / ${target}`);
      if (eaten >= target) { clearInterval(timer); running = false; draw(); return ctx.win("Lichterkette komplett!"); }
      placeFood();
    } else snake.pop();
    draw();
  };
  const start = (firstDir) => {
    snake = [[7, 7], [6, 7], [5, 7]];
    dir = nextDir = firstDir && firstDir !== "left" ? firstDir : "right";
    eaten = 0;
    placeFood();
    status.set(`Kerzen: 0 / ${target}`);
    running = true;
    clearInterval(timer);
    timer = setInterval(step, 170);
    draw();
  };
  const onDir = (d) => {
    if (!running) return start(d);
    const opposite = { up: "down", down: "up", left: "right", right: "left" };
    if (opposite[d] === dir) return;
    nextDir = d;
  };
  snake = [[7, 7], [6, 7], [5, 7]]; food = [11, 7]; eaten = 0;
  draw();
  status.set("Wisch über das Feld oder tipp einen Pfeil, um zu starten.");
  root.append(h("div", { class: "canvas-wrap" }, canvas), status, directionPad(onDir, { ctx, swipeTarget: canvas }));
}
