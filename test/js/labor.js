// Pinguin-Labor: die Pinguinrutsche (Türchen 22) als eigene Seite zum Spielen, Messen und Verstellen.
// Nach jeder Runde steht die Auswertung samt Streckenbild da; die Regler ändern Physik und Strecke nur hier.
import mount, { PHYSICS, DEFAULT_PHYSICS, DEFAULT_VALLEYS, VALLEYS, COURSE, TERRAIN, setValleys, valleyAt, storedRuns, logText } from "./games/wings.js?v=9c6efd5217";
import { analyse, parseLog } from "./games/wings-log.js?v=9c6efd5217";
import { h } from "./ui.js?v=9c6efd5217";

const $ = (id) => document.getElementById(id);
const toastEl = $("toast");
let toastTimer = 0;
function toast(text, ms = 2000) { toastEl.textContent = text; toastEl.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("show"), ms); }

// ---------- Einstellungen ----------
const KEY = "adventskalender:pinguin-labor:6"; // die Nummer zählt mit jeder neuen Abstimmung hoch: früher gespeicherte Regler gelten dann nicht mehr
const BASE = { grace: Math.round(DEFAULT_PHYSICS.GRACE * 100), early: Math.round(DEFAULT_PHYSICS.EARLY * 100), glow: DEFAULT_PHYSICS.AFTERGLOW, dive: DEFAULT_PHYSICS.DIVE, heavy: DEFAULT_PHYSICS.HEAVY, drag: DEFAULT_PHYSICS.DRAG * 10000, gravity: DEFAULT_PHYSICS.G, brake: DEFAULT_PHYSICS.UPHILL_BRAKE, soft: DEFAULT_PHYSICS.SOFT_LANDING * 100, size: 100, grow: Math.round(100 * (DEFAULT_VALLEYS.at(-1).width / DEFAULT_VALLEYS[0].width) ** (5 / 4)), down: DEFAULT_VALLEYS[0].down * 100, steep: 100, hills: DEFAULT_VALLEYS[0].hills, seconds: 140 };
const KNOBS = [
  ["grace", "Schonstrecke am Anstieg", 0, 100, 5, (v) => `${v} %`, "Über diesen Anteil des Anstiegs darf man noch halten, ohne schwer zu werden. Mehr verzeiht spätes Loslassen; bei 100 % muss man nie loslassen."],
  ["early", "Frühes Drücken vor der Kuppe", 0, 100, 5, (v) => `ab ${v} % des Anstiegs`, "Wer hier oder weiter oben schon für den nächsten Abhang drückt, wird nicht gebremst. Kleiner verzeiht früheres Drücken."],
  ["glow", "Nachlauf am Abhang", 0, 40, 1, (v) => `${Math.round(v * 16.667)} ms`, "So lange bleibt man nach dem Loslassen am Abhang noch schwer. Mehr verzeiht frühes Loslassen."],
  ["dive", "Sturzflug (Halten in der Luft)", 2, 14, 0.2, (v) => `${v.toFixed(1)}-fach`, "Wie schnell er beim Drücken herunterkommt. Mehr lässt ihn genauer auf einem Abhang landen und bringt mehr Tempo."],
  ["heavy", "Schwer am Boden (Halten am Hang)", 1.5, 8, 0.1, (v) => `${v.toFixed(1)}-fach`, "Mehr gibt bergab mehr Schwung."],
  ["drag", "Reibung", 0, 100, 2, (v) => String(v), "Weniger lässt das Tempo von Hügel zu Hügel wachsen, mehr hält es im Zaum."],
  ["gravity", "Schwerkraft", 0.08, 0.3, 0.01, (v) => v.toFixed(2), "Weniger macht alles langsamer und die Flüge länger."],
  ["brake", "Bremse nach der Schonstrecke", 0, 0.6, 0.02, (v) => v.toFixed(2), "Wie stark es bremst, wenn man bergauf zu lange hält."],
  ["soft", "Weiche Landung", 0, 100, 5, (v) => `${v} %`, "So viel vom Schwung quer zum Hang bleibt bei der Landung erhalten."],
  ["size", "Hügelgröße am Start", 60, 240, 5, (v) => `${v} %`, "Breite und Höhe zusammen: größere Hügel geben mehr Zeit zum Halten und Loslassen."],
  ["grow", "Wachstum über die Strecke", 100, 400, 10, (v) => `auf das ${(v / 100).toFixed(1)}-Fache`, "Die Hügel wachsen Hügel für Hügel. Mit ihnen wächst der Schwung, den ein Abhang hergibt."],
  ["down", "Anteil des Abhangs am Hügel", 50, 85, 1, (v) => `${v} %`, "Bei 50 % sind Abhang und Anstieg gleich lang. Mehr macht das Zeitfenster zum Drücken breiter und den Absprung steiler."],
  ["steep", "Steilheit", 60, 140, 5, (v) => `${v} %`, "Nur die Höhe: steilere Hänge geben mehr Schwung, verlangen aber genaueres Timing."],
  ["hills", "Hügel je Tal", 3, 20, 1, (v) => String(v), "Länge der Strecke."],
  ["seconds", "Zeit bis es dunkel wird", 40, 180, 5, (v) => `${v} s`, ""],
];
let settings = { ...BASE };
try { settings = { ...BASE, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* dann eben die Kalender-Werte */ }

function applySettings() {
  Object.assign(PHYSICS, DEFAULT_PHYSICS, { GRACE: settings.grace / 100, EARLY: settings.early / 100, AFTERGLOW: settings.glow, HEAVY: settings.heavy, DIVE: settings.dive, DRAG: settings.drag / 10000, G: settings.gravity, UPHILL_BRAKE: settings.brake, SOFT_LANDING: settings.soft / 100 });
  const w0 = (DEFAULT_VALLEYS[0].width * settings.size) / 100, ratio = (DEFAULT_VALLEYS[0].height / DEFAULT_VALLEYS[0].width) * (settings.steep / 100);
  setValleys(DEFAULT_VALLEYS.map((v, k) => { const width = w0 * (settings.grow / 100) ** (k / 5); const shift = settings.down / 100 - DEFAULT_VALLEYS[0].down; // der Regler verschiebt auch die Abhang-Anteile, die ein Muster eigens setzt
    return { ...v, hills: settings.hills, width, height: width * ratio, down: v.down + shift, pattern: v.pattern && v.pattern.map(([fw, fh, down, drop]) => [fw, fh ?? fw, down == null ? undefined : down + shift, drop]) }; }));
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* egal */ }
}
function renderKnobs() {
  $("knobs").replaceChildren(...KNOBS.map(([key, label, min, max, step, format, hint]) => {
    const out = h("output", { class: settings[key] !== BASE[key] ? "changed" : "" }, format(settings[key]));
    const input = h("input", { type: "range", min, max, step, value: settings[key], id: `knob-${key}`, "aria-label": label });
    input.addEventListener("input", () => { settings[key] = Number(input.value); out.textContent = format(settings[key]); out.className = settings[key] !== BASE[key] ? "changed" : ""; });
    input.addEventListener("change", () => { applySettings(); restart(); toast(`${label}: ${format(settings[key])}. Runde neu gestartet.`); });
    return h("div", { class: "knob" }, h("label", { for: `knob-${key}` }, label), out, input, hint ? h("small", {}, hint) : null);
  }));
}
$("resetBtn").addEventListener("click", () => { settings = { ...BASE }; applySettings(); renderKnobs(); restart(); toast("Kalender-Werte eingestellt."); });

