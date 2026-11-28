import { CONFIG } from "./config.js?v=22ba283dd5";
import { DAYS } from "./days.js?v=22ba283dd5";
import { decryptBytes, freeCode } from "./crypto.js?v=22ba283dd5";
import { h, mulberry32, shuffle, sleep } from "./ui.js?v=22ba283dd5";

// Die Testseite liegt auf derselben Adresse wie der echte Kalender und teilt sich
// darum dessen Browser-Speicher: eigener Schlüssel, sonst wären nach einem Test
// im echten Kalender schon Türchen offen.
const STORAGE_KEY = `adventskalender:${CONFIG.year}${CONFIG.testMode ? ":test" : ""}`;
const grid = document.getElementById("calendar");
const modal = document.getElementById("modal");
const modalBody = document.getElementById("modalBody");
const modalTitle = document.getElementById("modalTitle");
const toastEl = document.getElementById("toast");
const countdownEl = document.getElementById("countdown");
if (typeof modal.showModal !== "function") {
  modal.classList.add("no-dialog");
  modal.showModal = () => modal.setAttribute("open", "");
  modal.close = () => {
    if (!modal.hasAttribute("open")) return;
    modal.removeAttribute("open");
    modal.dispatchEvent(new Event("close"));
  };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") modal.close(); });
}

let manifest = {};
let today = null; // { y, m, d }
let clockOffset = 0; // Serverzeit minus Gerätezeit in ms; die Geräteuhr allein ist nicht vertrauenswürdig
const now = () => new Date(Date.now() + clockOffset);
let preview = false;
let cleanups = [];
const imageUrls = new Map();

// ---------- Fortschritt ----------
// seen[Tag]: das erste Bild wurde angesehen. opened[Tag] = Code: das Spiel ist
// gewonnen, das zweite Bild gehört dazu.
function loadState() {
  let st;
  try { st = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { st = null; }
  return { seen: {}, opened: {}, ...(st || {}) };
}
function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* privater Modus: dann merkt sich der Browser nichts */ }
}
const state = loadState();

// ---------- Zeit ----------
async function serverNow() {
  try {
    const res = await fetch(location.href, { method: "HEAD", cache: "no-store" });
    const d = res.headers.get("date");
    if (d && !Number.isNaN(Date.parse(d))) return new Date(d);
  } catch { /* file:// oder offline */ }
  return new Date();
}
function dateParts(date) {
  const parts = new Intl.DateTimeFormat("de-DE", { timeZone: CONFIG.timeZone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date);
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return { y: get("year"), m: get("month"), d: get("day") };
}
function isUnlocked(day) {
  if (preview) return true;
  if (!today) return false;
  if (today.y > CONFIG.year) return true;
  if (today.y < CONFIG.year) return false;
  return today.m === 12 && today.d >= day;
}
/** Mitternacht des n. Dezember in der Kalender-Zeitzone, als Zeitpunkt. */
function unlockInstant(n) {
  const guess = Date.UTC(CONFIG.year, 11, n);
  const p = new Intl.DateTimeFormat("en-US", { timeZone: CONFIG.timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(guess));
  const g = (t) => Number(p.find((x) => x.type === t).value);
  const asIfUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"));
  return new Date(guess - (asIfUtc - guess)); // Zonenversatz abziehen
}
function nextUnlockDay() {
  for (let n = 1; n <= 24; n++) if (!isUnlocked(n)) return n;
  return null;
}
function renderCountdown() {
  // Datum mit der korrigierten Uhr nachführen: um Mitternacht geht das neue Türchen ohne Neuladen auf.
  const fresh = dateParts(now());
  if (today && (fresh.y !== today.y || fresh.m !== today.m || fresh.d !== today.d)) {
    today = fresh;
    renderCalendar();
  }
  const n = nextUnlockDay();
  if (!n || preview) {
    countdownEl.textContent = CONFIG.testMode ? "Testseite: alle Türchen frei" : preview ? "Vorschau: alle Türchen frei" : "Alle Türchen sind frei";
    return;
  }
  const ms = Math.max(0, unlockInstant(n) - now());
  const dd = Math.floor(ms / 864e5), hh = Math.floor((ms % 864e5) / 36e5), mm = Math.floor((ms % 36e5) / 6e4);
  countdownEl.textContent = `Türchen ${n} öffnet in ${dd > 0 ? dd + " Tag" + (dd === 1 ? " " : "en ") : ""}${hh} Std ${mm} Min`;
}

// ---------- Toast ----------
let toastTimer;
export function toast(msg, ms = 2600) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), ms);
}

