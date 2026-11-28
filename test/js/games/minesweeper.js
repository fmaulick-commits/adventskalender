import { h, statusLine } from "../ui.js?v=eb71335f4c";

export default function mount(root, ctx) {
  const N = ctx.params.size || 7, M = ctx.params.mines || 7;
  let mines, open, flags, started, over, flagMode = false;
  const status = statusLine();
  const board = h("div", { class: "board", style: { gridTemplateColumns: `repeat(${N}, 1fr)`, maxWidth: "360px", gap: "3px" } });
  const idx = (x, y) => y * N + x;
  const around = (i) => {
    const x = i % N, y = Math.floor(i / N), out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < N && ny < N) out.push(idx(nx, ny));
    }
    return out;
  };
  const place = (safe) => {
    const forbidden = new Set([safe, ...around(safe)]);
    mines = new Set();
    while (mines.size < M) {
      const i = Math.floor(Math.random() * N * N);
      if (!forbidden.has(i)) mines.add(i);
    }
  };
  const reveal = (i) => {
    if (open.has(i) || flags.has(i)) return;
    open.add(i);
    if (mines.has(i)) return;
    if (around(i).filter((k) => mines.has(k)).length === 0) around(i).forEach(reveal);
  };
  const render = () => {
    board.replaceChildren(...Array.from({ length: N * N }, (_, i) => {
      let text = "", cls = "cell dark";
      if (open.has(i)) {
        cls = "cell";
        if (mines.has(i)) { text = "🏔️"; cls += " bad"; } else {
          const n = around(i).filter((k) => mines.has(k)).length;
          text = n || "";
        }
      } else if (flags.has(i)) text = "🚩";
      const b = h("button", { class: cls, type: "button", style: { fontSize: "clamp(0.9rem, 4vw, 1.2rem)" }, onClick: () => tap(i), onContextMenu: (e) => { e.preventDefault(); toggleFlag(i); } }, text);
      return b;
    }));
    status.set(over ? "Lawine! Neues Feld mit dem nächsten Tipp." : `Lawinen: ${M} · Flaggen: ${flags.size}${flagMode ? " · Flaggen-Modus" : ""}`);
  };
  const toggleFlag = (i) => {
    if (over || open.has(i)) return;
    flags.has(i) ? flags.delete(i) : flags.add(i);
    render();
  };
  const tap = (i) => {
    if (over) return start();
    if (flagMode) return toggleFlag(i);
    if (!started) { place(i); started = true; }
    if (flags.has(i)) return;
    reveal(i);
    if (mines.has(i)) { over = true; mines.forEach((m) => open.add(m)); return render(); }
    render();
    if (open.size === N * N - M) ctx.win("Alle sicheren Felder frei!");
  };
  const start = () => { mines = new Set(); open = new Set(); flags = new Set(); started = false; over = false; render(); };
  const flagBtn = h("button", { class: "btn", type: "button", "aria-pressed": "false", onClick: () => { flagMode = !flagMode; flagBtn.setAttribute("aria-pressed", String(flagMode)); flagBtn.textContent = flagMode ? "🚩 Flaggen-Modus an" : "🚩 Flaggen setzen"; render(); } }, "🚩 Flaggen setzen");
  start();
  root.append(board, h("div", { class: "row" }, flagBtn, h("span", { class: "hint" }, "Rechtsklick setzt ebenfalls eine Flagge.")), status);
}
