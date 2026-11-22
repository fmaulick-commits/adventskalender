import { h, statusLine, shuffle } from "../ui.js";

const COLORS = ["#e06aa3", "#7a4fa3", "#e9c38a", "#5bb8c9", "#5fbf8a", "#f28c6a"];
const NAMES = ["Pink", "Flieder", "Gold", "Blau", "Mint", "Koralle"];

const peg = (c, extra = "") => h("span", { class: `peg ${extra}`.trim(), style: { background: c == null ? "#fff" : COLORS[c], cursor: "default" } });
const fbPeg = (kind) => h("span", { class: `peg small fb-${kind}`, "aria-label": kind === "black" ? "schwarz" : kind === "white" ? "weiß" : "leer" });

/** Antwort auf einen Tipp: schwarz = Farbe und Platz richtig, weiß = Farbe richtig, Platz falsch. */
function feedback(guess, secret) {
  const black = guess.filter((c, i) => c === secret[i]).length;
  const white = guess.filter((c) => secret.includes(c)).length - black;
  return { black, white };
}

function feedbackEl({ black, white }) {
  return h("span", { class: "mm-fb-wrap" },
    h("span", { class: "mm-fb" },
      ...Array.from({ length: black }, () => fbPeg("black")),
      ...Array.from({ length: white }, () => fbPeg("white")),
      ...Array.from({ length: 4 - black - white }, () => fbPeg("none")),
    ),
    h("span", { class: "mm-fb-text" }, `${black} schwarz · ${white} weiß`),
  );
}

/** Aufgedecktes Beispiel, damit klar wird, was die Antwortkugeln bedeuten. */
function tutorial(onClose) {
  const secret = [0, 1, 2, 3];
  const guess = [0, 2, 4, 1];
  const verdict = guess.map((c, i) => (c === secret[i] ? "black" : secret.includes(c) ? "white" : "none"));
  const label = { black: "Farbe und Platz richtig", white: "Farbe richtig, Platz falsch", none: "Farbe kommt nicht vor" };
  const sign = { black: "⚫", white: "⚪", none: "–" };
  return h("div", { class: "mm-tut" },
    h("p", { class: "mm-tut-title" }, "So liest du die Antwort (Beispiel mit aufgedecktem Code)"),
    h("div", { class: "mm-tut-row" }, h("span", { class: "mm-tut-label" }, "Geheimcode"), ...secret.map((c) => peg(c))),
    h("div", { class: "mm-tut-row" }, h("span", { class: "mm-tut-label" }, "Dein Tipp"), ...guess.map((c) => peg(c))),
    h("div", { class: "mm-tut-row mm-tut-signs" }, h("span", { class: "mm-tut-label" }), ...verdict.map((v) => h("span", { class: "mm-tut-sign" }, sign[v]))),
    h("ul", { class: "mm-tut-list" },
      ...guess.map((c, i) => h("li", {}, peg(c, "tiny"), ` ${NAMES[c]}: ${label[verdict[i]]} → ${sign[verdict[i]]}`)),
    ),
    h("div", { class: "mm-tut-row" }, h("span", { class: "mm-tut-label" }, "Antwort"), feedbackEl(feedback(guess, secret))),
    h("p", { class: "hint" }, "Die Antwort sagt nur, wie viele Kugeln stimmen, nicht welche. Das herauszufinden ist das Rätsel."),
    h("button", { class: "btn", type: "button", onClick: onClose }, "Verstanden, Beispiel ausblenden"),
  );
}

export default function mount(root, ctx) {
  const secret = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 4);
  const maxTries = 10;
  let current = [null, null, null, null], active = 0, tries = 0;
  const status = statusLine(`Versuch 1 von ${maxTries}`);
  const history = h("div", { class: "mm-history" });
  const palette = h("div", { class: "mm-palette" });
  const row = h("div", { class: "mm-row mm-current" });
  const steps = h("ol", { class: "mm-steps" },
    h("li", {}, "Unten eine Farbe antippen."),
    h("li", {}, "Dann auf einen der vier Plätze tippen."),
    h("li", {}, "Prüfen drücken und die Antwort lesen."),
  );
  const tut = tutorial(() => { tut.hidden = true; showTut.hidden = false; });
  const showTut = h("button", { class: "btn", type: "button", hidden: true, onClick: () => { tut.hidden = false; showTut.hidden = true; } }, "Beispiel zeigen");

  const renderPalette = () => {
    palette.replaceChildren(...COLORS.map((c, i) => {
      const p = h("button", { class: `peg${active === i ? " active" : ""}`, type: "button", style: { background: COLORS[i] }, "aria-label": NAMES[i], title: NAMES[i] });
      p.addEventListener("click", () => { active = i; renderPalette(); });
      return p;
    }));
  };
  const renderRow = () => {
    row.replaceChildren(
      ...current.map((c, i) => {
        const p = h("button", { class: `peg${c == null ? " empty" : ""}`, type: "button", style: { background: c == null ? "#fff" : COLORS[c] }, "aria-label": `Platz ${i + 1}` });
        p.addEventListener("click", () => { current[i] = active; renderRow(); });
        return p;
      }),
      h("button", { class: "btn btn-primary", type: "button", onClick: submit }, "Prüfen"),
    );
  };
  const submit = () => {
    if (current.includes(null)) return status.set("Erst alle vier Plätze füllen: Farbe wählen, dann auf einen leeren Platz tippen.");
    if (new Set(current).size < 4) return status.set("Jede Farbe nur einmal pro Tipp.");
    const fb = feedback(current, secret);
    tries++;
    history.prepend(h("div", { class: "mm-row" }, h("span", { class: "mm-try" }, `${tries}.`), ...current.map((c) => peg(c)), feedbackEl(fb)));
    if (fb.black === 4) return ctx.win(`Code geknackt in ${tries} Versuchen!`);
    if (tries >= maxTries) {
      status.set("Zehn Versuche vorbei. Neuer Code, neues Glück.");
      secret.splice(0, 4, ...shuffle([0, 1, 2, 3, 4, 5]).slice(0, 4));
      tries = 0;
      setTimeout(() => history.replaceChildren(), 1200);
    }
    current = [null, null, null, null];
    renderRow();
    if (tries > 0) status.set(`Versuch ${tries + 1} von ${maxTries}`);
  };
  renderPalette();
  renderRow();
  root.append(tut, showTut, steps, palette, row, status, history);
}
