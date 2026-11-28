import { h, statusLine } from "../ui.js?v=83ec3c6300";

// Pinguinrutsche (nach Art von Tiny Wings): Der Pinguin rutscht über verschneite
// Hügel. Halten macht ihn schwer: bergab gibt das Schwung, bergauf bremst es.
// Wer vor dem Anstieg loslässt, hebt an der Kuppe ab. In der Luft gibt es keinen Auftrieb:
// der Pinguin fliegt eine Wurfbahn, so weit ihn sein Schwung trägt. Halten legt die Flügel an,
// macht ihn auch in der Luft schwer und lässt ihn nach unten stürzen.
// Die Physik steht als reine Funktion hier, damit sie sich ohne Browser prüfen lässt.

// ---------- Die Strecke ----------
// Die Hügel sind Sprungschanzen: ein langer Abhang (72 % der Breite), dann ein kurzer, steiler Anstieg, der den
// Pinguin in die Luft wirft. Das macht das Zeitfenster breit. Drücken ist richtig, sobald es unter ihm bergab
// geht, am Boden wie im Flug, und wer irgendwo landet, trifft meist einen Abhang und nicht den Gegenhang.
// Mit gleich langen Hängen (so war es zuerst gebaut) ging knapp die Hälfte aller Landungen in den Gegenhang.
//
// Die Hügel wachsen Hügel für Hügel, über die ganze Strecke auf knapp das Dreifache; ihre Höhe ist 15 % der Breite. Mit ihnen wächst der Schwung,
// den ein Abhang hergibt: wer das Fenster trifft, wird immer schneller und fliegt immer weiter und höher,
// und die Flugbahn bleibt dabei im selben Verhältnis zum Hügel, landet also weiter auf dem Abhang.
// Breite ist der Abstand von Kuppe zu Kuppe, down der Anteil davon, den der Abhang einnimmt.
//
// Jedes Tal hat seinen eigenen Charakter, damit die Strecke nicht gleichförmig ist. Das Muster (pattern) sagt je
// Hügel [Breite, Höhe, Abhang-Anteil, Stufe], Breite und Höhe als Vielfaches der Talgröße, die Stufe (um so viel
// liegt die Senke tiefer als die davor) als Vielfaches der Talhöhe; es wiederholt sich im Tal.
// Die Muster sind mit der Testreihe abgestimmt: in jedem Tal bleibt das Zeitfenster breit, das Tempo wächst
// von Tal zu Tal weiter, und ein kleiner Hügel folgt nie so auf einen großen, dass der Flug im Gegenhang endet.
export const DEFAULT_VALLEYS = Object.freeze([
  { name: "Sanfte Hügel", hint: "zum Einrutschen", deco: ["🌲"], hills: 14, width: 660, height: 99, down: 0.72 },
  { name: "Buckelpiste", hint: "kurze Buckel, dazwischen große Schanzen", deco: ["🌲", "⛄"], hills: 14, width: 811, height: 122, down: 0.72,
    pattern: [[0.85], [0.88], [1.45, 1.35], [0.85], [0.88], [0.9], [1.55, 1.4]] },
  { name: "Wellental", hint: "groß und klein im Wechsel", deco: ["🌲", "🌲", "🎄"], hills: 14, width: 996, height: 149, down: 0.72,
    pattern: [[1.25], [0.8], [1.2], [0.82], [1.3], [0.8], [1.15]] },
  { name: "Die Treppe", hint: "Stufe um Stufe bergab", deco: ["🎄", "🏠"], hills: 14, width: 1224, height: 184, down: 0.76,
    pattern: [[1, 1, 0.76, 0.3], [1.05, 1, 0.76, 0.3], [0.95, 1, 0.76, 0.3], [1.1, 1.1, 0.76, 0.4]] },
  { name: "Die großen Schanzen", hint: "jetzt wird es riesig", deco: ["🌲", "⛄", "🎄"], hills: 14, width: 1504, height: 226, down: 0.74,
    pattern: [[1.2, 1.2, 0.74, 0.1], [1.4, 1.4, 0.74, 0.1], [1.0, 1.0, 0.72, 0.1], [1.5, 1.5, 0.75, 0.1]] },
].map((v) => Object.freeze(v)));
// Im Kalender gilt immer die Strecke oben. Das Pinguin-Labor und die Auswertung fremder Protokolle
// stellen mit setValleys eine andere ein; wer VALLEYS und COURSE importiert, sieht dann die neue.
export let VALLEYS = DEFAULT_VALLEYS;
const SIZES = [1, 0.92, 1.06, 0.95, 1.1, 0.9, 1.04, 0.96, 1.08]; // leichte Abwechslung, ohne den Rhythmus zu brechen
const DIPS = [0, 8, -6, 13, -4, 10, -11, 5, 0]; // wie tief die Senke vor dem Hügel liegt

