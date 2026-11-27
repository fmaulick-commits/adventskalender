// Gemeinsam für Browser und Node (tools/encrypt.mjs): WebCrypto, kein Paket.
// Schlüssel = PBKDF2(normalisierter Lösungscode, salt "adventskalender:<jahr>:<tag>")
// Dateiformat: 12 Byte IV, danach AES-GCM-Chiffrat (inkl. Auth-Tag).

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();
const ITERATIONS = 120000;

export function normalizeCode(s) {
  return String(s ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9-]/g, "");
}

/**
 * Code für das erste Bild eines Türchens. Es braucht kein Rätsel, sondern nur das
 * Datum; der Code steht deshalb offen hier und schützt allein davor, dass die
 * Bilddatei im Repo oder per direkter Adresse einfach anzusehen ist.
 */
export const freeCode = (day) => `frei-${day}`;

export async function deriveKey(code, year, day, usages) {
  const base = await subtle.importKey("raw", enc.encode(normalizeCode(code)), "PBKDF2", false, ["deriveKey"]);
  return subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(`adventskalender:${year}:${day}`), iterations: ITERATIONS },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    usages,
  );
}

export async function encryptBytes(bytes, code, year, day) {
  const key = await deriveKey(code, year, day, ["encrypt"]);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, key, bytes));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv, 0);
  out.set(ct, iv.length);
  return out;
}

/** Wirft bei falschem Code (GCM-Tag passt nicht). */
export async function decryptBytes(buf, code, year, day) {
  const data = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const key = await deriveKey(code, year, day, ["decrypt"]);
  return subtle.decrypt({ name: "AES-GCM", iv: data.subarray(0, 12) }, key, data.subarray(12));
}
