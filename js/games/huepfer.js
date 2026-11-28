import { h, statusLine } from "../ui.js?v=428b541127";

// Wichtelsprung: Der Wichtel hüpft von selbst, gesteuert wird nur links und rechts.
// Ziel ist der Stern in der Höhe. Wer unten aus dem Bild fällt, fängt von vorn an.
const W = 300, H = 450;
const GRAVITY = 0.36, JUMP = 11.2, SPEED = 4.6, HALF = 13;

export default function mount(root, ctx) {
  const target = ctx.params.target || 2000; // Höhe in Pixeln bis zum Stern
  const canvas = h("canvas", { class: "game-canvas", width: W, height: H,
    style: { aspectRatio: `${W} / ${H}`, width: `min(100%, calc(52vh * ${W} / ${H}))`, maxWidth: "none" } });
  const g = canvas.getContext("2d");
  const status = statusLine();
  let player, platforms, cam, startY, best, dir = 0, raf = 0, last = 0, over = false, won = false, alive = true;

  const rand = (a, b) => a + Math.random() * (b - a);
  const height = () => Math.max(0, Math.round(startY - best));
  function addPlatform() {
    const top = platforms[platforms.length - 1];
    const climbed = startY - top.y;
    // Unten breit und dicht, weiter oben schmaler, weiter auseinander und teils beweglich.
    const gap = rand(52, 78 + Math.min(34, climbed / 60));
    const w = Math.max(54, 78 - climbed / 90);
    const moving = climbed > 700 && Math.random() < 0.25;
    platforms.push({ x: rand(6, W - w - 6), y: top.y - gap, w, dx: moving ? (Math.random() < 0.5 ? -1 : 1) * rand(0.6, 1.2) : 0 });
  }
  function start() {
    startY = H - 70;
    player = { x: W / 2, y: startY, vx: 0, vy: -JUMP };
    platforms = [{ x: 0, y: H - 40, w: W, dx: 0 }]; // Boden zum Losspringen
    cam = 0; best = startY; over = false; dir = 0; last = 0;
    while (platforms[platforms.length - 1].y > -H) addPlatform();
    status.set(`Höhe: 0 / ${target}`);
  }
  function step(dt) {
    player.vx += (dir * SPEED - player.vx) * Math.min(1, 0.3 * dt);
    const prevFeet = player.y + HALF;
    player.vy += GRAVITY * dt;
    player.y += player.vy * dt;
    player.x = (player.x + player.vx * dt + W) % W; // seitlich hinaus heißt gegenüber wieder herein
    for (const p of platforms) {
      if (p.dx) { p.x += p.dx * dt; if (p.x < 4 || p.x + p.w > W - 4) p.dx *= -1; }
      const feet = player.y + HALF;
      if (player.vy > 0 && prevFeet <= p.y + 1 && feet >= p.y && player.x > p.x - 9 && player.x < p.x + p.w + 9) {
        player.y = p.y - HALF;
        player.vy = -JUMP;
      }
    }
    if (player.y < best) best = player.y;
    if (player.y - cam < H * 0.42) cam = player.y - H * 0.42; // Kamera steigt mit, sinkt nie
    while (platforms[platforms.length - 1].y > cam - 120) addPlatform();
    platforms = platforms.filter((p) => p.y < cam + H + 60);
    if (!won && height() >= target) {
      won = true;
      status.set(`Höhe: ${target} / ${target}`);
      ctx.win("Beim Stern angekommen!");
      return;
    }
    if (player.y - cam > H + 50) {
      over = true;
      status.set(`Abgestürzt bei ${height()}. Gleich geht es von vorn los.`);
      setTimeout(() => { if (alive && !won) start(); }, 1100);
      return;
    }
    status.set(`Höhe: ${height()} / ${target}`);
  }
  function draw() {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#2a1232");
    sky.addColorStop(1, "#5a3570");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    const goalY = startY - target - cam;
    if (goalY > -40 && goalY < H + 40) {
      g.strokeStyle = "rgba(246,223,179,0.7)";
      g.setLineDash([6, 6]);
      g.beginPath(); g.moveTo(0, goalY); g.lineTo(W, goalY); g.stroke();
      g.setLineDash([]);
      g.font = "30px serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("⭐", W / 2, goalY - 22);
    }
    for (const p of platforms) {
      g.fillStyle = p.dx ? "#f6dfb3" : "#fbe9f3";
      const y = p.y - cam;
      if (typeof g.roundRect === "function") { g.beginPath(); g.roundRect(p.x, y, p.w, 10, 5); g.fill(); } else g.fillRect(p.x, y, p.w, 10);
    }
    g.fillStyle = "#000"; // Emoji immer mit einfarbiger Füllung malen (iPhone)
    g.font = "26px serif"; g.textAlign = "center"; g.textBaseline = "middle";
    for (const dx of [0, -W, W]) g.fillText("🧝", player.x + dx, player.y - cam);
  }
  function frame(t) {
    if (!alive) return;
    const dt = last ? Math.min(2.2, (t - last) / 16.667) : 1;
    last = t;
    if (!over && !won) step(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  // Steuerung: Finger links oder rechts auf dem Spielfeld halten, die beiden Knöpfe, oder Pfeiltasten.
  const side = (e) => { const r = canvas.getBoundingClientRect(); dir = e.clientX - r.left < r.width / 2 ? -1 : 1; };
  canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); side(e); });
  canvas.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "touch") side(e); });
  const stop = () => { dir = 0; };
  for (const type of ["pointerup", "pointercancel", "pointerleave"]) canvas.addEventListener(type, stop);
  const hold = (label, d, name) => {
    const b = h("button", { class: "btn hold-btn", type: "button", "aria-label": name }, label);
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); dir = d; });
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(type, stop);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    return b;
  };
  const keys = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };
  const down = (e) => { if (keys[e.key]) { e.preventDefault(); dir = keys[e.key]; } };
  const up = (e) => { if (keys[e.key] === dir) dir = 0; };
  document.addEventListener("keydown", down);
  document.addEventListener("keyup", up);
  ctx.cleanup(() => { alive = false; cancelAnimationFrame(raf); document.removeEventListener("keydown", down); document.removeEventListener("keyup", up); });

  // Für den automatischen Spieltest: Lesen des Spielstands und Setzen der Richtung.
  root.__jump = { W, H, get player() { return player; }, get platforms() { return platforms; }, get over() { return over; }, setDir(d) { dir = d; } };

  start();
  root.append(
    h("div", { class: "canvas-wrap" }, canvas),
    status,
    h("div", { class: "dpad-wrap hold-row" }, hold("◀", -1, "nach links"), hold("▶", 1, "nach rechts")),
  );
  raf = requestAnimationFrame(frame);
}
