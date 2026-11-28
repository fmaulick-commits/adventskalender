import { h, statusLine, shuffle } from "../ui.js?v=eb71335f4c";

// Ein kleines Weihnachtsbild als SVG, damit kein Bild geladen werden muss.
const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1232"/><stop offset="1" stop-color="#5a3570"/></linearGradient></defs>
<rect width="300" height="300" fill="url(#s)"/>
<circle cx="240" cy="55" r="28" fill="#f6dfb3"/><circle cx="228" cy="48" r="26" fill="#33163d"/>
<g fill="#fff"><circle cx="30" cy="40" r="2"/><circle cx="90" cy="20" r="2.5"/><circle cx="150" cy="60" r="2"/><circle cx="60" cy="100" r="1.8"/><circle cx="270" cy="120" r="2"/><circle cx="200" cy="100" r="1.5"/></g>
<ellipse cx="150" cy="290" rx="190" ry="45" fill="#fbe9f3"/>
<polygon points="150,70 95,160 205,160" fill="#1f7a46"/><polygon points="150,110 80,215 220,215" fill="#24904f"/><polygon points="150,150 65,265 235,265" fill="#2aa35a"/>
<rect x="138" y="262" width="24" height="25" fill="#6b3f1d"/>
<polygon points="150,45 157,65 178,65 161,77 167,97 150,85 133,97 139,77 122,65 143,65" fill="#f3c74f"/>
<g><circle cx="125" cy="150" r="7" fill="#e63946"/><circle cx="175" cy="195" r="7" fill="#f3c74f"/><circle cx="110" cy="235" r="7" fill="#e63946"/><circle cx="190" cy="245" r="7" fill="#4ea8de"/><circle cx="150" cy="210" r="6" fill="#fff"/><circle cx="160" cy="130" r="5" fill="#4ea8de"/></g>
<circle cx="55" cy="250" r="16" fill="#fff"/><circle cx="55" cy="224" r="12" fill="#fff"/><circle cx="52" cy="222" r="1.5"/><circle cx="58" cy="222" r="1.5"/><polygon points="55,226 66,228 55,230" fill="#f4a261"/>
<rect x="235" y="250" width="34" height="30" fill="#e06aa3"/><rect x="249" y="250" width="6" height="30" fill="#f3c74f"/><rect x="235" y="262" width="34" height="6" fill="#f3c74f"/>
</svg>`;

export default function mount(root, ctx) {
  const N = 3;
  const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(PICTURE)}")`;
  let order;
  do order = shuffle([...Array(N * N).keys()]);
  while (order.every((v, i) => v === i));
  let sel = null, swaps = 0;
  const status = statusLine("Tipp zwei Teile an, um sie zu tauschen.");
  const board = h("div", { class: "board swap", style: { gridTemplateColumns: `repeat(${N}, 1fr)`, maxWidth: "330px" } });
  const render = () => {
    board.replaceChildren(
      ...order.map((piece, i) => {
        const x = piece % N, y = Math.floor(piece / N);
        return h("button", { class: `cell${sel === i ? " selected" : ""}`, type: "button", "aria-label": `Teil ${i + 1}`,
          style: { backgroundImage: url, backgroundPosition: `${(x / (N - 1)) * 100}% ${(y / (N - 1)) * 100}%` }, onClick: () => tap(i) });
      }),
    );
  };
  const tap = (i) => {
    if (sel === null) { sel = i; return render(); }
    if (sel !== i) {
      [order[sel], order[i]] = [order[i], order[sel]];
      swaps++;
      status.set(`Tausche: ${swaps}`);
    }
    sel = null;
    render();
    if (order.every((v, k) => v === k)) ctx.win(`Bild komplett nach ${swaps} Tauschen!`);
  };
  render();
  root.append(board, status);
}