// ---------- Das Spiel ----------
const root = $("game");
let cleanups = [];
function restart() {
  for (const fn of cleanups.splice(0)) { try { fn(); } catch { /* egal */ } }
  root.replaceChildren();
  delete root.__wings;
  mount(root, {
    day: 22, params: { seconds: settings.seconds }, toast, debug: false,
    cleanup: (fn) => cleanups.push(fn),
    onRun: (run) => { if (run.end.result !== "abgebrochen" || run.inputs.length > 3) showRun(run, "Deine letzte Runde"); listRuns(); },
    win: async (msg) => { toast(`${msg} Gleich geht es von vorn los.`, 2200); setTimeout(restart, 2400); return true; },
    solve: async () => true,
  });
}
// Langes Halten soll auf dem iPhone keine Textauswahl starten (wie im Kalender).
root.addEventListener("touchstart", (e) => { if (e.target.closest("canvas, .hold-btn") && e.cancelable) e.preventDefault(); }, { passive: false });

// ---------- Messwerte während des Spiels ----------
const hud = $("hud");
const cell = (label) => { const b = h("b", {}, "–"), box = h("div", {}, b, h("span", {}, label)); hud.append(box); return { b, box }; };
const hudSpeed = cell("Tempo"), hudHold = cell("Halten"), hudWhere = cell("Lage"), hudFps = cell("Bilder/s");
const graceBar = h("div", { class: "bar", title: "Schonstrecke" }, h("i")); hudHold.box.append(graceBar);
const speedBar = h("div", { class: "bar" }, h("i")); hudSpeed.box.append(speedBar);
let frames = 0, fpsAt = performance.now();
(function tick() {
  frames++;
  const game = root.__wings;
  if (game?.state && frames % 4 === 0) {
    const s = game.state, speed = Math.hypot(s.vx, s.vy), d = TERRAIN.d(s.x);
    hudSpeed.b.textContent = speed.toFixed(1); speedBar.firstChild.style.width = `${Math.min(100, (speed / 20) * 100)}%`;
    hudHold.b.textContent = game.hold ? "ja" : "nein"; hudHold.box.classList.toggle("on", game.hold);
    hudWhere.b.textContent = !s.ground ? "Luft" : d > 0.06 ? "bergab" : d < -0.06 ? "bergauf" : "flach";
    const up = s.up || 0; graceBar.firstChild.style.width = `${PHYSICS.GRACE ? Math.min(100, (up / PHYSICS.GRACE) * 100) : up > 0 ? 100 : 0}%`; graceBar.classList.toggle("over", up > PHYSICS.GRACE);
  }
  const now = performance.now();
  if (now - fpsAt >= 1000) { hudFps.b.textContent = String(Math.round((frames * 1000) / (now - fpsAt))); frames = 0; fpsAt = now; }
  requestAnimationFrame(tick);
})();