// ---------- Bilder ----------
// Wo die Bilder liegen, sagt die Konfiguration. Browser halten ältere Dateien
// aber einige Minuten im Zwischenspeicher; trifft dann ein neues Skript auf eine
// alte Konfiguration (oder umgekehrt), zeigt der Pfad ins Leere und es gäbe gar
// keine Bilder. Darum werden die möglichen Orte der Reihe nach probiert.
let imagesBase = CONFIG.imagesBase || "images/";
async function loadManifest() {
  const candidates = [...new Set([CONFIG.imagesBase, CONFIG.testMode ? "../images/" : null, "images/", "../images/"].filter(Boolean))];
  for (const base of candidates) {
    try {
      const res = await fetch(`${base}manifest.json`, { cache: "no-store" });
      if (!res.ok) continue;
      const data = await res.json();
      imagesBase = base;
      return data;
    } catch { /* nächsten Ort probieren */ }
  }
  throw new Error("kein Bildverzeichnis gefunden");
}
// Jedes Türchen hat zwei Bilder. "a" ist frei, sobald das Datum erreicht ist,
// "b" gibt es erst nach dem gewonnenen Spiel (sein Schlüssel ist die Lösung).
function partOf(day, part) {
  const e = manifest[String(day)];
  if (!e) return null;
  if (e[part]) return e[part];
  return part === "b" && e.file ? e : null; // altes Format: ein Bild je Türchen, hinter dem Spiel
}
/** Bildtyp am Inhalt erkennen statt dem Verzeichnis zu glauben: Ein SVG, das als JPEG ausgegeben wird, bleibt leer. */
function sniffMime(buffer) {
  const b = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 256));
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) return "image/webp";
  const head = new TextDecoder().decode(b).trimStart().toLowerCase();
  if (head.startsWith("<svg") || head.startsWith("<?xml")) return "image/svg+xml";
  return "";
}
/** Liefert eine Object-URL oder null bei falschem Code. */
async function unlockImage(day, part, code) {
  const key = `${day}${part}`;
  if (imageUrls.has(key)) return imageUrls.get(key);
  const entry = partOf(day, part);
  if (!entry) throw new Error(`Kein Bild ${part} für Tag ${day} in images/manifest.json`);
  // Die Adresse trägt die Version der Datei (?v=…). Ändert sich ein Bild, ändert sich
  // die Adresse, und kein Browser kann mehr eine ältere Datei gleichen Namens aus
  // seinem Speicher liefern. Vorher hieß es hier "force-cache": Wer die Seite mit
  // Platzhaltern getestet hatte, bekam nach dem Einspielen der Fotos weiter die
  // alten Dateien, und das Bild blieb leer.
  const res = await fetch(`${imagesBase}${entry.file}${entry.v ? `?v=${entry.v}` : ""}`, entry.v ? {} : { cache: "no-cache" });
  if (!res.ok) throw new Error(`Bild ${entry.file} fehlt`);
  let plain;
  try {
    plain = await decryptBytes(await res.arrayBuffer(), code, CONFIG.year, day);
  } catch {
    return null;
  }
  const url = URL.createObjectURL(new Blob([plain], { type: sniffMime(plain) || entry.mime }));
  imageUrls.set(key, url);
  return url;
}
const firstImage = (day) => (partOf(day, "a") ? unlockImage(day, "a", freeCode(day)) : Promise.resolve(null));

