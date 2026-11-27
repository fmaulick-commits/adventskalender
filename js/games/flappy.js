import { h, statusLine } from "../ui.js";

// Schornsteinflug (nach Art von Flappy Bird): Tippen lässt den Weihnachtsmann
// flattern, dazwischen sinkt er. Ziel ist, durch die Lücken zwischen den
// Schornsteinen zu kommen. Wer anstößt, fängt von vorn an.
const W = 300, H = 450, GRAVITY = 0.34, FLAP = -6.3, SPEED = 2.3, GAP = 168, PIPE_W = 54, SPACING = 205, R = 13, BIRD_X = 82, GROUND = 22;

export default function mount(root, ctx) {
  const target = ctx.params.target || 8;
  const canvas = h("canvas", { class: "game-canvas", width: W, height: H,
    style: { aspectRatio: `${W} / ${H}`, width: `min(100%, calc(54vh * ${W} / ${H}))`, maxWidth: "none", cursor: "pointer" } });
  const g = canvas.getContext("2d");
  const status = statusLine();
  let bird, pipes, score, running, dead, raf = 0, last = 0, alive = true, won = false;

  const gapY = () => GAP / 2 + 36 + Math.random() * (H - GROUND - GAP - 72);
  function start() {
    bird = { y: H * 0.45, vy: 0 };
    pipes = [{ x: W + 70, gapY: gapY(), passed: false }];
    score = 0; running = false; dead = false; last = 0;
    status.set(`Tippe, um loszufliegen. Ziel: ${target} Schornsteine.`);
  }
  function flap() {
    if (dead || won) return;
    running = true;
    bird.vy = FLAP;
  }
  function crash() {
    dead = true;
    status.set(`Angestoßen nach ${score} von ${target}. Gleich noch einmal.`);
    setTimeout(() => { if (alive && !won) start(); }, 1100);
  }
  function step(dt) {
    bird.vy += GRAVITY * dt;
    bird.y += bird.vy * dt;
    if (bird.y < R) { bird.y = R; bird.vy = 0; } // die Decke bremst nur
    for (const p of pipes) p.x -= SPEED * dt;
    if (pipes[pipes.length - 1].x < W - SPACING) pipes.push({ x: pipes[pipes.length - 1].x + SPACING, gapY: gapY(), passed: false });
    pipes = pipes.filter((p) => p.x > -PIPE_W - 10);
    for (const p of pipes) {
      const inX = BIRD_X + R - 3 > p.x && BIRD_X - R + 3 < p.x + PIPE_W; // drei Pixel Nachsicht
      if (inX && (bird.y - R + 3 < p.gapY - GAP / 2 || bird.y + R - 3 > p.gapY + GAP / 2)) return crash();
      if (!p.passed && p.x + PIPE_W < BIRD_X - R) {
        p.passed = true;
        score++;
        status.set(`Geschafft: ${score} / ${target}`);
        if (score >= target) { won = true; return ctx.win("Durch alle Schornsteine geflogen!"); }
      }
    }
    if (bird.y + R > H - GROUND) crash();
  }
  function chimney(x, y, height) {
    g.fillStyle = "#b5564e";
    g.fillRect(x, y, PIPE_W, height);
    g.fillStyle = "rgba(0,0,0,0.14)";
    for (let by = y + 10; by < y + height; by += 14) g.fillRect(x, by, PIPE_W, 2);
  }
  function draw() {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#2a1232");
    sky.addColorStop(1, "#5a3570");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    for (const p of pipes) {
      const top = p.gapY - GAP / 2, bottom = p.gapY + GAP / 2;
      chimney(p.x, 0, top);
      chimney(p.x, bottom, H - GROUND - bottom);
      g.fillStyle = "#fbe9f3"; // Schneehauben
      g.fillRect(p.x - 4, top - 9, PIPE_W + 8, 9);
      g.fillRect(p.x - 4, bottom, PIPE_W + 8, 9);
    }
    g.fillStyle = "#fbe9f3";
    g.fillRect(0, H - GROUND, W, GROUND);
    g.save();
    g.translate(BIRD_X, bird.y);
    g.rotate(Math.max(-0.5, Math.min(0.9, bird.vy / 12)));
    g.font = "27px serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("🎅", 0, 1);
    g.restore();
  }
  function frame(t) {
    if (!alive) return;
    const dt = last ? Math.min(2.2, (t - last) / 16.667) : 1;
    last = t;
    if (running && !dead && !won) step(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }
  canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); flap(); });
  const key = (e) => { if (e.key === " " || e.key === "ArrowUp") { e.preventDefault(); flap(); } };
  document.addEventListener("keydown", key);
  ctx.cleanup(() => { alive = false; cancelAnimationFrame(raf); document.removeEventListener("keydown", key); });
  const btn = h("button", { class: "btn hold-btn wide", type: "button" }, "Flattern");
  btn.addEventListener("pointerdown", (e) => { e.preventDefault(); flap(); });

  // Für den automatischen Spieltest.
  root.__flap = { BIRD_X, PIPE_W, R, H, get bird() { return bird; }, get pipes() { return pipes; }, get dead() { return dead; }, flap };

  start();
  root.append(h("div", { class: "canvas-wrap" }, canvas), status, h("div", { class: "dpad-wrap hold-row" }, btn));
  raf = requestAnimationFrame(frame);
}
