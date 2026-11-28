import { h, statusLine, pick } from "../ui.js?v=428b541127";

const STAGES = ["⛄", "⛄", "⛄", "☃️", "☃️", "🌨️", "💧", "💧", "🫧"];
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export default function mount(root, ctx) {
  const maxWrong = 8;
  let word, guessed, wrong;
  const display = h("p", { class: "word-display" });
  const snowman = h("p", { style: { textAlign: "center", fontSize: "3rem", margin: "0" } });
  const status = statusLine();
  const keys = h("div", { class: "keys" });
  const hint = h("p", { class: "hint", style: { textAlign: "center" } }, "Umlaute sind als AE, OE, UE geschrieben.");

  const start = () => {
    word = pick(ctx.params.words || ["STERN"]);
    guessed = new Set();
    wrong = 0;
    render();
  };
  const render = () => {
    display.textContent = word.split("").map((c) => (guessed.has(c) ? c : "_")).join(" ");
    snowman.textContent = STAGES[wrong];
    status.set(`Fehlversuche: ${wrong} / ${maxWrong}`);
    keys.replaceChildren(
      ...ALPHABET.map((L) =>
        h("button", { class: "btn", type: "button", disabled: guessed.has(L), onClick: () => guess(L) }, L),
      ),
    );
  };
  const guess = (L) => {
    guessed.add(L);
    if (!word.includes(L)) wrong++;
    render();
    if (word.split("").every((c) => guessed.has(c))) {
      ctx.win("Wort gerettet!");
    } else if (wrong >= maxWrong) {
      ctx.toast(`Geschmolzen! Das Wort war ${word}. Neues Wort.`, 3000);
      setTimeout(start, 900);
    }
  };
  start();
  root.append(snowman, display, keys, status, hint);
}