/** Wendepunkte der Strecke, abwechselnd Kuppe und Senke. Dazwischen verläuft der Hang als halbe Kosinuswelle. */
function buildCourse() {
  const points = [{ x: -90, y: -80 }]; // Startkuppe: es geht gleich bergab
  const starts = [];
  let x = -90, n = 0, base = 0; // base: Höhe der Senken; sie wandert, wenn ein Tal Stufen hinab oder hinauf führt
  // Ein Hügel ist hier: der Abhang von der letzten Kuppe in die Senke, dann der Anstieg zur eigenen Kuppe.
  // down: Anteil der Breite für den Abhang. drop: um so viel liegt die Senke tiefer (oder, negativ, höher) als die letzte.
  const hill = (width, height, down = 0.5, drop = 0) => {
    base += drop;
    points.push({ x: x + width * down, y: base + DIPS[n % DIPS.length] });
    x += width;
    points.push({ x, y: base - height });
    n++;
  };
  VALLEYS.forEach((v, k) => {
    starts.push(x);
    // Innerhalb eines Tals wachsen die Hügel gleichmäßig auf die Größe des nächsten zu: kein Sprung an der Talgrenze.
    const next = VALLEYS[k + 1] || { width: v.width * (v.width / (VALLEYS[k - 1]?.width || v.width)), height: v.height * (v.height / (VALLEYS[k - 1]?.height || v.height)) };
    for (let i = 0; i < v.hills; i++) {
      const t = i / v.hills, width = v.width + (next.width - v.width) * t, height = v.height + (next.height - v.height) * t;
      // Das Muster des Tals gibt ihm seinen Charakter: je Hügel [Breite, Höhe, Abhang-Anteil, Stufe], Breite und Höhe als
      // Vielfaches der Talgröße, die Stufe als Vielfaches der Talhöhe. Ohne Muster: fast gleich große Hügel.
      const [fw, fh = fw, down = v.down, drop = 0] = v.pattern ? v.pattern[i % v.pattern.length] : [SIZES[i % SIZES.length]];
      hill(width * fw, height * fh, down ?? v.down, height * drop);
    }
  });
  const end = x - 60; // das Ziel steht kurz vor der letzten Kuppe
  const last = VALLEYS[VALLEYS.length - 1];
  for (let i = 0; i < 4; i++) hill(last.width, last.height, last.down); // Auslauf hinter dem Ziel
  return { points, starts, end };
}
export let COURSE = buildCourse();
/** Stellt eine andere Strecke ein: eine Liste von Tälern mit hills, width, height (und optional name). */
export function setValleys(list) {
  VALLEYS = list.map((v, i) => ({ name: v.name || `Tal ${i + 1}`, hint: v.hint || "", deco: v.deco || ["🌲"], hills: Math.max(1, Math.round(v.hills)), width: Number(v.width), height: Number(v.height), down: Number(v.down) || 0.5, pattern: v.pattern || null }));
  COURSE = buildCourse();
}