// ---------- Auswertung ----------
/** Die zwei, drei wichtigsten Befunde in ganzen Sätzen. */
function takeaways(f) {
  const out = [];
  if (f.fps && f.fps < 50) out.push(`Das Gerät schafft nur ${Math.round(f.fps)} Bilder pro Sekunde. Das Spiel ruckelt, genaues Timing ist dann kaum möglich.`);
  if (f.flutter > 3) out.push(`${f.flutter}× ist der Pinguin nur für ein, zwei Bilder abgehoben und sofort wieder gelandet. Das ist ein Flattern im Spiel, kein Flug.`);
  if (f.cancels) out.push(`${f.cancels}× hat der Browser das Halten abgebrochen, obwohl der Finger noch lag. Das ist ein Fehler im Spiel, nicht bei dir.`);
  if (f.presses < 4) return [...out, "Zu wenige Eingaben für eine Aussage über das Timing."];
  const late = (ms) => (ms > 60 ? `${Math.round(ms)} ms zu spät` : ms < -60 ? `${Math.round(-ms)} ms zu früh` : "fast genau richtig");
  out.push(`Gedrückt hast du im Mittel ${late(f.pressMedian)} (gemessen an der Kuppe), losgelassen ${late(f.releaseMedian)} (gemessen an der Senke).`);
  if (f.downhillHeld != null) out.push(`Bergab am Boden hast du ${f.downhillHeld} % der Zeit gehalten${f.downhillHeld < 60 ? ": da bleibt viel Schwung liegen" : ""}, bergauf ${f.uphillHeld ?? 0} %${(f.uphillHeld ?? 0) > 35 ? ": das kostet Tempo" : ""}.`);
  if (f.heavy) out.push(`${f.heavy}× hast du am Anstieg zu lange gehalten (über ${f.grace} hinaus); ab da bremst er.`);
  if (f.shortHolds > 3) out.push(`${f.shortHolds}× hast du nur kurz getippt (unter 150 ms). Tippen bringt hier nichts, es zählt das Halten über den ganzen Abhang.`);
  if (f.landings > 3 && f.keptMedian < 65) out.push(`Die Landungen kosten viel: im Mittel bleiben ${Math.round(f.keptMedian)} % des Tempos.`);
  if (f.crawl > 20) out.push(`${f.crawl} % der Zeit ist der Pinguin gekrochen.`);
  return out;
}
let shown = null;
function showRun(run, title) {
  shown = run;
  const { facts, lines } = analyse(run);
  const changed = Object.keys(DEFAULT_PHYSICS).filter((k) => run.physics[k] !== DEFAULT_PHYSICS[k]);
  $("reportTitle").textContent = `${title} · ${new Date(run.when).toLocaleTimeString("de-DE")}`;
  const canvas = h("canvas", { id: "chart" });
  $("report").replaceChildren(...[
    h("ul", { class: "takeaways" }, ...takeaways(facts).map((t) => h("li", {}, t))),
    h("div", { class: "chart-scroll" }, canvas),
    h("div", { class: "legend-row" },
      h("span", {}, h("i", { style: { background: "#fbe9f3" } }), "Schnee"), h("span", {}, h("i", { style: { background: "#e9b260" } }), "Abhang"),
      h("span", {}, h("i", { style: { background: "#fff" } }), "Flugbahn"), h("span", {}, h("i", { style: { background: "#5fbf8a" } }), "gehalten über Abhang"),
      h("span", {}, h("i", { style: { background: "#e06a5a" } }), "gehalten über Anstieg"), h("span", {}, h("i", { style: { background: "#8fd0ff" } }), "Tempo"), h("span", {}, "✕ am Anstieg zu lange gehalten · ▼ harte Landung")),
    h("dl", { class: "facts" }, ...lines.flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])),
    changed.length ? h("p", { class: "note" }, `Verstellt gegenüber dem Kalender: ${changed.map((k) => `${k} ${run.physics[k]}`).join(", ")}.`) : null,
  ].filter(Boolean));
  drawChart(canvas, run);
  for (const b of $("runs").children) b.classList.toggle("current", b.run === run);
}
/** Streckenbild einer Runde: Profil, Flugbahn, wo gehalten wurde, Tempo. Ein Bildpixel sind zwölf Streckenpixel. */
function drawChart(canvas, run) {
  const keep = VALLEYS;
  setValleys(run.valleys.map(([hills, width, height, down], k) => ({ hills, width, height, down, pattern: run.patterns?.[k] || null })));
  try {
    const SCALE = 12, W = Math.ceil((COURSE.end + 200) / SCALE), H = 250, dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    const g = canvas.getContext("2d"); g.scale(dpr, dpr);
    const lowest = Math.min(...COURSE.points.map((p) => p.y)), deepest = Math.max(...COURSE.points.filter((p) => p.x <= COURSE.end + 300).map((p) => p.y)) + 12, top = 14, ground = 118, flightTop = Math.min(lowest - 60, ...run.samples.map((s) => s[2]));
    const X = (x) => x / SCALE, Y = (y) => top + ((ground - top) * (y - flightTop)) / (deepest - flightTop); // der höchste Punkt der Runde liegt oben, die tiefste Senke auf der Grundlinie
    g.fillStyle = "#2a1232"; g.fillRect(0, 0, W, H);
    COURSE.starts.forEach((x, i) => { g.strokeStyle = "rgba(255,255,255,0.25)"; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), H); g.stroke(); g.setLineDash([]); g.fillStyle = "rgba(255,255,255,0.7)"; g.font = "11px system-ui, sans-serif"; g.fillText(`Tal ${i + 1}`, X(Math.max(0, x)) + 4, 12); });
    g.fillStyle = "#fbe9f3"; g.beginPath(); g.moveTo(0, ground + 8);
    for (let px = 0; px <= W; px++) g.lineTo(px, Y(TERRAIN.h(px * SCALE)));
    g.lineTo(W, ground + 8); g.closePath(); g.fill();
    g.strokeStyle = "#e9b260"; g.lineWidth = 2; g.beginPath(); let pen = false;
    for (let px = 0; px <= W; px++) { const x = px * SCALE; if (TERRAIN.d(x) > 0.06) { if (pen) g.lineTo(px, Y(TERRAIN.h(x))); else g.moveTo(px, Y(TERRAIN.h(x))); pen = true; } else pen = false; }
    g.stroke();
    g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.beginPath(); run.samples.forEach(([, x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke();
    // Wo gehalten wurde: grün über Abhang, rot über Anstieg
    const ins = run.inputs, endX = run.end?.x ?? run.samples.at(-1)?.[1] ?? 0;
    for (let i = 0; i < ins.length; i++) {
      if (ins[i][1] !== 1) continue;
      const from = ins[i][3], to = ins[i + 1] ? ins[i + 1][3] : endX;
      for (let x = from; x < to; x += SCALE / 2) { g.fillStyle = TERRAIN.d(x) > 0 ? "#5fbf8a" : "#e06a5a"; g.fillRect(X(x), 146, 1, 14); }
    }
    g.fillStyle = "rgba(255,255,255,0.75)"; g.font = "10px system-ui, sans-serif"; g.fillText("gehalten", 4, 142);
    for (const e of run.events) {
      if (e[1] === "schwer") { g.fillStyle = "#ffd0c8"; g.font = "bold 11px system-ui, sans-serif"; g.fillText("✕", X(e[2]) - 3, 172); }
      if (e[1] === "land" && e[4] < e[3] * 0.6) { g.fillStyle = "#ff9a8a"; g.font = "10px system-ui, sans-serif"; g.fillText("▼", X(e[2]) - 4, Y(TERRAIN.h(e[2])) - 4); }
    }
    // Tempo unten
    const base = H - 8, peak = 192, max = Math.max(16, ...run.samples.map((s) => Math.hypot(s[3], s[4])));
    g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = 1; for (const v of [5, 10, 15]) { const y = base - ((base - peak) * v) / max; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.fillStyle = "rgba(255,255,255,0.5)"; g.font = "9px system-ui, sans-serif"; g.fillText(String(v), 2, y - 2); }
    g.strokeStyle = "#8fd0ff"; g.lineWidth = 1.6; g.beginPath(); run.samples.forEach(([, x, , vx, vy], i) => { const y = base - ((base - peak) * Math.hypot(vx, vy)) / max; if (i) g.lineTo(X(x), y); else g.moveTo(X(x), y); }); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.75)"; g.font = "10px system-ui, sans-serif"; g.fillText("Tempo", 4, peak - 4);
  } finally { setValleys(keep); }
}
function listRuns(extra = []) {
  const runs = [...storedRuns(), ...extra];
  $("runs").replaceChildren(...runs.map((run, i) => {
    const label = `${i + 1}: ${{ ziel: "Ziel", dunkel: "dunkel", abgebrochen: "abgebrochen" }[run.end?.result] || "?"} ${run.end ? (run.end.t / 1000).toFixed(0) + " s" : ""}`;
    const b = h("button", { class: `btn${run === shown ? " current" : ""}`, type: "button", onClick: () => showRun(run, `Runde ${i + 1}`) }, label);
    b.run = run; return b;
  }));
}

