// Kleine DOM-Helfer, damit die Spiele ohne Framework auskommen.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k === "dataset") Object.assign(el.dataset, v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "value" || k === "checked" || k === "disabled" || k === "readOnly") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "dataset") Object.assign(el.dataset, v);
    else el.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const randInt = (n, rnd = Math.random) => Math.floor(rnd() * n);
export const pick = (arr, rnd = Math.random) => arr[randInt(arr.length, rnd)];

/** Deterministischer Zufall (für stabile Türchen-Anordnung). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Zeile mit Status-Text, die Spiele aktualisieren. */
export function statusLine(text = "") {
  const el = h("p", { class: "status", "aria-live": "polite" }, text);
  el.set = (t) => {
    el.textContent = t;
    return el;
  };
  return el;
}

/** Eingabefeld + Prüfen-Knopf; ruft onSubmit(value). */
export function answerForm(onSubmit, { placeholder = "Lösung", button = "Prüfen", inputMode = "text" } = {}) {
  const input = h("input", { class: "input", type: "text", placeholder, inputmode: inputMode, autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
  const form = h(
    "form",
    {
      class: "answer-form",
      onSubmit: (e) => {
        e.preventDefault();
        if (input.value.trim()) onSubmit(input.value);
      },
    },
    input,
    h("button", { class: "btn btn-primary", type: "submit" }, button),
  );
  form.input = input;
  return form;
}

/**
 * Steuerkreuz für Richtungsspiele: Pfeiltasten, Wischen auf `swipeTarget`, Knöpfe.
 * Knöpfe reagieren schon beim Berühren und das Wischen schon während der Bewegung,
 * nicht erst beim Loslassen: bei schnellen Spielen zählt jede Zehntelsekunde.
 * `wide` gibt große Knöpfe über die ganze Breite (links und rechts außen, hoch und runter in der Mitte).
 */
export function directionPad(onDir, { ctx, swipeTarget, wide = false } = {}) {
  const btn = (dir, label) => {
    const b = h("button", { class: `btn dpad-btn dpad-${dir}`, type: "button", "aria-label": dir }, label);
    let byPointer = false;
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); byPointer = true; setTimeout(() => { byPointer = false; }, 700); onDir(dir); });
    b.addEventListener("click", () => { if (byPointer) { byPointer = false; return; } onDir(dir); }); // Tastatur und Hilfstechnik
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    return b;
  };
  const pad = h(
    "div",
    { class: "dpad-wrap" },
    wide
      ? h("div", { class: "dpad wide" }, btn("left", "◀"), btn("up", "▲"), btn("down", "▼"), btn("right", "▶"))
      : h(
        "div",
        { class: "dpad" },
        h("span"), btn("up", "▲"), h("span"),
        btn("left", "◀"), h("span", { class: "dpad-center" }), btn("right", "▶"),
        h("span"), btn("down", "▼"), h("span"),
      ),
  );
  const keys = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };
  const onKey = (e) => {
    const dir = keys[e.key];
    if (!dir) return;
    e.preventDefault();
    onDir(dir);
  };
  document.addEventListener("keydown", onKey);
  ctx?.cleanup(() => document.removeEventListener("keydown", onKey));
  if (swipeTarget) {
    let start = null;
    const check = (touch) => {
      if (!start) return;
      const dx = touch.clientX - start[0], dy = touch.clientY - start[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      start = null; // ein Wisch zählt einmal
      onDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
    };
    swipeTarget.addEventListener("touchstart", (e) => { start = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
    swipeTarget.addEventListener("touchmove", (e) => { e.preventDefault(); check(e.touches[0]); }, { passive: false });
    swipeTarget.addEventListener("touchend", (e) => { check(e.changedTouches[0]); start = null; }, { passive: true });
  }
  return pad;
}

/**
 * Malt ein Emoji auf eine Spiel-Leinwand, mittig um (x, y). Das Emoji wird einmal ohne Drehung und mit
 * einfarbiger Füllung auf ein eigenes kleines Bild gezeichnet und danach nur noch als Bild verwendet.
 * Safari auf dem iPhone malt Emoji sonst als einfarbige Schatten, sobald beim Zeichnen ein Farbverlauf
 * als Füllung eingestellt ist; gedreht oder halb durchsichtig werden sie so überall gleich.
 */
const sprites = new Map();
export function drawEmoji(g, ch, x, y, size) {
  const key = `${ch}|${size}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    const sharp = 3, box = Math.ceil(size * 1.5);
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = box * sharp;
    const c = sprite.getContext("2d");
    c.fillStyle = "#000";
    c.font = `${size * sharp}px serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(ch, (box * sharp) / 2, (box * sharp) / 2 + size * sharp * 0.05);
    sprite.box = box;
    sprites.set(key, sprite);
  }
  g.drawImage(sprite, x - sprite.box / 2, y - sprite.box / 2, sprite.box, sprite.box);
}

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