function segment(x) {
  const p = COURSE.points;
  if (x <= p[0].x) return [p[0], p[0]];
  if (x >= p[p.length - 1].x) return [p[p.length - 1], p[p.length - 1]];
  let lo = 0, hi = p.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (p[mid].x <= x) lo = mid; else hi = mid; }
  return [p[lo], p[hi]];
}
export const TERRAIN = {
  /** Höhe des Schnees bei x. y wächst nach unten: Senken liegen um 0, Kuppen im Negativen. */
  h: (x) => { const [a, b] = segment(x); if (a === b) return a.y; return a.y + (b.y - a.y) * (1 - Math.cos((Math.PI * (x - a.x)) / (b.x - a.x))) / 2; },
  /** Wie weit der Anstieg bei x schon geschafft ist: 0 in der Senke, 1 an der Kuppe (auf einem Abhang 0). */
  climbed: (x) => { const [a, b] = segment(x); return a === b || b.y > a.y ? 0 : (x - a.x) / (b.x - a.x); },
  /** Höhe der Senken um x: die Grundlinie, auf der die Hügel stehen. Zwischen zwei Senken gleitet sie gleichmäßig. */
  floor: (x) => { const p = COURSE.points; let i = 1; while (i + 2 < p.length && p[i + 2].x <= x) i += 2; const a = p[i], b = p[Math.min(p.length - 2, i + 2)]; if (x <= a.x || a === b) return a.y; return a.y + (b.y - a.y) * Math.min(1, (x - a.x) / (b.x - a.x)); },
  /** Breite des Hügels bei x, von Kuppe zu Kuppe. */
  width: (x) => { const p = COURSE.points; let i = 2; while (i + 2 < p.length && p[i].x <= x) i += 2; return p[i].x - p[i - 2].x; },
  /** Steigung, positiv = bergab. */
  d: (x) => { const [a, b] = segment(x); if (a === b) return 0; return ((b.y - a.y) * Math.PI * Math.sin((Math.PI * (x - a.x)) / (b.x - a.x))) / (2 * (b.x - a.x)); },
};
/** In welchem Tal liegt x? 0 bis VALLEYS.length - 1. */
export const valleyAt = (x) => { let i = 0; while (i + 1 < COURSE.starts.length && x >= COURSE.starts[i + 1]) i++; return i; };

// ---------- Die Physik ----------
// G: Schwerkraft je Bild. HEAVY: wie viel schwerer Halten am Boden macht. DIVE: wie viel schwerer es in der
// Luft macht, der Sturzflug: wer über der Kuppe drückt, kommt früh auf den Abhang herunter und nimmt die
// Fallhöhe als Tempo mit. Früh drücken lohnt sich also, spät drücken kostet nur Schwung, nicht die Runde.
// DRAG: Reibung; sie ist klein, damit das Tempo über viele Hügel wächst statt nach wenigen am Anschlag zu sein.
// SOFT_LANDING: Anteil des Schwungs quer zum Hang, der bei der Landung erhalten bleibt.
// Am Anstieg soll man loslassen. Zwei Ungenauigkeiten verzeiht das Spiel, weil der Anstieg kurz ist:
// GRACE: wer zu spät loslässt, darf über diesen unteren Anteil des Anstiegs (0 bis 1) noch halten.
// EARLY: wer zu früh für den nächsten Abhang drückt, darf das ab diesem Anteil des Anstiegs, also kurz vor der Kuppe.
// Dazwischen, und für jeden, der vom Abhang her durchhält, macht Halten bergauf schwer und bremst zusätzlich
// (UPHILL_BRAKE je Bild). Die Anteile sind keine Zeiten, weil die Anstiege mit den Hügeln wachsen: eine feste
// Schonzeit deckte kleine Anstiege ganz ab, und dauerndes Halten wäre die schnellste Spielweise gewesen.
// AFTERGLOW: so viele Bilder bleibt man am Abhang nach dem Loslassen noch schwer (verzeiht frühes Loslassen).
// Im Kalender gelten die Werte unten; das Pinguin-Labor verstellt PHYSICS zum Ausprobieren.
export const DEFAULT_PHYSICS = Object.freeze({ G: 0.219, HEAVY: 3, DIVE: 6, DRAG: 0.002, MIN_SPEED: 2.6, MAX_SPEED: 34, SOFT_LANDING: 0.55, UPHILL_BRAKE: 0.2, GRACE: 0.59, EARLY: 0.51, AFTERGLOW: 12 });
export const PHYSICS = { ...DEFAULT_PHYSICS };

