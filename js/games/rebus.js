import { h, normalizeJoin } from "./_typed.js";

export default function mount(root, ctx) {
  const items = ctx.params.rebus || [];
  const inputs = items.map(() => h("input", { class: "input", type: "text", autocomplete: "off", autocapitalize: "off" }));
  const form = h("form", { onSubmit: (e) => { e.preventDefault(); ctx.solve(normalizeJoin(inputs.map((i) => i.value))); } },
    h("ol", { class: "field-list" }, ...items.map((r, i) =>
      h("li", {}, h("label", {}, h("span", { style: { fontSize: "1.6rem", marginRight: "8px" } }, r.e), h("span", { class: "hint" }, r.hint)), inputs[i]),
    )),
    h("div", { class: "row" }, h("button", { class: "btn btn-primary", type: "submit" }, "Prüfen")),
  );
  root.append(form);
  inputs[0]?.focus();
}
