import { h, statusLine, directionPad } from "../ui.js?v=eb71335f4c";

// Wichtelsprint: ein Lauf auf drei Spuren, wie man ihn von den bekannten
// Endlosläufern kennt. Links und rechts wechselt die Spur, hoch springt über
// niedrige Hindernisse, runter rutscht unter hohen durch. Ganze Hindernisse
// (Schneemann, Tanne) umläuft man. Drei Herzen; zehn Sterne bringen eins zurück.

const W = 300, H = 420, HORIZON = 118, FEET = 372, DEPTH = 170, LANE = 78, FAR = 1150;
const UNITS_PER_M = 40, JUMP_FRAMES = 44, JUMP_HEIGHT = 66, SLIDE_FRAMES = 46, LOW_CLEAR = 18, HIT_NEAR = -8, HIT_FAR = 12, LANE_HIT = 0.45;

/** Wie groß etwas in der Tiefe z erscheint: 1 beim Wichtel, kleiner in der Ferne. */
const scaleAt = (z) => DEPTH / (DEPTH + z);
const yAt = (z) => HORIZON + (FEET - HORIZON) * scaleAt(z);
const xAt = (lane, z) => W / 2 + lane * LANE * scaleAt(z);

/**
 * Eine Reihe Hindernisse: eins oder zwei, nie drei. So ist immer mindestens eine Spur ganz frei,
 * und wer nicht springen oder rutschen mag, kommt allein mit Spurwechseln durch.
 * Die ersten Reihen haben nur ein Hindernis.
 */
export function makeRow(progress, rnd = Math.random) {
  const count = 1 + (progress > 0.12 && rnd() < 0.45 ? 1 : 0);
  const lanes = [-1, 0, 1].sort(() => rnd() - 0.5).slice(0, count);
  const kind = () => { const r = rnd(); return r < 0.4 ? "block" : r < 0.75 ? "low" : "high"; };
  return lanes.map((lane) => ({ lane, type: kind() }));
}

