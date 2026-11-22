import { h, shuffle, statusLine } from "../ui.js";

export default function mount(root, ctx) {
  const all = ctx.params.riddles || [];
  let order, i;
  const status = statusLine();
  const emoji = h("p", { class: "word-display", style: { letterSpacing: "0.1em" } });
  const opts = h("div", { class: "options" });
  const start = () => { order = shuffle(all); i = 0; show(); };
  const show = () => {
    const r = order[i];
    status.set(`Lied ${i + 1} von ${order.length}`);
    emoji.textContent = r.e;
    opts.replaceChildren(...shuffle(r.a.map((text, k) => ({ text, ok: k === r.c }))).map((a) => h("button", { class: "btn", type: "button", onClick: () => choose(a.ok) }, a.text)));
  };
  const choose = (ok) => {
    if (!ok) { ctx.toast("Leider nicht. Von vorn.", 1600); return setTimeout(start, 600); }
    i++;
    if (i >= order.length) return ctx.win("Alle Lieder erkannt!");
    show();
  };
  start();
  root.append(status, emoji, opts);
}
