import { h, shuffle, statusLine } from "../ui.js?v=428b541127";

export default function mount(root, ctx) {
  const all = ctx.params.questions || [];
  let order, i;
  const status = statusLine();
  const qEl = h("p", { style: { fontWeight: 600, fontSize: "1.05rem" } });
  const opts = h("div", { class: "options" });
  const start = () => { order = shuffle(all); i = 0; show(); };
  const show = () => {
    const q = order[i];
    status.set(`Frage ${i + 1} von ${order.length}`);
    qEl.textContent = q.q;
    const answers = shuffle(q.a.map((text, k) => ({ text, ok: k === q.c })));
    opts.replaceChildren(...answers.map((a) => h("button", { class: "btn", type: "button", onClick: () => pickAnswer(a.ok) }, a.text)));
  };
  const pickAnswer = (ok) => {
    if (!ok) {
      ctx.toast("Leider falsch. Noch einmal von vorn.", 1800);
      return setTimeout(start, 600);
    }
    i++;
    if (i >= order.length) return ctx.win("Alle Fragen richtig!");
    show();
  };
  start();
  root.append(status, qEl, opts);
}