// ---------- Protokoll weitergeben und einlesen ----------
let ready = "";
async function prepare() { const runs = storedRuns(); ready = runs.length ? await logText(runs) : ""; }
const none = () => toast("Noch keine Runde aufgezeichnet.", 2400);
$("copyBtn").addEventListener("click", async () => {
  if (!ready) return none();
  try { await navigator.clipboard.writeText(ready); toast("Protokoll kopiert. Jetzt im Chat einfügen.", 2600); }
  catch { $("pasteBox").value = ready; $("pasteBox").focus(); $("pasteBox").select(); toast("Kopieren ging nicht automatisch: der Text steht im Feld, dort markieren und kopieren.", 3400); }
});
$("shareBtn").addEventListener("click", async () => {
  if (!ready) return none();
  const file = new File([ready], "pinguin-protokoll.txt", { type: "text/plain" });
  try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: "Pinguin-Protokoll" }); } catch (err) { if (err?.name === "AbortError") return; }
  const link = h("a", { href: URL.createObjectURL(file), download: file.name }); document.body.append(link); link.click(); link.remove();
});
$("pasteBtn").addEventListener("click", async () => {
  try {
    const runs = await parseLog($("pasteBox").value);
    if (!runs.length) return toast("Das Protokoll enthält keine Runde.");
    listRuns(runs); showRun(runs.at(-1), `Eingefügtes Protokoll, Runde ${runs.length} von ${runs.length}`);
    $("reportCard").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) { toast(`Das ließ sich nicht lesen: ${err.message}`, 3200); }
});
const afterRun = () => { prepare(); };
window.__labor = { get shown() { return shown; }, get settings() { return settings; }, get ready() { return ready; }, valleyAt };

applySettings();
renderKnobs();
restart();
listRuns();
prepare();
setInterval(afterRun, 3000); // das gepackte Protokoll aktuell halten, damit Kopieren ohne Wartezeit im Tipp passiert
