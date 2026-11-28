import { h, shuffle, statusLine, sleep } from "../ui.js?v=428b541127";

const POOL = ["🎄", "⭐", "🎁", "🕯️", "⛄", "🔔", "🦌", "🍪"];

export default function mount(root, ctx) {
  const startLen = ctx.params.startLength || 3;
  const endLen = ctx.params.length || 5;
  const perSymbolMs = ctx.params.perSymbolMs || 1600;
  let len = startLen, seq, pos, alive = true, ticket = 0;
  ctx.cleanup(() => { alive = false; });
  const status = statusLine();
  const show = h("div", { class: "board", style: { maxWidth: "360px" } });
  const pool = h("div", { class: "board", style: { gridTemplateColumns: "repeat(4, 1fr)", maxWidth: "300px", marginTop: "14px" } });
  const round = async () => {
    const my = ++ticket;
    seq = shuffle(POOL).slice(0, len);
    pos = 0;
    pool.replaceChildren();
    show.style.gridTemplateColumns = `repeat(${len}, 1fr)`;
    show.replaceChildren(...seq.map((s) => h("div", { class: "cell" }, s)));
    let left = Math.ceil((len * perSymbolMs) / 1000);
    status.set(`Runde ${len - startLen + 1} von ${endLen - startLen + 1}: ${len} Symbole merken. Noch ${left} s`);
    while (left > 0 && alive && my === ticket) { await sleep(1000); left--; status.set(`Runde ${len - startLen + 1} von ${endLen - startLen + 1}: ${len} Symbole merken. Noch ${left} s`); }
    if (!alive || my !== ticket) return;
    show.replaceChildren(...seq.map(() => h("div", { class: "cell" }, "?")));
    status.set("Jetzt in derselben Reihenfolge antippen.");
    pool.replaceChildren(...shuffle(POOL).map((s) => h("button", { class: "cell", type: "button", onClick: () => tap(s) }, s)));
  };
  const tap = (s) => {
    if (!pool.children.length) return;
    if (s !== seq[pos]) {
      show.children[pos].textContent = seq[pos];
      show.children[pos].classList.add("bad");
      pool.replaceChildren();
      ctx.toast(`Das war ${seq[pos]}. Gleiche Länge noch einmal.`, 1600);
      setTimeout(round, 1200);
      return;
    }
    show.children[pos].textContent = s;
    show.children[pos].classList.add("good");
    pos++;
    if (pos < len) return;
    if (len >= endLen) return ctx.win("Reihenfolge gemerkt!");
    len++;
    pool.replaceChildren();
    status.set("Richtig! Nächste Runde wird länger.");
    setTimeout(round, 1200);
  };
  root.append(show, pool, status);
  round();
}
