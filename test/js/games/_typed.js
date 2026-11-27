// Gemeinsames für Spiele mit mehreren getippten Antworten: alle Felder werden zu
// einem Code zusammengesetzt (Bindestrich dazwischen), gegen den das Bild verschlüsselt ist.
import { normalizeCode } from "../crypto.js";
export { h } from "../ui.js";
export const normalizeJoin = (values) => values.map((v) => normalizeCode(v)).join("-");
