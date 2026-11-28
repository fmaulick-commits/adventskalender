import { h, statusLine } from "../ui.js?v=e724301862";

// Pinguinrutsche (nach Art von Tiny Wings): Der Pinguin rutscht über verschneite
// Hügel. Halten macht ihn schwer: bergab gibt das Schwung, bergauf bremst es.
// Wer vor dem Anstieg loslässt, hebt an der Kuppe ab und fliegt flügelschlagend
// weiter; in der Luft legt Halten die Flügel an, und er stürzt nach unten.
// Die Physik steht als reine Funktion hier, damit sie sich ohne Browser prüfen lässt.

// Die Hügel sind so groß, dass der Pinguin bei gutem Tempo etwa einen pro anderthalb Sekunden nimmt
// und ein Flug ungefähr von einer Kuppe zum nächsten Abhang reicht. Die zweite, lange Welle macht sie ungleich hoch.
export const TERRAIN = {
  h: (x) => 300 + 62 * Math.sin(x / 96) + 20 * Math.sin(x / 230 + 1),
  d: (x) => (62 / 96) * Math.cos(x / 96) + (20 / 230) * Math.cos(x / 230 + 1), // Steigung, positiv = bergab
};
const G = 0.16, HEAVY = 3.2, GLIDE = 0.5, DRAG = 0.004, MIN_SPEED = 2.2, MAX_SPEED = 14, SOFT_LANDING = 0.5;

export function stepWings(s, hold, dt) {
  const along = (x) => { const th = Math.atan(TERRAIN.d(x)); return [Math.cos(th), Math.sin(th)]; };
  if (s.ground) {
    const g = (hold ? HEAVY : 1) * G;
    const [cx, sy] = along(s.x);
    let speed = s.vx * cx + s.vy * sy;
    speed += g * sy * dt - DRAG * speed * dt;
    speed = Math.max(MIN_SPEED, Math.min(MAX_SPEED, speed));
    const vx = speed * cx, vy = speed * sy;
    const nx = s.x + vx * dt, ny = s.y + vy * dt + 0.5 * g * dt * dt;
    const gy = TERRAIN.h(nx);
    if (ny < gy - 0.03) { // der Hang fällt schneller ab als die Wurfbahn: der Pinguin hebt ab
      Object.assign(s, { ground: false, x: nx, y: ny, vx, vy: vy + g * dt });
    } else {
      Object.assign(s, { x: nx, y: gy, vx, vy });
    }
  } else {
    // In der Luft schlägt er mit den Flügeln und sinkt nur langsam. Halten legt sie an: Sturzflug.
    const g = (hold ? HEAVY : GLIDE) * G;
    s.vy += g * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const gy = TERRAIN.h(s.x);
    if (s.y >= gy) { // Landung: der Anteil längs des Hangs bleibt ganz, vom Rest die Hälfte. Ein Abhang ist trotzdem der beste Landeplatz.
      const [cx, sy] = along(s.x);
      const tangent = s.vx * cx + s.vy * sy;
      const speed = Math.max(MIN_SPEED, Math.min(MAX_SPEED, tangent + SOFT_LANDING * Math.max(0, Math.hypot(s.vx, s.vy) - Math.max(0, tangent))));
      Object.assign(s, { ground: true, y: gy, vx: speed * cx, vy: speed * sy });
    }
  }
  return s;
}
export const newWings = () => ({ x: 40, y: TERRAIN.h(40), vx: 2, vy: 0, ground: true });

const W = 340, H = 290, PX = 80, FLOOR = 470; // PX: wo der Pinguin im Bild steht; FLOOR: Welthöhe am unteren Bildrand