export function stepWings(s, hold, dt) {
  const { G, HEAVY, DRAG, MIN_SPEED, MAX_SPEED, SOFT_LANDING, UPHILL_BRAKE, GRACE, EARLY, AFTERGLOW, DIVE } = PHYSICS;
  const along = (x) => { const th = Math.atan(TERRAIN.d(x)); return [Math.cos(th), Math.sin(th)]; };
  // Nachlauf: Wer am Abhang etwas zu früh loslässt, bleibt noch kurz schwer, solange es bergab geht. Der Nachlauf
  // muss verdient sein: er ist höchstens halb so lang wie das Halten davor, höchstens AFTERGLOW Bilder.
  // Ein kurzer Tipp bekommt also fast nichts geschenkt, ein gehaltener Abhang verzeiht das frühe Loslassen.
  if (hold) { s.held = (s.held || 0) + dt; s.glow = Math.min(AFTERGLOW, s.held * 0.5); } else { s.held = 0; s.glow = Math.max(0, (s.glow || 0) - dt); }
  if (s.ground) {
    const [cx, sy] = along(s.x);
    // s.up ist, wie weit er den Anstieg haltend schon hinauf ist (0 = Senke, 1 = Kuppe); s.from, wo dieses Halten
    // den Anstieg betreten hat: begonnen am Anstieg selbst oder dort im Sturzflug gelandet (sonst 0: vom Abhang her).
    const climbed = sy < 0 ? TERRAIN.climbed(s.x) : 0;
    if (!hold || sy >= 0) s.from = 0; else if (!s.wasHoldingHere) s.from = climbed;
    s.wasHoldingHere = hold && sy < 0;
    s.up = hold ? climbed : 0;
    const forgiven = s.up <= GRACE || s.from >= EARLY; // spät losgelassen oder kurz vor der Kuppe früh gedrückt
    const pressing = hold || (s.glow > 0 && sy > 0);
    const heavy = pressing && (sy >= 0 || !forgiven);
    const g = (heavy ? HEAVY : 1) * G;
    // Wer hält, drückt den Pinguin an den Hang: er hebt dann nicht ab, auch nicht in der Schonfrist und auch
    // nicht schnell über eine Kuppe. Sonst höbe er ab, fiele in der Luft schwer sofort zurück und flatterte
    // Bild für Bild zwischen Boden und Luft (im ersten Protokoll von Hand waren das 30 von 57 „Flügen“).
    let speed = s.vx * cx + s.vy * sy;
    speed += g * sy * dt - DRAG * speed * dt;
    if (heavy && sy < 0) speed -= UPHILL_BRAKE * dt; // wer sich bergauf schwer macht, drückt sich in den Hang und bremst
    speed = Math.max(MIN_SPEED, Math.min(MAX_SPEED, speed));
    const vx = speed * cx, vy = speed * sy;
    const nx = s.x + vx * dt, ny = s.y + vy * dt + 0.5 * G * dt * dt;
    const gy = TERRAIN.h(nx);
    if (!hold && ny < gy - 0.03) { // losgelassen, und der Hang fällt schneller ab als die Wurfbahn: der Pinguin hebt ab
      Object.assign(s, { ground: false, x: nx, y: ny, vx, vy: vy + G * dt });
    } else {
      Object.assign(s, { x: nx, y: gy, vx, vy });
    }
  } else {
    // In der Luft wirkt nur die Schwerkraft, dieselbe wie am Boden: kein Auftrieb, kein Schub. Halten ist der Sturzflug.
    const g = (hold ? DIVE : 1) * G;
    s.vy += g * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const gy = TERRAIN.h(s.x);
    if (s.y >= gy) { // Landung: der Anteil längs des Hangs bleibt ganz, vom Rest die Hälfte. Ein Abhang ist trotzdem der beste Landeplatz.
      const [cx, sy] = along(s.x);
      const tangent = s.vx * cx + s.vy * sy;
      const speed = Math.max(MIN_SPEED, Math.min(MAX_SPEED, tangent + SOFT_LANDING * Math.max(0, Math.hypot(s.vx, s.vy) - Math.max(0, tangent))));
      Object.assign(s, { ground: true, y: gy, vx: speed * cx, vy: speed * sy, wasHoldingHere: false });
    }
  }
  return s;
}
export const newWings = () => ({ x: 40, y: TERRAIN.h(40), vx: 2, vy: 0, ground: true });

// ---------- Protokoll ----------
// Zeichnet eine Runde auf, damit sich nachvollziehen lässt, was beim Spielen von Hand passiert: jede Eingabe
// mit Zeitpunkt und Lage auf der Strecke, fünfmal pro Sekunde den Zustand, dazu Abheben, Landungen und die
// Bildrate des Geräts. Es enthält nur Spieldaten und die Angaben zum Browser, nichts Persönliches.
// Die letzten Runden liegen im Speicher dieses Geräts; verschickt wird nichts, man kopiert oder teilt sie selbst.
// Auswerten: node tools/pinguin-log.mjs <Datei>
const LOG_KEY = "adventskalender:pinguin-protokoll", LOG_RUNS = 3;
export function storedRuns() { try { return JSON.parse(localStorage.getItem(LOG_KEY) || "[]"); } catch { return []; } }
function storeRun(run) { try { localStorage.setItem(LOG_KEY, JSON.stringify([...storedRuns(), run].slice(-LOG_RUNS))); } catch { /* voller oder gesperrter Speicher: dann eben ohne */ } }
/** Das Protokoll als Text zum Kopieren: gepackt, wenn der Browser das kann, sonst als JSON. */
export async function logText(runs) {
  const json = JSON.stringify({ format: "pinguin-protokoll", v: 1, runs });
  if (typeof CompressionStream !== "function") return json;
  try {
    const packed = new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    let bin = "";
    for (let i = 0; i < packed.length; i += 8192) bin += String.fromCharCode(...packed.subarray(i, i + 8192));
    return `PINGU1:${btoa(bin)}`;
  } catch { return json; }
}