// ---------- Kalender ----------
function doorEl(entry) {
  const unlocked = isUnlocked(entry.day);
  const complete = Boolean(state.opened[entry.day]);
  const seen = complete || Boolean(state.seen[entry.day]);
  const door = h(
    "button",
    {
      class: `door${unlocked ? " unlocked" : " locked"}${seen ? " opened" : ""}${complete ? " complete" : ""}${seen && !complete && partOf(entry.day, "b") ? " pending" : ""}`,
      type: "button",
      dataset: { day: entry.day },
      "aria-label": `Türchen ${entry.day}${complete ? ", beide Bilder offen" : seen ? ", erstes Bild offen, Spiel noch offen" : unlocked ? ", bereit" : ", noch geschlossen"}`,
      onClick: () => onDoorClick(entry, door),
    },
    h("span", { class: "door-face" }, h("span", { class: "door-number" }, entry.day)),
    h("span", { class: "door-inside", dataset: { day: entry.day } }),
  );
  return door;
}
/**
 * Alle Türchen sollen ohne Scrollen sichtbar sein, egal wie groß oder wie geformt
 * der Bildschirm ist. Für jede Aufteilung der 24 Türchen (4 Spalten hochkant bis
 * 12 Spalten auf einem flachen Querformat) wird die größte Türgröße berechnet,
 * die in Breite UND Höhe passt; die Aufteilung mit den größten Türchen gewinnt.
 */
function fitCalendar() {
  const count = grid.childElementCount || DAYS.length;
  const viewW = document.documentElement.clientWidth;
  const viewH = window.innerHeight;
  const top = grid.getBoundingClientRect().top + window.scrollY;
  const availW = viewW - 24; // etwas Rand links und rechts
  const availH = viewH - top - 10;
  let best = null;
  for (let cols = 2; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    if (cols * rows !== count && cols < count) continue; // nur volle Reihen
    for (const gap of [14, 10, 8, 6, 4]) {
      const size = Math.floor(Math.min((availW - (cols - 1) * gap) / cols, (availH - (rows - 1) * gap) / rows));
      if (gap > size * 0.2 && gap > 4) continue; // Abstand soll zur Türgröße passen
      if (!best || size > best.size) best = { cols, size, gap };
      break;
    }
  }
  if (!best) return;
  const size = Math.max(24, Math.min(best.size, 168));
  grid.style.setProperty("--cols", best.cols);
  grid.style.setProperty("--door", `${size}px`);
  grid.style.setProperty("--gap", `${best.gap}px`);
}
addEventListener("resize", fitCalendar);
addEventListener("orientationchange", fitCalendar);
if (typeof ResizeObserver === "function") new ResizeObserver(fitCalendar).observe(document.querySelector(".site-head"));

function renderCalendar() {
  grid.replaceChildren();
  const order = shuffle(DAYS, mulberry32(CONFIG.year * 7919));
  for (const entry of order) grid.append(doorEl(entry));
  const days = new Set([...Object.keys(state.seen), ...Object.keys(state.opened)].map(Number));
  for (const day of days) if (isUnlocked(day)) showThumb(day);
  fitCalendar();
}
async function showThumb(day) {
  const door = grid.querySelector(`[data-day="${day}"]`);
  if (!door) return;
  const code = state.opened[day];
  const url = (await firstImage(day).catch(() => null)) || (code ? await unlockImage(day, "b", code).catch(() => null) : null);
  if (!url) return;
  door.querySelector(".door-inside").style.backgroundImage = `url("${url}")`;
  door.classList.add("opened");
  door.classList.toggle("complete", Boolean(code));
  // Geöffnet, aber das Spiel noch nicht gewonnen: das Türchen zeigt, dass hier noch ein Bild wartet.
  door.classList.toggle("pending", !code && Boolean(partOf(day, "b")));
}

async function onDoorClick(entry, door) {
  if (!isUnlocked(entry.day)) {
    door.classList.remove("shake");
    void door.offsetWidth;
    door.classList.add("shake");
    toast(`Türchen ${entry.day} öffnet erst am ${entry.day}. Dezember.`);
    return;
  }
  openModal(entry, () => renderDoor(entry));
}

