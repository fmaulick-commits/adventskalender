import { h, statusLine } from "../ui.js";

// Plätzchen-Ninja (nach Art von Fruit Ninja): Naschereien fliegen hoch, ein Wisch
// (oder Tipp) zerteilt sie. Die Bombe lässt man besser in Ruhe: Wer sie trifft,
// fängt von vorn an.
const W = 320, H = 440, GRAVITY = 0.19, R = 27;
const FRUITS = ["🍪", "🍬", "🍭", "🍫", "🥨", "🧁", "🌰", "🍊"]; // Plätzchen, Süßes, Nüsse, Mandarine

export default function mount(root, ctx) {
  const target = ctx.params.target || 20;
  const canvas = h("canvas", { class: "game-canvas", width: W, height: H,
    style: { aspectRatio: `${W} / ${H}`, width: `min(100%, calc(60vh * ${W} / ${H}))`, maxWidth: "none", cursor: "crosshair" } });
  const g = canvas.getContext("2d");
  const status = statusLine();
  let items = [], bits = [], trail = [], score = 0, nextSpawn = 0, raf = 0, last = 0, alive = true, won = false, flash = 0, pointer = null;

  const rand = (a, b) => a + Math.random() * (b - a);
  const say = () => status.set(`Zerteilt: ${score} / ${target}`);
  function spawn() {
    const count = Math.random() < 0.35 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const x = rand(50, W - 50);
      // Die Bombe kommt erst, wenn man warm ist, und nie doppelt.
      const bomb = score >= 3 && i === 0 && Math.random() < 0.2;
      items.push({ x, y: H + R, vx: (W / 2 - x) / 90 + rand(-0.6, 0.6), vy: -rand(11, 13.2), rot: rand(0, 6), spin: rand(-0.05, 0.05), emoji: bomb ? "💣" : FRUITS[Math.floor(Math.random() * FRUITS.length)], bomb });
    }
  }
  function hit(item) {
    if (won) return;
    if (item.bomb) {
      flash = 1;
      score = 0;
      items = [];
      status.set("Bumm! Das war die Bombe. Es geht von vorn los.");
      return;
    }
    item.dead = true;
    score++;
    for (let i = 0; i < 7; i++) bits.push({ x: item.x, y: item.y, vx: rand(-3, 3), vy: rand(-4, 1), life: 1, emoji: item.emoji });
    say();
    if (score >= target) { won = true; ctx.win("Alles vernascht!"); }
  }
  // Abstand eines Punktes zur Strecke a-b: so trifft auch ein schneller Wisch quer durch die Frucht.
  function near(item, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((item.x - a.x) * dx + (item.y - a.y) * dy) / len)) : 0;
    return Math.hypot(item.x - (a.x + t * dx), item.y - (a.y + t * dy)) <= R;
  }
  function cut(a, b) {
    for (const item of items.slice()) if (!item.dead && near(item, a, b)) { hit(item); if (item.bomb) return; }
    items = items.filter((i) => !i.dead);
  }
  function step(dt) {
    nextSpawn -= dt;
    if (nextSpawn <= 0) { spawn(); nextSpawn = rand(42, 68); }
    for (const it of items) { it.vy += GRAVITY * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.spin * dt; }
    items = items.filter((it) => it.y < H + R * 2 || it.vy < 0);
    for (const b of bits) { b.vy += 0.25 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= 0.03 * dt; }
    bits = bits.filter((b) => b.life > 0);
    trail = trail.filter((p) => performance.now() - p.t < 160);
    flash = Math.max(0, flash - 0.04 * dt);
  }
  function draw() {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#2a1232");
    bg.addColorStop(1, "#5a3570");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const b of bits) { g.globalAlpha = Math.max(0, b.life); g.font = "14px serif"; g.fillText(b.emoji, b.x, b.y); }
    g.globalAlpha = 1;
    g.font = "44px serif";
    for (const it of items) { g.save(); g.translate(it.x, it.y); g.rotate(it.rot); g.fillText(it.emoji, 0, 2); g.restore(); }
    if (trail.length > 1) {
      g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = 4; g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath(); g.moveTo(trail[0].x, trail[0].y);
      for (const p of trail.slice(1)) g.lineTo(p.x, p.y);
      g.stroke();
    }
    if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash * 0.8})`; g.fillRect(0, 0, W, H); }
  }
  function frame(t) {
    if (!alive) return;
    const dt = last ? Math.min(2.2, (t - last) / 16.667) : 1;
    last = t;
    if (!won) step(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  const at = (e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height, t: performance.now() }; };
  canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); pointer = at(e); trail = [pointer]; cut(pointer, pointer); });
  canvas.addEventListener("pointermove", (e) => {
    if (!pointer) return;
    const p = at(e);
    cut(pointer, p);
    pointer = p;
    trail.push(p);
  });
  const release = () => { pointer = null; };
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  ctx.cleanup(() => { alive = false; cancelAnimationFrame(raf); removeEventListener("pointerup", release); removeEventListener("pointercancel", release); });

  // Für den automatischen Spieltest.
  root.__ninja = { W, H, get items() { return items; }, get score() { return score; } };

  say();
  root.append(h("div", { class: "canvas-wrap" }, canvas), status, h("p", { class: "hint" }, "Wisch mit dem Finger durch die Naschereien oder tipp sie an. Finger weg von der 💣."));
  raf = requestAnimationFrame(frame);
}
