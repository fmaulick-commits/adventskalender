import { h, statusLine, shuffle } from "../ui.js";

export default function mount(root, ctx) {
  let items;
  do items = shuffle(ctx.params.items || []);
  while (items.every((it, i) => i === 0 || items[i - 1].value <= it.value));
  const status = statusLine();
  const list = h("ol", { class: "sort-list" });
  const render = () => {
    list.replaceChildren(
      ...items.map((it, i) =>
        h("li", {},
          h("span", {}, it.label),
          h("button", { class: "btn", type: "button", "aria-label": "nach oben", disabled: i === 0, onClick: () => swap(i, i - 1) }, "▲"),
          h("button", { class: "btn", type: "button", "aria-label": "nach unten", disabled: i === items.length - 1, onClick: () => swap(i, i + 1) }, "▼"),
        ),
      ),
    );
  };
  const swap = (a, b) => { [items[a], items[b]] = [items[b], items[a]]; render(); status.set(""); };
  const check = () => {
    const ok = items.every((it, i) => i === 0 || items[i - 1].value <= it.value);
    if (ok) return ctx.win("Richtig sortiert!");
    // Grün, was schon am richtigen Platz steht; der Rest bleibt offen.
    const sorted = items.slice().sort((a, b) => a.value - b.value);
    let right = 0;
    [...list.children].forEach((li, i) => {
      const good = items[i] === sorted[i];
      li.classList.toggle("good", good);
      if (good) right++;
    });
    status.set(`${right} von ${items.length} stehen richtig (grün). Die anderen noch verschieben.`);
  };
  render();
  root.append(list, h("div", { class: "row" }, h("button", { class: "btn btn-primary", type: "button", onClick: check }, "Prüfen")), status);
}