/** Zeigt, was hinter dem Türchen gerade zu sehen ist: beide Bilder, das erste mit Einladung zum Spiel, oder das Spiel. */
async function renderDoor(entry) {
  const day = entry.day;
  const a = await firstImage(day).catch(() => null);
  const code = state.opened[day];
  const hasSecond = Boolean(partOf(day, "b"));
  const b = code && hasSecond ? await unlockImage(day, "b", code).catch(() => null) : null;
  if (a && !state.seen[day]) {
    state.seen[day] = true;
    saveState(state);
    showThumb(day);
  }
  if (b || (a && !hasSecond)) return revealView(entry, a, b, false);
  if (a) return firstView(entry, a);
  return gameView(entry); // kein freies Bild vorhanden: direkt zum Spiel
}

// ---------- Modal ----------
function openModal(entry, render) {
  runCleanups();
  modalTitle.textContent = `${entry.day}. Dezember`;
  modalBody.replaceChildren(h("p", { class: "muted" }, "Lädt …"));
  modal.showModal();
  render();
}
function runCleanups() {
  for (const fn of cleanups.splice(0)) {
    try { fn(); } catch { /* egal */ }
  }
}
modal.addEventListener("close", () => {
  modal.classList.remove("photo-view");
  setHelp(null);
  runCleanups();
  modalBody.replaceChildren();
});
document.getElementById("modalClose").addEventListener("click", () => modal.close());

// Anleitung hinter dem Fragezeichen im Fensterkopf: Spiele mit langer Erklärung legen sie dort ab.
const helpBtn = document.getElementById("modalHelp");
let helpPanel = null;
function setHelp(panel) {
  helpPanel = panel;
  helpBtn.hidden = !panel;
  helpBtn.setAttribute("aria-expanded", "false");
}
function toggleHelp(show = helpPanel?.hidden) {
  if (!helpPanel) return;
  helpPanel.hidden = !show;
  helpBtn.setAttribute("aria-expanded", String(Boolean(show)));
  if (show) modalBody.scrollTop = 0;
}
helpBtn.addEventListener("click", () => toggleHelp());
modal.addEventListener("click", (e) => {
  if (e.target === modal) modal.close();
});

