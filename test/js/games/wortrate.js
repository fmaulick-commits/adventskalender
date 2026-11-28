import { h, statusLine, pick } from "../ui.js?v=eb71335f4c";

// Wortrate (nach Art von Wordle): ein Wort mit fünf Buchstaben, sechs Versuche.
// Grün: richtiger Buchstabe am richtigen Platz. Gelb: kommt vor, aber woanders.
const ROWS = ["QWERTZUIOP", "ASDFGHJKL", "↵YXCVBNM⌫"];

/** Bewertung wie im Original: doppelte Buchstaben zählen nur so oft, wie sie im Wort vorkommen. */
export function score(guess, answer) {
  const marks = Array(5).fill("no");
  const rest = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) marks[i] = "ok";
    else rest[answer[i]] = (rest[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (marks[i] === "ok" || !rest[guess[i]]) continue;
    marks[i] = "near";
    rest[guess[i]]--;
  }
  return marks;
}

export default function mount(root, ctx) {
  const words = ctx.params.words || ["STERN"];
  let answer, row, cur, locked;
  const status = statusLine();
  const grid = h("div", { class: "wd-grid" });
  const keyboard = h("div", { class: "wd-keys" });
  const keyEls = new Map();
  const rank = { no: 1, near: 2, ok: 3 };

  function start() {
    answer = pick(words);
    row = 0; cur = ""; locked = false;
    grid.replaceChildren(...Array.from({ length: 6 }, () => h("div", { class: "wd-row" }, ...Array.from({ length: 5 }, () => h("span", { class: "wd-tile" })))));
    for (const el of keyEls.values()) el.className = el.className.replace(/ (ok|near|no)\b/g, "");
    status.set("Tipp ein Wort mit fünf Buchstaben und drück ↵.");
  }
  function paintCurrent() {
    [...grid.children[row].children].forEach((tile, i) => { tile.textContent = cur[i] || ""; tile.classList.toggle("filled", Boolean(cur[i])); });
  }
  function press(k) {
    if (locked) return;
    if (k === "↵") return submit();
    if (k === "⌫") cur = cur.slice(0, -1);
    else if (/^[A-Z]$/.test(k) && cur.length < 5) cur += k;
    paintCurrent();
  }
  function submit() {
    if (cur.length < 5) return status.set("Das Wort braucht fünf Buchstaben.");
    const marks = score(cur, answer);
    [...grid.children[row].children].forEach((tile, i) => tile.classList.add(marks[i]));
    for (let i = 0; i < 5; i++) {
      const el = keyEls.get(cur[i]);
      const have = ["ok", "near", "no"].find((c) => el.classList.contains(c));
      if (!have || rank[marks[i]] > rank[have]) { if (have) el.classList.remove(have); el.classList.add(marks[i]); }
    }
    if (cur === answer) { locked = true; return ctx.win("Wort erraten!"); }
    row++;
    cur = "";
    if (row === 6) {
      locked = true;
      status.set(`Das Wort war ${answer}. Gleich kommt ein neues.`);
      return setTimeout(start, 2200);
    }
    status.set(`Versuch ${row + 1} von 6`);
  }
  for (const line of ROWS) {
    keyboard.append(h("div", { class: "wd-keyrow" }, ...line.split("").map((k) => {
      const el = h("button", { class: `wd-key${k === "↵" || k === "⌫" ? " wide" : ""}`, type: "button", "aria-label": k === "↵" ? "Eingabe" : k === "⌫" ? "Löschen" : k, onClick: () => press(k) }, k);
      keyEls.set(k, el);
      return el;
    })));
  }
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Enter") { e.preventDefault(); press("↵"); }
    else if (e.key === "Backspace") { e.preventDefault(); press("⌫"); }
    else if (/^[a-zA-Z]$/.test(e.key)) press(e.key.toUpperCase());
  };
  document.addEventListener("keydown", onKey);
  ctx.cleanup(() => document.removeEventListener("keydown", onKey));

  // Für den automatischen Spieltest.
  root.__word = { get answer() { return answer; } };

  start();
  root.append(grid, status, keyboard,
    h("p", { class: "hint wd-legend" }, h("span", { class: "wd-dot ok" }), " richtig ", h("span", { class: "wd-dot near" }), " anderer Platz ", h("span", { class: "wd-dot no" }), " kommt nicht vor"));
}
