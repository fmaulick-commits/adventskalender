// Auswertung eines Protokolls der Pinguinrutsche. Läuft im Browser (Pinguin-Labor) und in Node
// (tools/pinguin-log.mjs, tools/pinguin-test.mjs) gleich.
import { TERRAIN, COURSE, VALLEYS, valleyAt, setValleys } from "./wings.js?v=eb71335f4c";

/** Liest den kopierten Text: gepackt („PINGU1:…“) oder reines JSON. Gibt die Liste der Runden zurück. */
export async function parseLog(text) {
  const raw = String(text).trim();
  const start = raw.indexOf("PINGU1:");
  let json = raw.slice(Math.max(0, raw.indexOf("{")));
  if (start >= 0) {
    const bytes = Uint8Array.from(atob(raw.slice(start + 7).replace(/[^A-Za-z0-9+/=]/g, "")), (c) => c.charCodeAt(0));
    json = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  }
  const data = JSON.parse(json);
  if (!Array.isArray(data.runs)) throw new Error("Das ist kein Pinguin-Protokoll.");
  return data.runs;
}

const quant = (list, q) => { if (!list.length) return NaN; const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const spread = (list, unit = "ms") => (list.length ? `Mitte ${Math.round(quant(list, 0.5))} ${unit} (von ${Math.round(quant(list, 0.1))} bis ${Math.round(quant(list, 0.9))})`.replace("  ", " ") : "–");
const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);
const show = (p) => (p == null ? "–" : `${p} %`);
const msFor = (px, speed) => (px / Math.max(1, speed)) * 16.667;

/**
 * Wertet eine Runde aus. Stellt dafür kurz die Strecke ein, auf der sie gefahren wurde.
 * Zurück kommen Zahlen (`facts`) und fertige Sätze (`lines`, jeweils mit Titel und Text).
 */