let viewToken = 0; // zählt die Ansichten, damit ein doppelt angetippter Spielstart nur ein Spiel startet
async function gameView(entry, { replay = false } = {}) {
  const token = ++viewToken;
  runCleanups(); // ein noch laufendes Spiel samt seiner Tastatur-Lauscher beenden
  modal.classList.remove("photo-view");
  setHelp(null);
  let mod;
  try {
    mod = await import(`./games/${entry.game}.js?v=22ba283dd5`);
    if (token !== viewToken) return;
  } catch (err) {
    console.error(err);
    modalBody.replaceChildren(h("p", { class: "error" }, `Das Spiel "${entry.game}" konnte nicht geladen werden.`));
    return;
  }
  const root = h("div", { class: "game", dataset: { game: entry.game } });
  modalTitle.textContent = `${entry.day}. Dezember · ${entry.title}`;
  // Beim erneuten Spielen führt ein Knopf zurück zu den Bildern, ohne dass man gewinnen muss.
  const back = replay ? h("button", { class: "link-btn", type: "button", id: "backToPhotos", onClick: () => { runCleanups(); renderDoor(entry); } }, "← Zurück zu den Bildern") : null;
  // Mit `helpIcon` steht im Fenster nur ein kurzer Satz; die ganze Erklärung klappt über das Fragezeichen auf.
  const panel = entry.helpIcon ? h("div", { class: "help-panel", id: "helpPanel", hidden: true }, h("p", { class: "intro" }, entry.intro)) : null;
  const closeHelp = h("button", { class: "btn", type: "button", onClick: () => toggleHelp(false) }, "Anleitung schließen");
  if (panel) panel.append(closeHelp);
  const intro = panel ? [panel, h("p", { class: "intro" }, entry.short || "Die Anleitung steckt hinter dem Fragezeichen oben.")] : [h("p", { class: "intro" }, entry.intro)];
  modalBody.replaceChildren(...[back, ...intro, root].filter(Boolean));
  modalBody.scrollTop = 0;
  if (panel) setHelp(panel);
  let busy = false;
  const ctx = {
    day: entry.day,
    params: entry.params || {},
    code: entry.code,
    toast,
    cleanup: (fn) => cleanups.push(fn),
    /** Testseite oder Vorschau: Spiele dürfen Hilfen zur Fehlersuche zeigen, etwa ein Protokoll. */
    debug: preview || new URLSearchParams(location.search).has("protokoll"),
    /** Legt Erklärungen des Spiels in die Anleitung hinter dem Fragezeichen. Ohne `helpIcon` gibt es sie nicht. */
    help: panel ? (...nodes) => closeHelp.before(...nodes) : null,
    /** Versucht, mit `code` das zweite Bild zu entschlüsseln. true = geschafft. */
    solve: async (code) => {
      if (busy) return false;
      busy = true;
      root.classList.add("busy");
      try {
        const url = await unlockImage(entry.day, "b", code);
        if (!url) {
          toast("Das war leider nicht richtig. Versuch es noch einmal.");
          return false;
        }
        state.opened[entry.day] = code;
        saveState(state);
        showThumb(entry.day);
        runCleanups();
        await sleep(300);
        revealView(entry, await firstImage(entry.day).catch(() => null), url, true);
        return true;
      } catch (err) {
        console.error(err);
        toast("Das Bild konnte nicht geladen werden.");
        return false;
      } finally {
        busy = false;
        root.classList.remove("busy");
      }
    },
    /** Für Spiele, die man gewinnt: Erfolg melden, dann das zweite Bild öffnen. */
    win: async (msg = "Geschafft!") => {
      toast(msg, 1500);
      await sleep(700);
      return ctx.solve(entry.code);
    },
  };
  // Auf dem iPhone startet langes Halten sonst die Textauswahl. Die Spiele hören auf Zeiger-Ereignisse, die davon unberührt bleiben.
  root.addEventListener("touchstart", (e) => { if (e.target.closest("canvas, .hold-btn") && e.cancelable) e.preventDefault(); }, { passive: false });
  try {
    mod.default(root, ctx);
    keepBoardAbovePad(root);
  } catch (err) {
    console.error(err);
    root.replaceChildren(h("p", { class: "error" }, "Das Spiel ist abgestürzt. Bitte Türchen noch einmal öffnen."));
  }
}

/** Richtungsspiele: liegt das Spielfeld unter dem festgehefteten Steuerkreuz, so scrollen, dass es darüber steht. */
function keepBoardAbovePad(root) {
  const pad = root.querySelector(".dpad-wrap");
  const board = root.querySelector(".board, canvas, .maze");
  if (!pad || !board) return;
  requestAnimationFrame(() => {
    if (board.getBoundingClientRect().bottom <= pad.getBoundingClientRect().top) return;
    const top = board.getBoundingClientRect().top - modalBody.getBoundingClientRect().top + modalBody.scrollTop - 10;
    modalBody.scrollTo({ top, behavior: "smooth" });
  });
}

const picture = (url, alt, caption) => h("figure", { class: "reveal" }, h("img", { src: url, alt }), caption ? h("figcaption", {}, caption) : null);

/** Das freie Bild des Tages, daneben oder darunter die Einladung zum Spiel um das zweite. */
function firstView(entry, a) {
  viewToken++;
  setHelp(null);
  modalTitle.textContent = `${entry.day}. Dezember`;
  modal.classList.add("photo-view");
  modalBody.replaceChildren(
    h("div", { class: "photos one split" },
      picture(a, `Erstes Bild hinter Türchen ${entry.day}`),
      h("div", { class: "side" },
        h("div", { class: "second-teaser" },
          h("p", {}, h("strong", {}, "Da wartet noch ein zweites Bild. "), `Gewinne „${entry.title}“, dann gehört es dir.`),
          h("button", { class: "btn btn-primary", type: "button", id: "playBtn", onClick: () => gameView(entry) }, "Spiel starten"),
        ),
        h("button", { class: "btn", type: "button", onClick: () => modal.close() }, "Später spielen"),
      ),
    ),
  );
  modalBody.scrollTop = 0;
}

