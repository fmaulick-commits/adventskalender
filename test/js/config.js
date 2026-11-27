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
  // Unterordner test/; hier bleibt es false. Achtung: Die Testseite zeigt dieselben
  // Bilder wie der Kalender, wer ihren Link hat, sieht alle Fotos vor ihrem Tag.
  testMode: true,
  // Wo die verschlüsselten Bilder liegen, relativ zur Seite. Die Testseite unter
  // test/ zeigt auf "../images/", also auf dieselben Bilder wie der Kalender.
  imagesBase: "../images/",
  // Titel oben auf der Seite.
  title: "Adventskalender 2026 (Test)",
  subtitle: "Jeden Tag ein Bild. Und ein zweites, wenn du das Spiel gewinnst.",
};
