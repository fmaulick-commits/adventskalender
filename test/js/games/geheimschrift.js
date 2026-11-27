import { h, answerForm } from "../ui.js";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export default function mount(root, ctx) {
  const shift = ctx.params.shift ?? 3;
  const cipher = ctx.params.cipher || "";
  const plainOf = (c) => ALPHABET[(ALPHABET.indexOf(c) - shift + 26) % 26];
  const form = answerForm((v) => ctx.solve(v), { placeholder: "Entschlüsseltes Wort", button: "Prüfen" });
  // Das Geheimwort als Kacheln; Antippen hebt die Spalte in der Tabelle hervor.
  const tiles = cipher.split("").map((c) =>
    h("button", { class: "cell dark cipher-tile", type: "button", "aria-label": `Geheimbuchstabe ${c}`, onClick: () => highlight(c) }, c),
  );
  const cols = ALPHABET.split("").map((c) =>
    h("div", { class: "decoder-col", dataset: { c } }, h("span", { class: "decoder-cipher" }, c), h("span", { class: "decoder-plain" }, plainOf(c))),
  );
  const highlight = (c) => cols.forEach((col) => col.classList.toggle("active", col.dataset.c === c));
  root.append(
    h("div", { class: "cipher-word" }, ...tiles),
    h("p", { class: "hint" }, `Zum Lesen jeden Buchstaben ${shift} Stellen zurückzählen. Oben der Geheimbuchstabe, darunter der echte. Tipp einen Buchstaben des Worts an, dann leuchtet seine Spalte.`),
    h("div", { class: "decoder" }, ...cols),
    form,
  );
}
