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

/** Steuerkreuz für Richtungsspiele: Pfeiltasten, Wischen auf `swipeTarget`, Tasten. */
export function directionPad(onDir, { ctx, swipeTarget } = {}) {
  const btn = (dir, label) => h("button", { class: "btn dpad-btn", type: "button", "aria-label": dir, onClick: () => onDir(dir) }, label);
  const pad = h(
    "div",
    { class: "dpad-wrap" },
    h(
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
    swipeTarget.addEventListener("touchstart", (e) => { start = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
    swipeTarget.addEventListener("touchend", (e) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start[0];
      const dy = e.changedTouches[0].clientY - start[1];
      start = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      onDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
    }, { passive: true });
    swipeTarget.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  }
  return pad;
}

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
