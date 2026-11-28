import { h, answerForm } from "../ui.js?v=428b541127";

export default function mount(root, ctx) {
  const clues = ctx.params.clues || [];
  const form = answerForm((v) => ctx.solve(v.replace(/\D/g, "")), { placeholder: "4 Ziffern", button: "Öffnen", inputMode: "numeric" });
  form.input.maxLength = 4;
  root.append(
    h("ol", { class: "clues" }, ...clues.map((c) => h("li", {}, c))),
    form,
    h("p", { class: "hint" }, "Bei falschem Code bleibt das Schloss zu. So oft probieren, wie du magst."),
  );
  form.input.focus();
}
