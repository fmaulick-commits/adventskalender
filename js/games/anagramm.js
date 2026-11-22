import { h, normalizeJoin } from "./_typed.js";

export default function mount(root, ctx) {
  const items = ctx.params.items || [];
  const inputs = items.map(() => h("input", { class: "input", type: "text", autocomplete: "off", autocapitalize: "off" }));
  const form = h("form", { onSubmit: (e) => { e.preventDefault(); ctx.solve(normalizeJoin(inputs.map((i) => i.value))); } },
    h("ol", { class: "field-list" }, ...items.map((it, i) =>
      h("li", {}, h("label", {}, h("span", { style: { fontFamily: "monospace", fontSize: "1.2rem", marginRight: "8px" } }, it.s), h("span", { class: "hint" }, it.hint)), inputs[i]),
    )),
    h("div", { class: "row" }, h("button", { class: "btn btn-primary", type: "submit" }, "Prüfen")),
  );
  root.append(form);
  inputs[0]?.focus();
}