const W = 420, H = 300, PX = 70, FLOOR = 105; // PX: wo der Pinguin im Bild steht; FLOOR: so weit unter der Grundlinie der Senken liegt der untere Bildrand

export default function mount(root, ctx) {
  const target = Math.min(ctx.params.target || Infinity, COURSE.end - 40); // Strecke in Pixeln, höchstens bis zum Ende der Täler
  const seconds = ctx.params.seconds || 140;
  const canvas = h("canvas", { class: "game-canvas", width: W, height: H,
    style: { aspectRatio: `${W} / ${H}`, width: `min(100%, calc(52vh * ${W} / ${H}))`, maxWidth: "none", cursor: "pointer" } });
  const g = canvas.getContext("2d");
  const status = statusLine();
  let s, hold = false, left, raf = 0, last = 0, alive = true, won = false, over = false, started = false;
  let now = 0, tilt = 0, zoom = 0.55, pace = 9, ground0 = 0, flapPhase = 0, snow = [], valley = 0; // nur fürs Zeichnen; ground0: Grundlinie, der die Kamera folgt
  let rec = null; // das Protokoll der laufenden Runde

  const r1 = (v) => Math.round(v * 10) / 10;
  const clock = () => Math.round(performance.now() - rec.t0);
  function newRecord() {
    const box = canvas.getBoundingClientRect();
    rec = { t0: 0, ended: false, sampled: -1e9, data: {
      when: new Date().toISOString(), ua: navigator.userAgent, screen: [innerWidth, innerHeight, r1(devicePixelRatio || 1)], canvas: [Math.round(box.width), Math.round(box.height)],
      seconds, course: Math.round(COURSE.end), valleys: VALLEYS.map((v) => [v.hills, v.width, v.height, v.down]), patterns: VALLEYS.map((v) => v.pattern), physics: { ...PHYSICS },
      inputs: [], samples: [], events: [], frames: { n: 0, sum: 0, max: 0, over34: 0, over50: 0 }, end: null,
    } };
  }
  /** Eingabe festhalten: Zeit, 1 = gedrückt / 0 = losgelassen, Quelle, x, am Boden?, Steigung in Prozent, Tempo. */
  function logInput(down, source) {
    if (!rec || rec.ended) return;
    if (!rec.t0) { rec.t0 = performance.now(); const box = canvas.getBoundingClientRect(); rec.data.canvas = [Math.round(box.width), Math.round(box.height)]; } // erst jetzt steht das Spielfeld sicher im Fenster
    rec.data.inputs.push([clock(), down ? 1 : 0, source, Math.round(s.x), s.ground ? 1 : 0, Math.round(TERRAIN.d(s.x) * 100), r1(Math.hypot(s.vx, s.vy))]);
  }
  function logEvent(kind, ...values) { if (rec && rec.t0 && !rec.ended) rec.data.events.push([clock(), kind, ...values]); }
  let endRecord = function (result) {
    if (!rec || !rec.t0 || rec.ended) return;
    rec.ended = true;
    rec.data.end = { result, t: clock(), x: Math.round(s.x), left: r1(left) };
    storeRun(rec.data);
    ctx.onRun?.(rec.data); // das Pinguin-Labor wertet die Runde sofort aus
  };

  const meters = (px) => Math.round(px / 10);
  const say = () => status.set(`Strecke: ${meters(Math.min(s.x - 40, target))} / ${meters(target)} m · Zeit: ${Math.max(0, Math.ceil(left))} s`);
  function start() { s = newWings(); left = seconds; over = false; started = false; last = 0; snow = []; valley = 0; zoom = 0.55; pace = 9; ground0 = 0; say(); newRecord(); }
  function frame(t) {
    if (!alive) return;
    const raw = last ? t - last : 16.667;
    const ms = Math.min(40, raw);
    last = t;
    now = t;
    animate(ms / 16.667);
    if (!won && !over && started) {
      const wasGround = s.ground, speedBefore = Math.hypot(s.vx, s.vy), upBefore = s.up || 0;
      stepWings(s, hold, ms / 16.667);
      const nowIn = valleyAt(s.x);
      if (nowIn > valley) { valley = nowIn; ctx.toast?.(VALLEYS[valley].hint ? `${VALLEYS[valley].name}: ${VALLEYS[valley].hint}` : VALLEYS[valley].name, 2200); logEvent("tal", valley + 1); }
      // Protokoll: Bildrate, Abheben, Landen, Schonfrist überschritten, und fünfmal pro Sekunde der Zustand.
      const f = rec.data.frames; f.n++; f.sum += raw; f.max = Math.max(f.max, Math.round(raw)); if (raw > 34) f.over34++; if (raw > 50) f.over50++;
      if (wasGround && !s.ground) logEvent("ab", Math.round(s.x), r1(speedBefore), Math.round(TERRAIN.d(s.x) * 100));
      if (!wasGround && s.ground) logEvent("land", Math.round(s.x), r1(speedBefore), r1(Math.hypot(s.vx, s.vy)), Math.round(TERRAIN.d(s.x) * 100), hold ? 1 : 0);
      if (upBefore <= PHYSICS.GRACE && (s.up || 0) > PHYSICS.GRACE && !((s.from || 0) >= PHYSICS.EARLY)) logEvent("schwer", Math.round(s.x), r1(Math.hypot(s.vx, s.vy)));
      if (rec.t0 && clock() - rec.sampled >= 200) { rec.sampled = clock(); rec.data.samples.push([rec.sampled, Math.round(s.x), Math.round(s.y), r1(s.vx), r1(s.vy), s.ground ? 1 : 0, hold ? 1 : 0]); }
      if (s.ground && !wasGround) puff(9, 2.4); // Landung staubt
      else if (s.ground && Math.hypot(s.vx, s.vy) > 5 && Math.random() < 0.5) puff(1, 1.2);
      left -= ms / 1000;
      if (s.x - 40 >= target) { won = true; say(); endRecord("ziel"); ctx.win("Im Ziel, bevor es dunkel wird!"); }
      else if (left <= 0) {
        over = true;
        endRecord("dunkel");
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
    const rising = !s.ground && !hold && s.vy < 0;
    flapPhase += dt * (rising ? 0.42 : 0.07); // im Steigflug flattert er, sonst wippen die Flügel nur
    const want = s.ground ? Math.atan(TERRAIN.d(s.x)) : Math.atan2(s.vy, s.vx) * 0.85 + (hold ? 0.35 : -0.12);
    tilt += (want - tilt) * Math.min(1, 0.22 * dt);
    // Das Bild zoomt mit dem Tempo heraus, aber langsamer, als das Tempo wächst: so zieht die Landschaft bei
    // höherem Tempo auch im Bild schneller vorbei. Maßgeblich ist das Tempo der letzten Sekunden (pace), nicht
    // das Auf und Ab innerhalb eines Hügels, sonst pumpte der Zoom. Mindestens die Hälfte des nächsten Hügels
    // bleiben voraus zu sehen. In der Luft etwas weiter, und mit der Flughöhe so weit, dass Pinguin und Boden im Bild bleiben.
    pace += (Math.hypot(s.vx, s.vy) - pace) * Math.min(1, 0.012 * dt);
    const local = TERRAIN.width(s.x);
    const ahead = Math.min(0.62 * (10 / Math.max(7, pace)) ** 0.6, (W - PX) / (0.5 * local));
    ground0 += (TERRAIN.floor(s.x) - ground0) * Math.min(1, 0.06 * dt); // die Kamera folgt den Stufen der Strecke weich
    const wantZoom = Math.max(0.16, Math.min(s.ground ? ahead : ahead * 0.85, 0.7, (H - 50) / (FLOOR + ground0 - s.y + 64)));
    zoom += (wantZoom - zoom) * Math.min(1, 0.05 * dt);
    for (const p of snow) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.2 * dt; p.life -= 0.035 * dt; }
    snow = snow.filter((p) => p.life > 0);
  }
  const oval = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
  // Der Pinguin schrumpft beim Herauszoomen nur wenig mit, damit er gut zu sehen bleibt.
  const sprite = () => (0.5 + 0.7 * zoom) / zoom;
  // Tannen am Hang, immer an denselben Stellen: an ihnen sieht man, wie schnell es geht.
  const treeAt = (i) => i * 240 + 90 * Math.sin(i * 12.9898);
  /** Der Pinguin, Bauch nach unten, Schnabel nach vorn. Ursprung ist der Punkt, an dem der Bauch den Schnee berührt. */
  function penguin() {
    const flying = !s.ground && !hold;
    const tucked = hold && started;
    const beat = Math.sin(flapPhase);
    // Im Steigen flattert er (das trägt ihn nicht, es sieht nur so aus), im Sinken hält er die Flügel ausgebreitet still.
    const rising = flying && s.vy < 0;
    const wingAngle = tucked ? -0.3 : rising ? 0.25 + 1.0 * beat : flying ? 0.75 + 0.05 * beat : 0.1 + 0.12 * beat;
    const wing = (angle, colour, length) => {
      g.save(); g.translate(3, -15); g.rotate(angle); g.fillStyle = colour; oval(-length * 0.8, 0, length, 4.2); g.restore();
    };
    g.save();
    g.translate(s.x, s.y);
    g.scale(sprite(), sprite());
    g.rotate(tilt);
    wing(tucked ? -0.3 : rising ? 0.25 - 1.0 * beat : flying ? 0.55 : wingAngle, "#1b1530", flying ? 13 : 10); // der hintere Flügel schlägt gegenläufig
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
    for (let px = 0; px <= W + 6; px += 6) { const wx = s.x * 0.06 + px; g.lineTo(px, 172 - 34 * Math.sin(wx / 55) - 15 * Math.sin(wx / 22 + 2)); }
    g.lineTo(W, H); g.closePath(); g.fill();
    // Ab hier Weltkoordinaten: der Pinguin steht bei PX, der untere Bildrand liegt auf FLOOR.
    g.save();
    const bottom = FLOOR + ground0; // Welthöhe am unteren Bildrand
    g.translate(PX, H); g.scale(zoom, zoom); g.translate(-s.x, -bottom);
    const from = s.x - PX / zoom - 10, to = s.x + (W - PX) / zoom + 10;
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.fillStyle = "#000"; // volle Deckkraft für die Emoji
    g.font = `${Math.round(26 / zoom ** 0.8)}px serif`; // die Tannen schrumpfen beim Herauszoomen weniger stark als die Hügel
    for (let i = Math.floor((from - 80) / 240); treeAt(i) < to + 60; i++) { const tx = treeAt(i); if (tx > from - 60) { const deco = VALLEYS[valleyAt(tx)].deco; g.fillText(deco[Math.abs(i) % deco.length], tx, TERRAIN.h(tx) + 6 / zoom); } }
    g.fillStyle = "#fbe9f3";
    g.beginPath();
    const stepX = 3 / zoom; // alle drei Bildpixel ein Punkt, egal wie weit herausgezoomt ist
    const deep = bottom + 80 / zoom; // weit genug unter dem Bildrand, auch wenn die Strecke gerade Stufen hinabführt
    g.moveTo(from, deep);
    for (let wx = from; wx <= to; wx += stepX) g.lineTo(wx, TERRAIN.h(wx));
    g.lineTo(to, TERRAIN.h(to)); g.lineTo(to, deep);
    g.closePath();
    g.fill();
    const goalX = 40 + target;
    if (goalX > from - 200 && goalX < to + 200) { g.fillStyle = "#000"; g.font = `${Math.round(34 / zoom)}px serif`; g.fillText("🏁", goalX, TERRAIN.h(goalX) + 4); }
    const k = sprite();
    for (const p of snow) { g.fillStyle = `rgba(255,255,255,${Math.max(0, p.life) * 0.9})`; oval(p.x, p.y, 2.2 * k, 2.2 * k); }
    if (!s.ground) { // Schatten auf dem Schnee zeigt, wie hoch er fliegt
      const gy = TERRAIN.h(s.x), high = Math.min(1, (gy - s.y) / 420);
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

  // Die Quelle der Eingabe steht im Protokoll: c = Spielfeld, b = Knopf, k = Taste; u = losgelassen, x = vom Browser abgebrochen.
  const press = (e, source = "c") => { e?.preventDefault?.(); if (over || won) return; if (!hold) logInput(true, source); hold = true; started = true; };
  const release = (e, source = "u") => { if (hold) logInput(false, source); hold = false; };
  canvas.addEventListener("pointerdown", (e) => press(e, "c"));
  const btn = h("button", { class: "btn hold-btn wide", type: "button" }, "Halten = schwer machen");
  btn.addEventListener("pointerdown", (e) => press(e, "b"));
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
  const lifted = (e) => release(e, "u"), cancelled = (e) => release(e, "x");
  addEventListener("pointerup", lifted);
  addEventListener("pointercancel", cancelled);
  const down = (e) => { if (e.key === " " || e.key === "ArrowDown") { e.preventDefault(); if (!e.repeat) press(null, "k"); } };
  const up = (e) => { if (e.key === " " || e.key === "ArrowDown") release(e, "k"); };
  document.addEventListener("keydown", down);
  document.addEventListener("keyup", up);
  const hidden = () => { if (document.hidden) logEvent("weg"); };
  document.addEventListener("visibilitychange", hidden);
  ctx.cleanup(() => { endRecord("abgebrochen"); alive = false; cancelAnimationFrame(raf); removeEventListener("pointerup", lifted); removeEventListener("pointercancel", cancelled); document.removeEventListener("keydown", down); document.removeEventListener("keyup", up); document.removeEventListener("visibilitychange", hidden); });

  // Protokoll-Knöpfe, nur auf der Testseite: die letzten Runden kopieren oder als Datei teilen.
  // Der Text wird vorab gepackt, damit Kopieren und Teilen direkt im Tipp passieren (Safari verlangt das).
  let logReady = "", logCount = 0;
  const logBox = h("textarea", { class: "log-box", readOnly: true, hidden: true, rows: 4, "aria-label": "Protokoll" });
  async function prepareLog() { const runs = storedRuns(); logCount = runs.length; logReady = runs.length ? await logText(runs) : ""; }
  const noLog = () => ctx.toast?.("Noch keine Runde aufgezeichnet. Spiel erst eine Runde bis zum Ende.", 2600);
  async function copyLog() {
    if (!logReady) return noLog();
    try { await navigator.clipboard.writeText(logReady); ctx.toast?.(`Protokoll kopiert (${logCount} ${logCount === 1 ? "Runde" : "Runden"}). Jetzt im Chat einfügen.`, 2600); }
    catch { logBox.value = logReady; logBox.hidden = false; logBox.focus(); logBox.select(); ctx.toast?.("Kopieren ging nicht automatisch: Text im Feld markieren und kopieren.", 3200); }
  }
  async function shareLog() {
    if (!logReady) return noLog();
    const file = new File([logReady], "pinguin-protokoll.txt", { type: "text/plain" });
    try {
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: "Pinguin-Protokoll" });
    } catch (err) { if (err?.name === "AbortError") return; }
    const link = h("a", { href: URL.createObjectURL(file), download: file.name });
    document.body.append(link); link.click(); link.remove();
  }
  const logRow = ctx.debug ? h("div", { class: "log-row" },
    h("button", { class: "btn", type: "button", id: "logCopy", onClick: copyLog }, "Protokoll kopieren"),
    h("button", { class: "btn", type: "button", id: "logShare", onClick: shareLog }, "Als Datei teilen"),
  ) : null;
  const endAndPrepare = endRecord;
  endRecord = (result) => { endAndPrepare(result); prepareLog(); };
  prepareLog();

  // Für den automatischen Spieltest.
  root.__wings = { get state() { return s; }, get hold() { return hold; }, get started() { return started; }, get height() { return TERRAIN.h(s.x) - s.y; }, get valley() { return valleyAt(s.x); }, get left() { return left; }, get over() { return over; }, get view() { return { zoom, flapPhase, tilt }; }, slope: TERRAIN.d, setHold(v) { if (Boolean(v) !== hold) logInput(Boolean(v), "a"); hold = Boolean(v); started = true; }, get log() { return rec?.data; }, get logReady() { return logReady; } };

  start();
  root.append(...[h("div", { class: "canvas-wrap" }, canvas), status, h("div", { class: "dpad-wrap hold-row" }, btn), logRow, logRow ? logBox : null].filter(Boolean));
  raf = requestAnimationFrame(frame);
}
