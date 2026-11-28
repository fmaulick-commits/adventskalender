import { h, shuffle, statusLine } from "../ui.js?v=428b541127";

const SYMBOLS = ["🎄", "⭐", "🎁", "🕯️", "⛄", "🔔", "🦌", "🍪"];

export default function mount(root, ctx) {
  const cards = shuffle([...SYMBOLS, ...SYMBOLS]);
  const status = statusLine("Paare: 0 / 8 · Züge: 0");
  let open = [];
  let done = 0;
  let moves = 0;
  let lock = false;
  const board = h("div", { class: "board memory", style: { gridTemplateColumns: "repeat(4, 1fr)" } });
  cards.forEach((sym, i) => {
    // Das Symbol sitzt in einem eigenen Element und ist verdeckt per visibility unsichtbar:
    // color: transparent reicht nicht, weil Emoji auf iOS farbige Glyphen sind, die die Textfarbe ignorieren.
    const face = h("span", { class: "face", "aria-hidden": "true" }, sym);
    const cell = h("button", { class: "cell", type: "button", "aria-label": "Karte" }, face);
    cell.addEventListener("click", () => {
      if (lock || cell.classList.contains("up") || cell.classList.contains("done")) return;
      cell.classList.add("up");
      open.push([i, cell]);
      if (open.length < 2) return;
      moves++;
      const [[a, ca], [b, cb]] = open;
      open = [];
      if (cards[a] === cards[b]) {
        ca.classList.add("done");
        cb.classList.add("done");
        done++;
        status.set(`Paare: ${done} / 8 · Züge: ${moves}`);
        if (done === SYMBOLS.length) ctx.win("Alle Paare gefunden!");
      } else {
        lock = true;
        status.set(`Paare: ${done} / 8 · Züge: ${moves}`);
        setTimeout(() => {
          ca.classList.remove("up");
          cb.classList.remove("up");
          lock = false;
        }, 750);
      }
    });
    board.append(cell);
  });
  root.append(board, status);
}
