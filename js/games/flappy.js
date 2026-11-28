import { h, statusLine } from "../ui.js?v=428b541127";

// Schornsteinflug (nach Art von Flappy Bird): Der Weihnachtsmann fliegt mit Schlitten und
// zwei Rentieren. Tippen gibt Auftrieb, dazwischen sinkt das Gespann. Ziel ist, durch die
// Lücken zwischen den Schornsteinen zu kommen. Wer anstößt, fängt von vorn an.
// Das Gespann ist breiter als hoch: HX ist seine halbe Breite, R seine halbe Höhe für den Zusammenstoß.
const W = 300, H = 450, GRAVITY = 0.34, FLAP = -6.3, SPEED = 2.3, GAP = 182, PIPE_W = 54, SPACING = 220, HX = 24, R = 12, BIRD_X = 88, GROUND = 22, SCALE = 1.02;

export default function mount(root, ctx) {
  const target = ctx.params.target || 8;
  const canvas = h("canvas", { class: "game-canvas", width: W, height: H,
    style: { aspectRatio: `${W} / ${H}`, width: `min(100%, calc(54vh * ${W} / ${H}))`, maxWidth: "none", cursor: "pointer" } });
  const g = canvas.getContext("2d");
  const status = statusLine();
  let bird, pipes, score, running, dead, raf = 0, last = 0, alive = true, won = false;
  let now = 0, dust = []; // nur fürs Zeichnen: Zeit für den Galopp, Sternenstaub hinter dem Schlitten

  const gapY = () => GAP / 2 + 36 + Math.random() * (H - GROUND - GAP - 72);
  function start() {
    bird = { y: H * 0.45, vy: 0 };
    pipes = [{ x: W + 70, gapY: gapY(), passed: false }];
    score = 0; running = false; dead = false; last = 0; dust = [];
    status.set(`Tippe, um loszufliegen. Ziel: ${target} Schornsteine.`);
  }
  function flap() {
    if (dead || won) return;
    running = true;
    bird.vy = FLAP;
    for (let i = 0; i < 5; i++) dust.push({ x: BIRD_X - 26, y: bird.y + 4, vx: -1.2 - Math.random() * 1.6, vy: 0.4 + Math.random() * 1.6, life: 1 }); // jeder Auftrieb streut Sternenstaub
    if (dust.length > 40) dust.splice(0, dust.length - 40);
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
      const inX = BIRD_X + HX - 3 > p.x && BIRD_X - HX + 3 < p.x + PIPE_W; // drei Pixel Nachsicht
      if (inX && (bird.y - R + 3 < p.gapY - GAP / 2 || bird.y + R - 3 > p.gapY + GAP / 2)) return crash();
      if (!p.passed && p.x + PIPE_W < BIRD_X - HX) {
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
    for (const d of dust) { g.fillStyle = `rgba(255,224,150,${Math.max(0, d.life)})`; g.fillRect(d.x - 1.2, d.y - 1.2, 2.4, 2.4); }
    sleigh();
  }
  const oval = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
  const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  /** Ein Rentier im Galopp, Mitte des Rumpfs bei (cx, 2). Das vordere hat die rote Nase. */
  function reindeer(cx, lead, phase) {
    const swing = running && !dead ? Math.sin(phase) : 0.25;
    g.strokeStyle = "#6b4226"; g.lineWidth = 1.7; g.lineCap = "round";
    for (const [dx, dir] of [[-4.2, -1], [-2.4, 1], [3, 1], [4.6, -1]]) line(cx + dx, 4.6, cx + dx + dir * swing * 3.2, 11.2 - Math.abs(swing) * 1.4); // vier Beine, paarweise gegenläufig
    g.fillStyle = "#8a5a35"; oval(cx, 2, 6.6, 3.7); // Rumpf
    g.lineWidth = 3; g.strokeStyle = "#8a5a35"; line(cx + 4.6, 0.4, cx + 6.6, -3); // Hals
    oval(cx + 7.4, -4.2, 3, 2.4, 0.25); // Kopf
    g.fillStyle = "#f3e2cf"; oval(cx - 6.3, 0.6, 1.5, 1.5); // Schwänzchen
    g.strokeStyle = "#caa57a"; g.lineWidth = 1.1; // Geweih
    line(cx + 6.6, -6, cx + 5.2, -10.4); line(cx + 5.8, -8.4, cx + 3.9, -9.6); line(cx + 7.6, -6.2, cx + 8.4, -10.2); line(cx + 8, -8.4, cx + 9.9, -9.4);
    g.fillStyle = "#1b1530"; oval(cx + 8, -4.8, 0.6, 0.6); // Auge
    g.fillStyle = lead ? "#ff3b4e" : "#3a2418"; oval(cx + 10.3, -3.6, lead ? 1.4 : 0.9, lead ? 1.4 : 0.9); // Nase
  }
  /** Der Schlitten mit Weihnachtsmann und zwei Rentieren, Mitte bei (BIRD_X, bird.y), Flugrichtung nach rechts. */
  function sleigh() {
    g.save();
    g.translate(BIRD_X, bird.y);
    g.rotate(Math.max(-0.38, Math.min(0.6, bird.vy / 16)));
    g.scale(SCALE, SCALE);
    g.strokeStyle = "#e9c38a"; g.lineWidth = 0.9; line(-7, -1, -1, 0); line(-1, 0, 11.5, 0); // Zügel
    reindeer(5.5, false, now / 85 + 1.7);
    reindeer(19, true, now / 85);
    g.strokeStyle = "#e9c38a"; g.lineWidth = 1.7; g.lineCap = "round"; // Kufe mit Schwung nach oben
    g.beginPath(); g.moveTo(-27.5, 11); g.lineTo(-9, 11); g.quadraticCurveTo(-4.5, 11, -4.5, 5.5); g.stroke();
    line(-23, 11, -23, 7); line(-12, 11, -12, 7);
    g.fillStyle = "#3f7d4f"; oval(-23.5, -4.5, 4.6, 5.2); // Geschenkesack
    g.fillStyle = "#c62f4b"; // Schlittenkasten
    g.beginPath(); g.moveTo(-27.5, -3.5); g.lineTo(-27.5, 7.5); g.lineTo(-8.5, 7.5); g.quadraticCurveTo(-5.5, 5, -6, 0.5); g.lineTo(-11, 2); g.lineTo(-25, 2); g.closePath(); g.fill();
    g.fillStyle = "#e9c38a"; g.fillRect(-27.5, 6.4, 19.5, 1.2); // Goldkante
    g.fillStyle = "#c62f4b"; oval(-16.5, -3.6, 4.6, 5.4); // Weihnachtsmann: Mantel
    g.fillStyle = "#f3c9a5"; oval(-15.6, -10.6, 3.1, 3.1); // Gesicht
    g.fillStyle = "#fff8fb"; oval(-14.6, -8.6, 2.9, 2.5); // Bart
    g.fillStyle = "#c62f4b"; g.beginPath(); g.moveTo(-18.9, -11.6); g.lineTo(-12.6, -13); g.lineTo(-21.4, -17.4); g.closePath(); g.fill(); // Mütze, der Zipfel weht nach hinten
    g.fillStyle = "#fff8fb"; oval(-21.6, -17.4, 1.5, 1.5);
    g.save(); g.translate(-15.7, -12.4); g.rotate(-0.22); g.fillRect(-3.5, -0.9, 7, 1.8); g.restore(); // Mützenrand
    g.fillStyle = "#1b1530"; oval(-14.3, -11, 0.55, 0.55); // Auge
    g.restore();
  }
  function frame(t) {
    if (!alive) return;
    const dt = last ? Math.min(2.2, (t - last) / 16.667) : 1;
    last = t; now = t;
    if (running && !dead && !won) step(dt);
    for (const d of dust) { d.x += (d.vx - SPEED * 0.4) * dt; d.y += d.vy * dt; d.life -= 0.03 * dt; }
    dust = dust.filter((d) => d.life > 0);
    draw();
    raf = requestAnimationFrame(frame);
  }
  canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); flap(); });
  const key = (e) => { if (e.key === " " || e.key === "ArrowUp") { e.preventDefault(); flap(); } };
  document.addEventListener("keydown", key);
  ctx.cleanup(() => { alive = false; cancelAnimationFrame(raf); document.removeEventListener("keydown", key); });
  const btn = h("button", { class: "btn hold-btn wide", type: "button" }, "Auftrieb");
  btn.addEventListener("pointerdown", (e) => { e.preventDefault(); flap(); });

  // Für den automatischen Spieltest.
  root.__flap = { BIRD_X, PIPE_W, R: HX, H, get bird() { return bird; }, get pipes() { return pipes; }, get dead() { return dead; }, flap };

  start();
  root.append(h("div", { class: "canvas-wrap" }, canvas), status, h("div", { class: "dpad-wrap hold-row" }, btn));
  raf = requestAnimationFrame(frame);
}