export default function mount(root, ctx) {
  const target = ctx.params.target || 4000; // Strecke in Pixeln
  const seconds = ctx.params.seconds || 45;
  const canvas = h("canvas", { class: "game-canvas", width: W, height: H,
    style: { aspectRatio: `${W} / ${H}`, width: "100%", maxWidth: "460px", cursor: "pointer" } });
  const g = canvas.getContext("2d");
  const status = statusLine();
  let s, hold = false, left, raf = 0, last = 0, alive = true, won = false, over = false, started = false;
  let now = 0, tilt = 0, zoom = 0.5, flapPhase = 0, snow = []; // nur fürs Zeichnen

  const meters = (px) => Math.round(px / 10);
  const say = () => status.set(`Strecke: ${meters(Math.min(s.x - 40, target))} / ${meters(target)} m · Zeit: ${Math.max(0, Math.ceil(left))} s`);
  function start() { s = newWings(); left = seconds; over = false; started = false; last = 0; snow = []; say(); }
  function frame(t) {
    if (!alive) return;
    const ms = last ? Math.min(40, t - last) : 16.667;
    last = t;
    now = t;
    animate(ms / 16.667);
    if (!won && !over && started) {
      const wasGround = s.ground;
      stepWings(s, hold, ms / 16.667);
      if (s.ground && !wasGround) puff(9, 2.4); // Landung staubt
      else if (s.ground && Math.hypot(s.vx, s.vy) > 5 && Math.random() < 0.5) puff(1, 1.2);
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
  // Schneestaub: beim Rutschen ein paar Flocken, bei der Landung eine Wolke.
  function puff(count, power) {
    for (let i = 0; i < count; i++) snow.push({ x: s.x - 12, y: s.y - 3, vx: s.vx * 0.35 - Math.random() * power * 2, vy: -Math.random() * power * 2, life: 1 });
    if (snow.length > 60) snow.splice(0, snow.length - 60);
  }
  function animate(dt) {
    const flying = !s.ground && !hold;
    flapPhase += dt * (flying ? 0.42 : 0.07); // in der Luft schlägt er kräftig, sonst wippen die Flügel nur
    const want = s.ground ? Math.atan(TERRAIN.d(s.x)) : Math.atan2(s.vy, s.vx) * 0.85 + (hold ? 0.35 : -0.12);
    tilt += (want - tilt) * Math.min(1, 0.22 * dt);
    // Je schneller er ist, desto weiter zoomt das Bild heraus: so sieht man immer gut eine Sekunde voraus.
    // Fliegt er hoch, zoomt es zusätzlich heraus, damit er zu sehen bleibt.
    const speed = Math.hypot(s.vx, s.vy);
    const wantZoom = Math.max(0.3, Math.min(0.52 - 0.013 * (speed - 3), 0.52, (H - 44) / (FLOOR - s.y + 36)));
    zoom += (wantZoom - zoom) * Math.min(1, 0.06 * dt);
    for (const p of snow) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.2 * dt; p.life -= 0.035 * dt; }
    snow = snow.filter((p) => p.life > 0);
  }
  const oval = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
  // Der Pinguin schrumpft beim Herauszoomen nur wenig mit, damit er gut zu sehen bleibt.
  const sprite = () => (0.5 + 0.7 * zoom) / zoom;
  // Tannen am Hang, immer an denselben Stellen: an ihnen sieht man, wie schnell es geht.
  const treeAt = (i) => i * 170 + 60 * Math.sin(i * 12.9898);
  /** Der Pinguin, Bauch nach unten, Schnabel nach vorn. Ursprung ist der Punkt, an dem der Bauch den Schnee berührt. */
  function penguin() {
    const flying = !s.ground && !hold;
    const tucked = hold && started;
    const beat = Math.sin(flapPhase);
    const wingAngle = tucked ? -0.3 : flying ? 0.25 + 1.0 * beat : 0.1 + 0.12 * beat;
    const wing = (angle, colour, length) => {
      g.save(); g.translate(3, -15); g.rotate(angle); g.fillStyle = colour; oval(-length * 0.8, 0, length, 4.2); g.restore();
    };
    g.save();
    g.translate(s.x, s.y);
    g.scale(sprite(), sprite());
    g.rotate(tilt);
    if (flying) g.translate(0, -1.5 * beat); // jeder Flügelschlag hebt ihn ein wenig
    wing(tucked ? -0.3 : flying ? 0.25 - 1.0 * beat : wingAngle, "#1b1530", flying ? 13 : 10); // der hintere Flügel schlägt gegenläufig
    g.fillStyle = "#f6a13c"; // Füße, im Flug nach hinten gestreckt
    oval(-16, s.ground ? -4 : -8, 5, 2.4, s.ground ? 0.25 : -0.15);
    g.fillStyle = "#2b2340"; oval(0, -10, 16, 10.5); // Körper
    g.fillStyle = "#fff8fb"; oval(2, -6.5, 12, 6.2); // Bauch
    g.fillStyle = "#2b2340"; oval(13, -18, 8, 8); // Kopf
    g.fillStyle = "#fff8fb"; oval(15.5, -16.5, 5, 4.6); // Gesicht
    g.fillStyle = "#f6a13c"; g.beginPath(); g.moveTo(20, -18.5); g.lineTo(27.5, -16); g.lineTo(20, -14); g.closePath(); g.fill(); // Schnabel
    const blink = now % 3200 < 130;
    g.fillStyle = "#1b1530";
    if (blink) g.fillRect(14.6, -19.4, 3.4, 1.1); else oval(16.3, -19, 1.5, 1.7);
    // Weihnachtsmütze, der Zipfel weht nach hinten
    const wave = Math.sin(now / 130) * 1.6;
    g.fillStyle = "#d6336c"; g.beginPath(); g.moveTo(7, -22.5); g.lineTo(18.5, -25); g.quadraticCurveTo(8, -34, -1, -29 + wave); g.closePath(); g.fill();
    g.fillStyle = "#fff8fb"; oval(-1, -29 + wave, 2.6, 2.6);
    g.save(); g.translate(12.7, -23.8); g.rotate(-0.21); g.fillRect(-6.4, -1.5, 12.8, 3); g.restore(); // Mützenrand
    wing(wingAngle, "#4b3f72", flying ? 14.5 : 11); // der vordere Flügel, im Flug weit ausgebreitet
    g.restore();
  }
  function draw() {
    const dusk = 1 - Math.max(0, left) / seconds; // der Himmel wird dunkler, je weniger Zeit bleibt
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `rgb(${Math.round(120 - 80 * dusk)},${Math.round(90 - 70 * dusk)},${Math.round(160 - 90 * dusk)})`);
    sky.addColorStop(1, `rgb(${Math.round(246 - 120 * dusk)},${Math.round(180 - 110 * dusk)},${Math.round(200 - 90 * dusk)})`);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    // Ferne Berge ziehen langsam vorbei.
    g.fillStyle = `rgba(255,255,255,${0.16 - 0.08 * dusk})`;
    g.beginPath(); g.moveTo(0, H);
    for (let px = 0; px <= W; px += 6) { const wx = s.x * 0.12 + px; g.lineTo(px, 150 - 34 * Math.sin(wx / 47) - 16 * Math.sin(wx / 19 + 2)); }
    g.lineTo(W, H); g.closePath(); g.fill();
    // Ab hier Weltkoordinaten: der Pinguin steht bei PX, der untere Bildrand liegt auf FLOOR.
    g.save();
    g.translate(PX, H); g.scale(zoom, zoom); g.translate(-s.x, -FLOOR);
    const from = s.x - PX / zoom - 10, to = s.x + (W - PX) / zoom + 10;
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.font = "44px serif";
    g.fillStyle = "#000"; // volle Deckkraft für die Emoji
    for (let i = Math.floor((from - 80) / 170); treeAt(i) < to + 40; i++) { const tx = treeAt(i); if (tx > from - 40) g.fillText("🌲", tx, TERRAIN.h(tx) + 6); }
    g.fillStyle = "#fbe9f3";
    g.beginPath();
    g.moveTo(from, FLOOR + 40);
    for (let wx = from; wx <= to; wx += 6) g.lineTo(wx, TERRAIN.h(wx));
    g.lineTo(to, TERRAIN.h(to)); g.lineTo(to, FLOOR + 40);
    g.closePath();
    g.fill();
    const goalX = 40 + target;
    if (goalX > from - 60 && goalX < to + 60) { g.fillStyle = "#000"; g.font = "64px serif"; g.fillText("🏁", goalX, TERRAIN.h(goalX) + 4); }
    const k = sprite();
    for (const p of snow) { g.fillStyle = `rgba(255,255,255,${Math.max(0, p.life) * 0.9})`; oval(p.x, p.y, 2.2 * k, 2.2 * k); }
    if (!s.ground) { // Schatten auf dem Schnee zeigt, wie hoch er fliegt
      const gy = TERRAIN.h(s.x), high = Math.min(1, (gy - s.y) / 260);
      g.fillStyle = `rgba(90,50,90,${0.22 - 0.14 * high})`; oval(s.x, gy + 1, (13 - 5 * high) * k, 3 * k);
    }
    penguin();
    g.restore();
    if (!started) {
      g.fillStyle = "rgba(42,18,50,0.72)";
      g.fillRect(20, 20, W - 40, 50);
      g.fillStyle = "#fff5fa"; g.font = "15px system-ui, sans-serif";
      g.textAlign = "center"; g.textBaseline = "middle";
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
  root.__wings = { get state() { return s; }, get over() { return over; }, get view() { return { zoom, flapPhase, tilt }; }, slope: TERRAIN.d, setHold(v) { hold = Boolean(v); started = true; } };

  start();
  root.append(h("div", { class: "canvas-wrap" }, canvas), status, h("div", { class: "dpad-wrap hold-row" }, btn));
  raf = requestAnimationFrame(frame);
}