export default function mount(root, ctx) {
  const target = ctx.params.target || 300; // Meter
  const canvas = h("canvas", { class: "game-canvas", width: W, height: H,
    style: { aspectRatio: `${W} / ${H}`, width: `min(100%, calc(48vh * ${W} / ${H}))`, maxWidth: "none", cursor: "pointer" } });
  const g = canvas.getContext("2d");
  const status = statusLine();
  let lane, laneX, jump, slide, dist, hearts, stars, obstacles, coins, nextRow, safe, flash, running, over, phase, jumpQueued;
  let raf = 0, last = 0, alive = true, won = false;

  const progress = () => Math.min(1, dist / (target * UNITS_PER_M));
  const speed = () => 4.4 + 1.6 * progress(); // gemächlich los, zum Ziel hin etwas flotter
  const rowGap = () => 520 - 60 * progress(); // zwischen zwei Reihen liegen anfangs zwei Sekunden, am Ende gut eine
  const jumpHeight = () => (jump > 0 ? 4 * JUMP_HEIGHT * (jump / JUMP_FRAMES) * (1 - jump / JUMP_FRAMES) : 0);
  const say = () => status.set(`Strecke: ${Math.min(target, Math.floor(dist / UNITS_PER_M))} / ${target} m · Sterne: ${stars}`);

  function start() {
    lane = 0; laneX = 0; jump = 0; slide = 0; dist = 0; hearts = 3; stars = 0; safe = 0; flash = 0; phase = 0; jumpQueued = false;
    obstacles = []; coins = []; nextRow = 700; running = false; over = false; last = 0;
    while (nextRow < FAR) spawn();
    status.set(`Wische oder tippe einen Pfeil. Ziel: ${target} m.`);
  }
  function spawn() {
    const row = makeRow(progress());
    for (const o of row) obstacles.push({ ...o, z: nextRow, look: Math.random() < 0.5 ? "⛄" : "🎄" });
    // Drei Sterne führen auf eine Spur, die in dieser Reihe frei ist (oder wenigstens kein ganzes Hindernis hat).
    const free = [-1, 0, 1].filter((l) => !row.some((o) => o.lane === l));
    const soft = [-1, 0, 1].filter((l) => !row.some((o) => o.lane === l && o.type === "block"));
    const pool = free.length ? free : soft;
    const coinLane = pool[Math.floor(Math.random() * pool.length)];
    for (const back of [230, 170, 110]) coins.push({ lane: coinLane, z: nextRow - back });
    nextRow += rowGap();
  }
  function hit() {
    hearts--; safe = 95; flash = 10;
    if (hearts > 0) return ctx.toast?.(hearts === 1 ? "Autsch! Noch ein Herz." : `Autsch! Noch ${hearts} Herzen.`);
    over = true;
    status.set(`Angestoßen nach ${Math.floor(dist / UNITS_PER_M)} von ${target} m. Gleich noch einmal.`);
    setTimeout(() => { if (alive && !won) start(); }, 1500);
  }
  function step(dt) {
    const v = speed() * dt;
    dist += v; phase += 0.3 * dt;
    laneX += (lane - laneX) * Math.min(1, 0.45 * dt);
    if (jump > 0) { jump += dt; if (jump >= JUMP_FRAMES) { jump = 0; if (jumpQueued) { jumpQueued = false; jump = 0.001; } } }
    if (slide > 0) slide = Math.max(0, slide - dt);
    if (safe > 0) safe = Math.max(0, safe - dt);
    if (flash > 0) flash = Math.max(0, flash - dt);
    nextRow -= v;
    for (const o of obstacles) o.z -= v;
    for (const c of coins) c.z -= v;
    while (nextRow < FAR) spawn();
    for (const c of coins) {
      if (!c.got && c.z < 18 && c.z > -18 && Math.abs(laneX - c.lane) < 0.5 && jumpHeight() < 40) {
        c.got = true; stars++;
        if (stars % 10 === 0 && hearts < 3) { hearts++; ctx.toast?.("Zehn Sterne: ein Herz zurück!"); }
      }
    }
    if (safe <= 0) {
      for (const o of obstacles) {
        if (o.done || o.z > HIT_FAR || o.z < HIT_NEAR || Math.abs(laneX - o.lane) >= LANE_HIT) continue;
        const clear = (o.type === "low" && jumpHeight() >= LOW_CLEAR) || (o.type === "high" && slide > 0);
        if (clear) continue;
        o.done = true;
        hit();
        break;
      }
    }
    obstacles = obstacles.filter((o) => o.z > -60);
    coins = coins.filter((c) => c.z > -60 && !c.got);
    if (over) return;
    if (dist >= target * UNITS_PER_M) { won = true; say(); return ctx.win("Am Schlitten angekommen!"); }
    say();
  }

  // ---------- Zeichnen ----------
  const oval = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  const emoji = (ch, x, y, size) => { g.font = `${Math.max(4, size).toFixed(1)}px serif`; g.fillStyle = "#000"; g.fillText(ch, x, y); };
  function scenery() {
    const sky = g.createLinearGradient(0, 0, 0, HORIZON + 20);
    sky.addColorStop(0, "#2a1232"); sky.addColorStop(1, "#8a4f93");
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,255,255,0.8)";
    for (let i = 0; i < 26; i++) g.fillRect((i * 67 + 13) % W, (i * 41 + 7) % (HORIZON - 14), 1.5, 1.5);
    g.fillStyle = "#fff5d6"; oval(244, 40, 15, 15);
    g.fillStyle = "#4a2a5c"; g.fillRect(0, HORIZON, W, H - HORIZON); // die Gasse neben der Bahn
    // Die Bahn: drei Spuren im Schnee, zum Horizont hin schmaler.
    const near = (H - HORIZON) / (FEET - HORIZON), far = scaleAt(FAR);
    const snow = g.createLinearGradient(0, HORIZON, 0, H);
    snow.addColorStop(0, "#d9b8dc"); snow.addColorStop(1, "#fff3f9");
    g.fillStyle = snow;
    g.beginPath();
    g.moveTo(W / 2 - 1.5 * LANE * far, yAt(FAR)); g.lineTo(W / 2 + 1.5 * LANE * far, yAt(FAR));
    g.lineTo(W / 2 + 1.5 * LANE * near, H); g.lineTo(W / 2 - 1.5 * LANE * near, H);
    g.closePath(); g.fill();
    // Spurstriche laufen auf den Wichtel zu: daran sieht man das Tempo.
    g.strokeStyle = "rgba(150,100,165,0.55)";
    const shift = dist % 150;
    for (const side of [-0.5, 0.5]) {
      for (let z = -40 - shift + 150; z < FAR; z += 150) {
        const a = Math.max(-40, z), b = z + 60;
        g.lineWidth = Math.max(0.6, 3 * scaleAt(a));
        g.beginPath(); g.moveTo(xAt(side, a), yAt(a)); g.lineTo(xAt(side, b), yAt(b)); g.stroke();
      }
    }
    // Tannen und Häuschen am Rand ziehen vorbei.
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    const first = Math.ceil((dist - 40) / 230);
    for (let i = first + 5; i >= first; i--) {
      const z = i * 230 - dist, s = scaleAt(z);
      for (const side of [-1, 1]) emoji((i + (side > 0 ? 1 : 0)) % 3 === 0 ? "🏠" : "🌲", xAt(side * 2.35, z), yAt(z) + 6 * s, 74 * s);
    }
  }
  function obstacle(o) {
    const s = scaleAt(o.z), x = xAt(o.lane, o.z), y = yAt(o.z);
    g.fillStyle = "rgba(60,30,70,0.22)"; oval(x, y, 30 * s, 6 * s);
    if (o.type === "block") return emoji(o.look, x, y + 7 * s, 82 * s);
    if (o.type === "low") return emoji("🎁", x, y + 5 * s, 44 * s);
    // Hoch: eine Zuckerstange quer über der Spur, darunter rutscht man durch.
    const half = LANE * 0.46 * s, top = y - 66 * s, bar = 13 * s;
    g.fillStyle = "#7d5a8c";
    g.fillRect(x - half - 2 * s, top, 4 * s, y - top); g.fillRect(x + half - 2 * s, top, 4 * s, y - top);
    g.fillStyle = "#fff8fb"; g.fillRect(x - half, top, half * 2, bar);
    g.save(); g.beginPath(); g.rect(x - half, top, half * 2, bar); g.clip();
    g.strokeStyle = "#d6336c"; g.lineWidth = 5 * s;
    for (let i = -half * 2; i < half * 2; i += 13 * s) { g.beginPath(); g.moveTo(x + i, top + bar + 2); g.lineTo(x + i + bar + 4, top - 2); g.stroke(); }
    g.restore();
  }
  /** Der Wichtel von hinten: Beine und Arme schwingen im Lauftakt. */
  function runner() {
    const x = W / 2 + laneX * LANE, up = jumpHeight(), sliding = slide > 0, air = up > 0;
    g.fillStyle = `rgba(60,30,70,${0.28 - 0.15 * (up / JUMP_HEIGHT)})`; oval(x, FEET + 2, 24 - 9 * (up / JUMP_HEIGHT), 6);
    if (safe > 0 && Math.floor(safe / 5) % 2 === 0) return; // blinkt nach einem Treffer
    const swing = air ? 0.7 : Math.sin(phase);
    g.save();
    g.translate(x, FEET - up);
    if (sliding) g.scale(1.3, 0.52); // rutscht flach unter der Stange durch
    g.lineCap = "round";
    g.strokeStyle = "#3b2a4d"; g.lineWidth = 7;
    for (const side of [-1, 1]) { // Beine
      const lift = sliding ? 0 : 9 * Math.max(0, side * swing);
      g.beginPath(); g.moveTo(side * 6, -26); g.lineTo(side * 6, -4 - lift); g.stroke();
      g.fillStyle = "#2a1232"; oval(side * 6, -2 - lift, 5.5, 3.5);
    }
    g.strokeStyle = "#2f9e6e"; g.lineWidth = 6;
    for (const side of [-1, 1]) { // Arme
      g.beginPath(); g.moveTo(side * 13, -47); g.lineTo(side * 18, -34 - 7 * side * swing); g.stroke();
      g.fillStyle = "#f3c9a5"; oval(side * 18, -33 - 7 * side * swing, 3.4, 3.4);
    }
    g.fillStyle = "#2f9e6e"; // Jacke
    g.beginPath(); g.moveTo(-13, -26); g.lineTo(-13, -44); g.quadraticCurveTo(-13, -53, 0, -53); g.quadraticCurveTo(13, -53, 13, -44); g.lineTo(13, -26); g.closePath(); g.fill();
    g.fillStyle = "#2a1232"; g.fillRect(-13, -33, 26, 4); // Gürtel
    g.fillStyle = "#f3c9a5"; oval(0, -60, 10, 10); // Kopf
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * 9, -63); g.lineTo(side * 16, -66); g.lineTo(side * 9.5, -57); g.closePath(); g.fill(); } // Spitzohren
    g.strokeStyle = "#d6336c"; g.lineWidth = 5; // Schal mit wehendem Ende
    g.beginPath(); g.moveTo(-9, -51); g.lineTo(9, -51); g.stroke();
    g.beginPath(); g.moveTo(7, -51); g.lineTo(13 + 2 * swing, -40); g.stroke();
    const sway = 3 * Math.sin(phase * 0.5);
    g.fillStyle = "#d6336c"; g.beginPath(); g.moveTo(-10.5, -64); g.lineTo(10.5, -64); g.lineTo(7 + sway, -88); g.closePath(); g.fill(); // Zipfelmütze
    g.fillStyle = "#fff8fb"; g.fillRect(-11.5, -67, 23, 5); oval(7 + sway, -88, 4, 4);
    g.restore();
  }
  function draw() {
    scenery();
    const things = [...obstacles.map((o) => ({ z: o.z, o })), ...coins.map((c) => ({ z: c.z, c }))].sort((a, b) => b.z - a.z);
    const paint = (t) => {
      if (t.o) return obstacle(t.o);
      const s = scaleAt(t.z);
      emoji("⭐", xAt(t.c.lane, t.z), yAt(t.z) - 14 * s, 26 * s);
    };
    for (const t of things) if (t.z >= 0) paint(t);
    runner();
    for (const t of things) if (t.z < 0) paint(t); // schon vorbei: liegt vor dem Wichtel
    g.textAlign = "left"; emoji("❤️".repeat(Math.max(0, hearts)) + "🤍".repeat(3 - Math.max(0, hearts)), 8, 24, 17);
    g.textAlign = "right"; g.fillStyle = "#fff5fa"; g.font = "bold 16px system-ui, sans-serif"; g.fillText(String(stars), W - 8, 24);
    emoji("⭐", W - 12 - g.measureText(String(stars)).width, 24, 17);
    if (flash > 0) { g.fillStyle = `rgba(214,51,108,${0.05 * flash})`; g.fillRect(0, 0, W, H); }
    if (!running && !over) {
      g.fillStyle = "rgba(42,18,50,0.78)"; g.fillRect(16, 150, W - 32, 84);
      g.fillStyle = "#fff5fa"; g.textAlign = "center"; g.font = "15px system-ui, sans-serif";
      g.fillText("◀ ▶ Spur wechseln", W / 2, 176);
      g.fillText("▲ über 🎁 springen", W / 2, 198);
      g.fillText("▼ unter der Zuckerstange rutschen", W / 2, 220);
    }
  }
  function frame(t) {
    if (!alive) return;
    const dt = last ? Math.min(2.2, (t - last) / 16.667) : 1;
    last = t;
    if (running && !over && !won) step(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  function onDir(dir) {
    if (over || won) return;
    running = true;
    if (dir === "left") lane = Math.max(-1, lane - 1);
    else if (dir === "right") lane = Math.min(1, lane + 1);
    else if (dir === "up") {
      if (jump === 0) { jump = 0.001; slide = 0; }
      else if (jump > JUMP_FRAMES * 0.6) jumpQueued = true; // kurz vor der Landung gedrückt: gleich wieder springen
    } else if (dir === "down") { jump = 0; jumpQueued = false; slide = SLIDE_FRAMES; } // aus dem Sprung heraus: sofort runter und rutschen
  }
  canvas.addEventListener("pointerdown", () => { if (!over && !won) running = true; });
  ctx.cleanup(() => { alive = false; cancelAnimationFrame(raf); });

  // Für den automatischen Spieltest.
  root.__sprint = { get lane() { return lane; }, get obstacles() { return obstacles; }, get coins() { return coins; }, get stars() { return stars; }, get speed() { return speed(); }, get jumping() { return jump > 0; },
    get sliding() { return slide > 0; }, get over() { return over; }, get hearts() { return hearts; }, dir: onDir };

  start();
  root.append(h("div", { class: "canvas-wrap" }, canvas), status, directionPad(onDir, { ctx, swipeTarget: canvas, wide: true }));
  raf = requestAnimationFrame(frame);
}
