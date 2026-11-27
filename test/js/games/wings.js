import { h, statusLine } from "../ui.js";

// Pinguinrutsche (nach Art von Tiny Wings): Der Pinguin rutscht über verschneite
// Hügel. Halten macht ihn schwer: bergab gibt das Schwung, bergauf bremst es.
// Also bergab halten, vor dem Anstieg loslassen und über die Kuppe fliegen.
// Die Physik steht als reine Funktion hier, damit sie sich ohne Browser prüfen lässt.

export const TERRAIN = {
  h: (x) => 205 + 40 * Math.sin(x / 60) + 12 * Math.sin(x / 150 + 1),
  d: (x) => (40 / 60) * Math.cos(x / 60) + (12 / 150) * Math.cos(x / 150 + 1), // Steigung, positiv = bergab
};
const G = 0.16, HEAVY = 3.2, DRAG = 0.004, MIN_SPEED = 1.5, MAX_SPEED = 13;

export function stepWings(s, hold, dt) {
  const g = (hold ? HEAVY : 1) * G;
  const along = (x) => { const th = Math.atan(TERRAIN.d(x)); return [Math.cos(th), Math.sin(th)]; };
  if (s.ground) {
    const [cx, sy] = along(s.x);
    let speed = s.vx * cx + s.vy * sy;
    speed += g * sy * dt - DRAG * speed * dt;
    speed = Math.max(MIN_SPEED, Math.min(MAX_SPEED, speed));
    const vx = speed * cx, vy = speed * sy;
    const nx = s.x + vx * dt, ny = s.y + vy * dt + 0.5 * g * dt * dt;
    const gy = TERRAIN.h(nx);
    if (ny < gy - 0.6) { // der Hang fällt schneller ab als die Flugbahn: abheben
      Object.assign(s, { ground: false, x: nx, y: ny, vx, vy: vy + g * dt });
    } else {
      Object.assign(s, { x: nx, y: gy, vx, vy });
    }
  } else {
    s.vy += g * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const gy = TERRAIN.h(s.x);
    if (s.y >= gy) { // Landung: nur der Anteil der Geschwindigkeit längs des Hangs bleibt
      const [cx, sy] = along(s.x);
      const speed = Math.max(MIN_SPEED, Math.min(MAX_SPEED, s.vx * cx + s.vy * sy));
      Object.assign(s, { ground: true, y: gy, vx: speed * cx, vy: speed * sy });
    }
  }
  return s;
}
export const newWings = () => ({ x: 40, y: TERRAIN.h(40), vx: 2, vy: 0, ground: true });

const W = 340, H = 290;

export default function mount(root, ctx) {
  const target = ctx.params.target || 4000; // Strecke in Pixeln
  const seconds = ctx.params.seconds || 45;
  const canvas = h("canvas", { class: "game-canvas", width: W, height: H,
    style: { aspectRatio: `${W} / ${H}`, width: "100%", maxWidth: "460px", cursor: "pointer" } });
  const g = canvas.getContext("2d");
  const status = statusLine();
  let s, hold = false, left, raf = 0, last = 0, alive = true, won = false, over = false, started = false;

  const meters = (px) => Math.round(px / 10);
  const say = () => status.set(`Strecke: ${meters(Math.min(s.x - 40, target))} / ${meters(target)} m · Zeit: ${Math.max(0, Math.ceil(left))} s`);
  function start() { s = newWings(); left = seconds; over = false; started = false; last = 0; say(); }
  function frame(t) {
    if (!alive) return;
    const ms = last ? Math.min(40, t - last) : 16.667;
    last = t;
    if (!won && !over && started) {
      stepWings(s, hold, ms / 16.667);
      left -= ms / 1000;
      if (s.x - 40 >= target) { won = true; say(); ctx.win("Im Ziel, bevor es dunkel wird!"); }
      else if (left <= 0) {
        over = true;
        status.set(`Es ist dunkel geworden: ${meters(s.x - 40)} von ${meters(target)} m. Gleich noch einmal.`);
        setTimeout(() => { if (alive && !won) start(); }, 1600);
      } else say();
    }
    draw();
    raf = requestAnimationFrame(frame);
  }
  function draw() {
    const dusk = 1 - Math.max(0, left) / seconds; // der Himmel wird dunkler, je weniger Zeit bleibt
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `rgb(${Math.round(120 - 80 * dusk)},${Math.round(90 - 70 * dusk)},${Math.round(160 - 90 * dusk)})`);
    sky.addColorStop(1, `rgb(${Math.round(246 - 120 * dusk)},${Math.round(180 - 110 * dusk)},${Math.round(200 - 90 * dusk)})`);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    const cam = s.x - 90;
    g.fillStyle = "#fbe9f3";
    g.beginPath();
    g.moveTo(0, H);
    for (let px = 0; px <= W; px += 4) g.lineTo(px, TERRAIN.h(cam + px));
    g.lineTo(W, H);
    g.closePath();
    g.fill();
    const goalX = 40 + target - cam;
    g.textAlign = "center"; g.textBaseline = "middle";
    if (goalX > -30 && goalX < W + 30) { g.font = "30px serif"; g.fillText("🏁", goalX, TERRAIN.h(40 + target) - 18); }
    g.font = "26px serif";
    g.fillText("🐧", 90, s.y - 12);
    if (!started) {
      g.fillStyle = "rgba(42,18,50,0.72)";
      g.fillRect(20, 20, W - 40, 50);
      g.fillStyle = "#fff5fa"; g.font = "15px system-ui, sans-serif";
      g.fillText("Halten und loslassen, um zu starten", W / 2, 45);
    }
  }

  const press = (e) => { e?.preventDefault?.(); hold = true; started = true; };
  const release = () => { hold = false; };
  canvas.addEventListener("pointerdown", press);
  const btn = h("button", { class: "btn hold-btn wide", type: "button" }, "Halten = schwer machen");
  btn.addEventListener("pointerdown", press);
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  const down = (e) => { if (e.key === " " || e.key === "ArrowDown") { e.preventDefault(); press(); } };
  const up = (e) => { if (e.key === " " || e.key === "ArrowDown") release(); };
  document.addEventListener("keydown", down);
  document.addEventListener("keyup", up);
  ctx.cleanup(() => { alive = false; cancelAnimationFrame(raf); removeEventListener("pointerup", release); removeEventListener("pointercancel", release); document.removeEventListener("keydown", down); document.removeEventListener("keyup", up); });

  // Für den automatischen Spieltest.
  root.__wings = { get state() { return s; }, get over() { return over; }, slope: TERRAIN.d, setHold(v) { hold = Boolean(v); started = true; } };

  start();
  root.append(h("div", { class: "canvas-wrap" }, canvas), status, h("div", { class: "dpad-wrap hold-row" }, btn));
  raf = requestAnimationFrame(frame);
}