export function analyse(run) {
  const keep = VALLEYS;
  setValleys(run.valleys.map(([hills, width, height, down], k) => ({ hills, width, height, down, pattern: run.patterns?.[k] || null })));
  try {
    const crests = COURSE.points.filter((_, i) => i % 2 === 0).map((p) => p.x), dips = COURSE.points.filter((_, i) => i % 2 === 1).map((p) => p.x);
    const before = (list, x) => { let r = list[0]; for (const v of list) { if (v <= x) r = v; else break; } return r; };
    const after = (list, x) => list.find((v) => v > x) ?? list[list.length - 1];
    const f = run.frames, fps = f.n ? 1000 / (f.sum / f.n) : 0;
    const device = /iPhone|iPad/.test(run.ua) ? "iPhone/iPad" : /Android/.test(run.ua) ? "Android" : "Rechner";
    const end = run.end, courseM = Math.round((run.course - 40) / 10);

    const per = VALLEYS.map(() => ({ ms: 0, dist: 0, flights: 0 }));
    for (let i = 1; i < run.samples.length; i++) { const a = run.samples[i - 1], b = run.samples[i], v = per[valleyAt(b[1])]; v.ms += b[0] - a[0]; v.dist += b[1] - a[1]; }
    for (const e of run.events) if (e[1] === "ab") per[valleyAt(e[2])].flights++;
    const valleys = per.map((v) => ({ seconds: v.ms / 1000, speed: v.ms ? v.dist / (v.ms / 16.667) : 0, flights: v.flights }));

    const ins = run.inputs, presses = ins.filter((i) => i[1] === 1), releases = ins.filter((i) => i[1] === 0);
    const cancels = releases.filter((r) => r[2] === "x").length;
    const holds = [], pauses = [];
    for (let i = 0; i < ins.length - 1; i++) { if (ins[i][1] === 1 && ins[i + 1][1] === 0) holds.push(ins[i + 1][0] - ins[i][0]); if (ins[i][1] === 0 && ins[i + 1][1] === 1) pauses.push(ins[i + 1][0] - ins[i][0]); }
    // Drücken ist ideal an der Kuppe (ab dort geht es bergab), Loslassen in der Senke. Negativ = zu früh.
    const pressErr = [], releaseErr = [];
    for (const [, down, , x, , slope, speed] of ins) {
      if (down) pressErr.push(msFor(slope > 0 ? x - before(crests, x) : x - after(crests, x), speed));
      else releaseErr.push(msFor(slope < 0 ? x - before(dips, x) : x - after(dips, x), speed));
    }
    const share = (list) => ({ early: pct(list.filter((e) => e < -80).length, list.length), fit: pct(list.filter((e) => e >= -80 && e <= 200).length, list.length), late: pct(list.filter((e) => e > 200).length, list.length) });
    const heavy = run.events.filter((e) => e[1] === "schwer").length;
    // Frühere Fassungen maßen die Schonfrist in Bildern (26 = 433 ms), die jetzige als Anteil des Anstiegs.
    const grace = run.physics.GRACE > 1 ? `${Math.round(run.physics.GRACE * 16.667)} ms` : `${Math.round(run.physics.GRACE * 100)} % des Anstiegs`;

    let downAll = 0, downHeld = 0, upAll = 0, upHeld = 0, airAll = 0, airHeld = 0, crawl = 0;
    for (const [, x, , vx, vy, ground, hold] of run.samples) {
      const d = TERRAIN.d(x);
      if (!ground) { airAll++; airHeld += hold; } else if (d > 0.06) { downAll++; downHeld += hold; } else if (d < -0.06) { upAll++; upHeld += hold; }
      if (Math.hypot(vx, vy) < 3.2) crawl++;
    }
    const takeoffs = run.events.filter((e) => e[1] === "ab"), lands = run.events.filter((e) => e[1] === "land");
    // Flattern: Abheben und Landen innerhalb von 60 ms. Das ist kein Flug, sondern ein Fehler im Spiel.
    let flutter = 0, liftedAt = null;
    for (const e of run.events) { if (e[1] === "ab") liftedAt = e[0]; if (e[1] === "land" && liftedAt != null) { if (e[0] - liftedAt < 60) flutter++; liftedAt = null; } }
    const kept = lands.map((l) => (100 * l[4]) / Math.max(0.1, l[3]));
    const facts = {
      device, fps, slowFrames: pct(f.over34, f.n), result: end?.result ?? null, seconds: end ? end.t / 1000 : null, meters: end ? Math.round((end.x - 40) / 10) : null, courseM,
      valleys, presses: presses.length, cancels, shortHolds: holds.filter((h) => h < 150).length,
      pressMedian: quant(pressErr, 0.5), releaseMedian: quant(releaseErr, 0.5), press: share(pressErr), release: share(releaseErr), grace, heavy,
      downhillHeld: pct(downHeld, downAll), uphillHeld: pct(upHeld, upAll), airHeld: pct(airHeld, airAll), air: pct(airAll, run.samples.length), crawl: pct(crawl, run.samples.length),
      flights: takeoffs.length, flutter, landings: lands.length, landingsUphill: lands.filter((l) => l[5] < -6).length, keptMedian: quant(kept, 0.5),
    };
    const sources = (list) => Object.entries(list.reduce((m, i) => ((m[i[2]] = (m[i[2]] || 0) + 1), m), {})).map(([k, n]) => `${{ c: "Spielfeld", b: "Knopf", k: "Taste", a: "Autopilot", u: "losgelassen", x: "vom Browser abgebrochen" }[k] || k} ${n}`).join(", ");
    const lines = [
      ["Gerät", `${device}, Bildschirm ${run.screen[0]}×${run.screen[1]} (Pixeldichte ${run.screen[2]}), Spielfeld ${run.canvas.join("×")} px`],
      ["Bildrate", `${fps.toFixed(0)} Bilder/s, längstes Bild ${f.max} ms, ${show(facts.slowFrames)} der Bilder über 34 ms, ${f.over50} über 50 ms${fps && fps < 50 ? " ← das Gerät läuft langsam, das Spiel ruckelt" : ""}`],
      ["Ergebnis", end ? `${{ ziel: "im Ziel", dunkel: "Zeit abgelaufen", abgebrochen: "abgebrochen" }[end.result] || end.result} nach ${facts.seconds.toFixed(1)} s, ${facts.meters} von ${courseM} m, ${end.left} s übrig` : "Runde lief noch"],
      ["Täler", valleys.map((v, i) => (v.seconds ? `${i + 1}: ${v.seconds.toFixed(0)} s, Tempo ${v.speed.toFixed(1)}, ${v.flights} Flüge` : `${i + 1}: –`)).join(" | ")],
      ["Eingaben", `${presses.length}× gedrückt (${sources(presses) || "–"}), ${releases.length}× gelöst (${sources(releases) || "–"})${cancels ? ` ← ${cancels}× hat der Browser das Halten von sich aus abgebrochen: der Finger lag noch, das Spiel hat losgelassen` : ""}`],
      ["Haltedauer", `${spread(holds)}, davon kürzer als 150 ms: ${facts.shortHolds} | Pause dazwischen: ${spread(pauses)}`],
      ["Drücken gegenüber der Kuppe", `${spread(pressErr)} | zu früh ${show(facts.press.early)}, passend ${show(facts.press.fit)}, später als 200 ms ${show(facts.press.late)}`],
      ["Loslassen gegenüber der Senke", `${spread(releaseErr)} | zu früh ${show(facts.release.early)}, passend ${show(facts.release.fit)}, später als 200 ms ${show(facts.release.late)}`],
      ["Schonstrecke", `${grace} bergauf halten ohne Strafe: ${heavy}× überschritten`],
      ["Halten nach Lage", `am Boden bergab ${show(facts.downhillHeld)} der Zeit (ideal: fast immer) | bergauf ${show(facts.uphillHeld)} (ideal: kaum) | in der Luft ${show(facts.airHeld)}`],
      ["Luft und Kriechen", `in der Luft ${show(facts.air)} der Zeit | kriecht (Tempo unter 3,2) ${show(facts.crawl)} der Zeit`],
      ["Flüge und Landungen", `${facts.flights} Flüge${flutter ? `, davon ${flutter} nur ein Flattern unter 60 ms` : ""}, Tempo beim Abheben ${spread(takeoffs.map((t) => t[3]), "")} | ${facts.landings} Landungen, davon am Gegenhang ${facts.landingsUphill}, behaltenes Tempo ${spread(kept, "%")}`],
    ];
    const away = run.events.filter((e) => e[1] === "weg").length;
    if (away) lines.push(["Hintergrund", `Die Seite war ${away}× im Hintergrund.`]);
    return { facts, lines };
  } finally {
    setValleys(keep);
  }
}
