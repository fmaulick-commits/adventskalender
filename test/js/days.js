// Die 24 Türchen. `game` ist der Dateiname in js/games/. `code` ist der Schlüssel
// für Spiele, die man gewinnt (das Spiel ruft ihn selbst auf). Spiele, bei denen man
// eine Lösung eintippt, haben hier KEINEN code: die Antwort steht nur in
// tools/answers.json und wird beim Verschlüsseln benutzt. Falsche Eingabe = Bild
// lässt sich nicht entschlüsseln.
export const DAYS = [
  { day: 1, game: "memory", title: "Memory", intro: "Finde alle acht Paare.", code: "memory-k3f9-paare" },
  { day: 2, game: "schiebepuzzle", title: "Schiebepuzzle", intro: "Bring die Zahlen 1 bis 8 in die richtige Reihenfolge.", code: "schiebe-7q2m-acht" },
  { day: 3, game: "zahlenschloss", title: "Zahlenschloss", intro: "Vier Hinweise, vier Ziffern. Tipp den Code ein.",
    params: { clues: [
      "Erste Ziffer: So viele Adventssonntage gibt es.",
      "Zweite Ziffer: So viele Weise kamen aus dem Morgenland.",
      "Dritte Ziffer: Die Tage im Dezember minus fünfundzwanzig.",
      "Vierte Ziffer: Die Rentiere des Weihnachtsmanns, Rudolph nicht mitgezählt.",
    ] } },
  { day: 4, game: "wortsuche", title: "Wortsuche", intro: "Fünf Weihnachtswörter verstecken sich im Gitter: waagrecht, senkrecht oder diagonal. Tipp den ersten und den letzten Buchstaben an.",
    params: { size: 7, words: ["STERN", "KERZE", "ENGEL", "TANNE", "SCHNEE"] }, code: "wortsuche-z8p1-gitter" },
  { day: 5, game: "galgenmaennchen", title: "Schneemann rettet Wort", intro: "Errate das Wort, bevor der Schneemann geschmolzen ist. Acht Fehler sind erlaubt.",
    params: { words: ["PLAETZCHEN", "ZIMTSTERN", "LICHTERKETTE", "NUSSKNACKER", "BESCHERUNG", "SCHLITTEN", "WEIHNACHTSMARKT", "ADVENTSKRANZ", "KRIPPENSPIEL", "CHRISTSTOLLEN"] },
    code: "schneemann-d4v6-wort" },
  { day: 6, game: "huepfer", title: "Wichtelsprung", intro: "Der Wichtel hüpft von selbst. Lenk ihn nach links und rechts von Wolke zu Wolke, bis hinauf zum Stern. Finger aufs Spielfeld halten, die Knöpfe oder die Pfeiltasten. Wer unten herausfällt, fängt neu an.", params: { target: 2000 }, code: "lichter-n5c2-folge" },
  { day: 7, game: "sprint", title: "Wichtelsprint", intro: "Der Wichtel sprintet zum Schlitten. Wische oder nimm die Pfeile: Spur wechseln, über Geschenke springen, unter der Zuckerstange durchrutschen. Drei Herzen, zehn Sterne bringen eins zurück.", params: { target: 300 }, code: "labyrinth-r9t3-weg" },
  { day: 8, game: "quiz", title: "Weihnachtsquiz", intro: "Fünf Fragen, alle müssen stimmen. Bei einem Fehler geht es von vorn los.",
    params: { questions: [
      { q: "Aus welchem Land stammt der Brauch des geschmückten Weihnachtsbaums?", a: ["Deutschland", "Norwegen", "USA", "Italien"], c: 0 },
      { q: "Wie heißt das Rentier mit der roten Nase?", a: ["Blitzen", "Rudolph", "Dasher", "Comet"], c: 1 },
      { q: "Wann ist der Nikolaustag?", a: ["4. Dezember", "6. Dezember", "8. Dezember", "13. Dezember"], c: 1 },
      { q: "In welchem Film ist Kevin allein zu Haus?", a: ["Kevin allein zu Haus", "Die Geister, die ich rief", "Der Polarexpress", "Das Wunder von Manhattan"], c: 0 },
      { q: "Welches Gewürz gibt Lebkuchen seinen typischen Geschmack?", a: ["Kümmel", "Zimt", "Curry", "Dill"], c: 1 },
    ] }, code: "quiz-h2w8-fuenf" },
  { day: 9, game: "sudoku", title: "Mini-Sudoku", intro: "Jede Zeile, jede Spalte und jeder 2×2-Block braucht die Zahlen 1 bis 4. Tippen wechselt die Zahl.", code: "sudoku-m6j4-vier" },
  { day: 10, game: "flappy", title: "Schornsteinflug", intro: "Der Weihnachtsmann fliegt mit Schlitten und Rentieren zwischen den Schornsteinen hindurch. Jedes Tippen gibt Auftrieb, dazwischen sinkt der Schlitten. Schaffe acht Schornsteine am Stück.", params: { target: 8 }, code: "flocken-b7x5-fangen" },
  { day: 11, game: "tauschpuzzle", title: "Tauschpuzzle", intro: "Das Bild ist durcheinander. Tipp zwei Teile an, um sie zu tauschen.", code: "tausch-e3g7-bild" },
  { day: 12, game: "tictactoe", title: "Drei gewinnt", intro: "Schlag den Computer. Du bist der Stern und fängst an. Unentschieden zählt nicht.", code: "stern-p8l1-gewinnt" },
  { day: 13, game: "ninja", title: "Plätzchen-Ninja", intro: "Plätzchen und Süßes fliegen durchs Bild. Zerteile 20 davon mit einem Wisch oder einem Tipp. Triffst du die Bombe, geht es von vorn los.", params: { target: 20 }, code: "obst-v6k2-schnitt" },
  { day: 14, game: "snake", title: "Schlangen-Lichterkette", intro: "Sammle acht Kerzen, ohne in deinen eigenen Schwanz zu beißen. Der Rand ist offen: Wer links hinausläuft, kommt rechts wieder herein.", params: { target: 8 }, code: "schlange-u4y9-acht" },
  { day: 15, game: "viergewinnt", title: "Vier gewinnt", intro: "Bring vier goldene Kugeln in eine Reihe: waagrecht, senkrecht oder schräg. Der Computer spielt Flieder und versucht dasselbe. Unentschieden zählt nicht.", code: "filme-c1s6-jahr" },
  { day: 16, game: "wortrate", title: "Wortrate", intro: "Gesucht ist ein Weihnachtswort mit fünf Buchstaben. Nach jedem Versuch zeigen die Farben, was stimmt. Sechs Versuche.",
    params: { words: ["STERN", "KERZE", "ENGEL", "TANNE", "KRANZ", "KUGEL", "KEKSE", "HIRTE", "STALL", "FROST", "LICHT", "NACHT", "GABEN"] }, code: "lieder-f5a2-emoji" },
  { day: 17, game: "reihenfolge", title: "Reihenfolge merken", intro: "Symbole erscheinen kurz, dann tippst du sie in derselben Reihenfolge nach. Drei Runden: erst drei, dann vier, dann fünf Symbole.", params: { startLength: 3, length: 5, perSymbolMs: 1600 }, code: "merken-w9k3-sechs" },
  { day: 18, game: "zweitausend", title: "Bis zur 64", intro: "Bei jedem Wisch rutschen alle Kacheln gemeinsam in diese Richtung. Treffen zwei gleiche Zahlen aufeinander, werden sie zu einer doppelt so großen. Erreiche die 64.", params: { target: 64 }, code: "kacheln-t2r7-64" },
  { day: 19, game: "wichtel", title: "Wichtel klopfen", intro: "Die Wichtel schauen aus den Löchern. Triff 15 in 30 Sekunden.", params: { target: 15, seconds: 30 }, code: "wichtel-l6n1-klopf" },
  { day: 20, game: "unterschiede", title: "Fünf Unterschiede", intro: "Die beiden Bilder unterscheiden sich an fünf Stellen. Tipp sie im zweiten Bild an (rechts, auf dem Handy unten).", code: "unterschiede-g4h8-fuenf" },
  { day: 21, game: "mastermind", title: "Kugel-Code", helpIcon: true, short: "Finde die vier Farben in der richtigen Reihenfolge. Die Anleitung steckt hinter dem Fragezeichen oben.", intro: "Der Computer hat sich vier verschiedene Farben in einer Reihenfolge ausgedacht. Du tippst, er antwortet mit Kugeln: schwarz heißt richtige Farbe am richtigen Platz, weiß heißt richtige Farbe am falschen Platz. Zehn Versuche.", code: "kugeln-j7d3-code" },
  { day: 22, game: "wings", title: "Pinguinrutsche", intro: "Der Pinguin rutscht und fliegt durch fünf Täler ins Ziel, bevor es dunkel wird. Auf goldenen Abhängen halten gibt Schwung, im Tal loslassen lässt ihn abheben. In der Luft ist Halten ein Sturzflug: Drück, wenn die Landemarke grün auf einem Abhang liegt, dann trägt der Schwung über ganze Hügel.", params: { seconds: 110 }, code: "pinguin-h8w3-rutsche" },
  { day: 23, game: "stapeln", title: "Geschenke stapeln", intro: "Die Teile fallen von oben. Schieb und dreh sie so, dass Reihen voll werden: Volle Reihen verschwinden. Schaffe fünf Reihen.", params: { target: 5 }, code: "stapel-d2q7-reihen" },
  { day: 24, game: "minesweeper", title: "Lawinensuche", intro: "Fünf Lawinen verstecken sich im Feld. Deck alle sicheren Felder auf. Zahlen zeigen, wie viele Lawinen angrenzen.", params: { size: 6, mines: 5 }, code: "lawine-q3z9-sieben" },
];
