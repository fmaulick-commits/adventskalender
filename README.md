# Adventskalender 2026

24 Türchen, hinter jedem ein Bild, vor jedem ein kleines Rätsel oder Spiel.
Türchen N lässt sich frühestens am N. Dezember öffnen (deutsche Zeit, nach der
Uhr des Servers, nicht des Geräts).

**Zur Seite:** https://fmaulick-commits.github.io/adventskalender/

Dieses Repository enthält nur die veröffentlichte, statische Seite (HTML, CSS,
JavaScript-Module, keine Abhängigkeiten, kein Build). Die Bilder liegen
verschlüsselt in `images/` und öffnen sich erst mit der Lösung des jeweiligen
Rätsels. Quelle, Werkzeuge und Lösungen liegen in einem privaten Repository;
Änderungen kommen von dort per Export hierher.

## Veröffentlichen

Einmalig: *Settings → Pages → Build and deployment → Source: Deploy from a branch*,
Branch `main`, Ordner `/ (root)`. Danach ist jeder Push auf `main` nach ein bis
zwei Minuten live.

## Lokal ansehen

ES-Module brauchen einen Webserver, `file://` reicht nicht:

```bash
python3 -m http.server 8080   # dann http://localhost:8080/
```

Fortschritt wird im Browser gespeichert, pro Gerät.
