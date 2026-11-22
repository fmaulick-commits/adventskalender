import { CONFIG } from "./config.js";
import { DAYS } from "./days.js";
import { decryptBytes } from "./crypto.js";
import { h, mulberry32, shuffle, sleep } from "./ui.js";

const STORAGE_KEY = `adventskalender:${CONFIG.year}`;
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
function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { opened: {} };
  } catch {
    return { opened: {} };
  }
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
    countdownEl.textContent = preview ? "Vorschau: alle Türchen frei" : "Alle Türchen sind frei";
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
async function fetchEncrypted(day) {
  const entry = manifest[String(day)];
  if (!entry) throw new Error(`Kein Bild für Tag ${day} in images/manifest.json`);
  const res = await fetch(`images/${entry.file}`, { cache: "force-cache" });
  if (!res.ok) throw new Error(`Bild ${entry.file} fehlt`);
  return { bytes: await res.arrayBuffer(), mime: entry.mime };
}
/** Liefert eine Object-URL oder null bei falschem Code. */
async function unlockImage(day, code) {
  if (imageUrls.has(day)) return imageUrls.get(day);
  const { bytes, mime } = await fetchEncrypted(day);
  let plain;
  try {
    plain = await decryptBytes(bytes, code, CONFIG.year, day);
  } catch {
    return null;
  }
  const url = URL.createObjectURL(new Blob([plain], { type: mime }));
  imageUrls.set(day, url);
  return url;
}

// ---------- Kalender ----------
function doorEl(entry) {
  const unlocked = isUnlocked(entry.day);
  const opened = Boolean(state.opened[entry.day]);
  const door = h(
    "button",
    {
      class: `door${unlocked ? " unlocked" : " locked"}${opened ? " opened" : ""}`,
      type: "button",
      dataset: { day: entry.day },
      "aria-label": `Türchen ${entry.day}${opened ? ", geöffnet" : unlocked ? ", bereit" : ", noch geschlossen"}`,
      onClick: () => onDoorClick(entry, door),
    },
    h("span", { class: "door-face" }, h("span", { class: "door-number" }, entry.day)),
    h("span", { class: "door-inside", dataset: { day: entry.day } }),
  );
  return door;
}
function renderCalendar() {
  grid.replaceChildren();
  const order = shuffle(DAYS, mulberry32(CONFIG.year * 7919));
  for (const entry of order) grid.append(doorEl(entry));
  for (const [day, code] of Object.entries(state.opened)) showThumb(Number(day), code);
}
async function showThumb(day, code) {
  const door = grid.querySelector(`[data-day="${day}"]`);
  if (!door) return;
  const url = await unlockImage(day, code).catch(() => null);
  if (!url) return;
  door.querySelector(".door-inside").style.backgroundImage = `url("${url}")`;
  door.classList.add("opened");
}

async function onDoorClick(entry, door) {
  if (!isUnlocked(entry.day)) {
    door.classList.remove("shake");
    void door.offsetWidth;
    door.classList.add("shake");
    toast(`Türchen ${entry.day} öffnet erst am ${entry.day}. Dezember.`);
    return;
  }
  const code = state.opened[entry.day];
  if (code) {
    const url = await unlockImage(entry.day, code).catch(() => null);
    if (url) return openModal(entry, () => revealView(entry, url));
  }
  openModal(entry, () => gameView(entry));
}

// ---------- Modal ----------
function openModal(entry, render) {
  runCleanups();
  modalTitle.textContent = `${entry.day}. Dezember · ${entry.title}`;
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
  runCleanups();
  modalBody.replaceChildren();
});
document.getElementById("modalClose").addEventListener("click", () => modal.close());
modal.addEventListener("click", (e) => {
  if (e.target === modal) modal.close();
});

async function gameView(entry) {
  let mod;
  try {
    mod = await import(`./games/${entry.game}.js`);
  } catch (err) {
    console.error(err);
    modalBody.replaceChildren(h("p", { class: "error" }, `Das Spiel "${entry.game}" konnte nicht geladen werden.`));
    return;
  }
  const root = h("div", { class: "game", dataset: { game: entry.game } });
  modalBody.replaceChildren(h("p", { class: "intro" }, entry.intro), root);
  let busy = false;
  const ctx = {
    day: entry.day,
    params: entry.params || {},
    code: entry.code,
    toast,
    cleanup: (fn) => cleanups.push(fn),
    /** Versucht, mit `code` das Bild zu entschlüsseln. true = geschafft. */
    solve: async (code) => {
      if (busy) return false;
      busy = true;
      root.classList.add("busy");
      try {
        const url = await unlockImage(entry.day, code);
        if (!url) {
          toast("Das war leider nicht richtig. Versuch es noch einmal.");
          return false;
        }
        state.opened[entry.day] = code;
        saveState(state);
        showThumb(entry.day, code);
        runCleanups();
        await sleep(300);
        revealView(entry, url);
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
    /** Für Spiele, die man gewinnt: Erfolg melden, dann Bild öffnen. */
    win: async (msg = "Geschafft!") => {
      toast(msg, 1500);
      await sleep(700);
      return ctx.solve(entry.code);
    },
  };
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

function revealView(entry, url) {
  modalBody.replaceChildren(
    h("figure", { class: "reveal" },
      h("img", { src: url, alt: `Bild hinter Türchen ${entry.day}` }),
      h("figcaption", {}, `Türchen ${entry.day} ist offen. Schöne Adventszeit!`),
    ),
    h("div", { class: "row" }, h("button", { class: "btn btn-primary", type: "button", onClick: () => modal.close() }, "Schließen")),
  );
  burstSnow();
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
  preview = Boolean(CONFIG.previewParam) && new URLSearchParams(location.search).has(CONFIG.previewParam);
  startSnow();
  try {
    manifest = await (await fetch("images/manifest.json", { cache: "no-store" })).json();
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
