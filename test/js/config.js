export const CONFIG = {
  // Das Jahr, in dem der Kalender läuft. Türchen N öffnet am N. Dezember dieses Jahres.
  year: 2026,
  // Zeitzone, nach der "heute" bestimmt wird.
  timeZone: "Europe/Berlin",
  // Vorschau zum Testen: ?vorschau=1 hebt die Tagessperre auf (gelöst werden muss trotzdem).
  // Vor dem Verteilen auf null setzen, dann gibt es keinen Vorschaumodus mehr.
  previewParam: null,
  // Testseite: hebt die Tagessperre dauerhaft auf und merkt sich den Fortschritt
  // getrennt vom echten Kalender. tools/export-site.mjs setzt das nur für den
  // Unterordner test/; hier bleibt es false.
  testMode: true,
  // Titel oben auf der Seite.
  title: "Adventskalender 2026 (Test)",
  subtitle: "Jeden Tag ein Bild. Und ein zweites, wenn du das Spiel gewinnst.",
};