/** Beide Bilder. Direkt nach dem Sieg steht das gewonnene Bild vorn. Das Spiel lässt sich jederzeit noch einmal spielen. */
function revealView(entry, a, b, fresh) {
  viewToken++;
  setHelp(null);
  modalTitle.textContent = `${entry.day}. Dezember`;
  modal.classList.add("photo-view");
  const first = a ? picture(a, `Erstes Bild hinter Türchen ${entry.day}`, b ? "Bild 1" : null) : null;
  const second = b ? picture(b, `Zweites Bild hinter Türchen ${entry.day}`, fresh ? "Gewonnen! Dein zweites Bild" : "Bild 2") : null;
  const pics = [fresh ? second : first, fresh ? first : second].filter(Boolean);
  modalBody.replaceChildren(
    h("div", { class: `photos ${pics.length === 2 ? "two" : "one"}` }, ...pics),
    h("div", { class: "row center photo-actions" },
      b ? h("button", { class: "btn", type: "button", id: "replayBtn", onClick: () => gameView(entry, { replay: true }) }, `Spiel des Tages noch einmal spielen`) : null,
      h("button", { class: "btn btn-primary", type: "button", onClick: () => modal.close() }, "Schließen"),
    ),
  );
  modalBody.scrollTop = 0;
  if (fresh) burstSnow();
}

function burstSnow() {
  const box = h("div", { class: "burst" });
  for (let i = 0; i < 24; i++) {
    const f = h("span", {}, ["❄", "✦", "★"][i % 3]);
    f.style.setProperty("--x", `${(Math.random() * 2 - 1) * 240}px`);
    f.style.setProperty("--y", `${-80 - Math.random() * 260}px`);
    f.style.setProperty("--d", `${0.9 + Math.random() * 0.8}s`);
    box.append(f);
  }
  modalBody.append(box);
  setTimeout(() => box.remove(), 2000);
}

// ---------- Schnee ----------
function startSnow() {
  const canvas = document.getElementById("snow");
  const ctx = canvas.getContext("2d");
  let flakes = [];
  const resize = () => {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const n = Math.min(140, Math.floor((innerWidth * innerHeight) / 9000));
    flakes = Array.from({ length: n }, () => ({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: 1 + Math.random() * 2.2, s: 0.4 + Math.random() * 0.9, w: Math.random() * Math.PI * 2 }));
  };
  resize();
  addEventListener("resize", resize);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const tick = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(255,236,246,0.9)";
    for (const f of flakes) {
      f.y += f.s;
      f.w += 0.01;
      f.x += Math.sin(f.w) * 0.3;
      if (f.y > canvas.height) { f.y = -5; f.x = Math.random() * canvas.width; }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(tick);
  };
  tick();
}

// ---------- Start ----------
async function main() {
  document.getElementById("title").textContent = CONFIG.title;
  document.getElementById("subtitle").textContent = CONFIG.subtitle;
  document.title = CONFIG.title;
  preview = CONFIG.testMode || (Boolean(CONFIG.previewParam) && new URLSearchParams(location.search).has(CONFIG.previewParam));
  if (CONFIG.testMode) {
    const reset = h("button", { class: "btn", type: "button", id: "resetTest", onClick: () => {
      try { localStorage.removeItem(STORAGE_KEY); } catch { /* egal */ }
      location.reload();
    } }, "Test zurücksetzen: alle Türchen wieder schließen");
    document.querySelector(".site-foot").append(h("p", {}, reset), h("p", {}, h("a", { href: "pinguin.html", id: "labLink", style: { color: "var(--gold-2)" } }, "🐧 Pinguin-Labor: Türchen 22 allein spielen, messen und verstellen")));
  }
  startSnow();
  try {
    manifest = await loadManifest();
  } catch {
    toast("images/manifest.json fehlt. Erst tools/encrypt.mjs ausführen.", 6000);
  }
  const server = await serverNow();
  clockOffset = server.getTime() - Date.now();
  today = dateParts(server);
  renderCalendar();
  renderCountdown();
  setInterval(renderCountdown, 30000);
}
main();
