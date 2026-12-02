/**
 * Transcription déterministe du tamazight en écriture latine (orthographe kabyle usuelle) vers
 * le tifinagh (néo-tifinagh, Unicode U+2D30–U+2D7F). Sert à produire messages/kab-tfng.json à
 * partir de messages/kab.json, et à afficher en tifinagh les dates et noms calculés par Intl.
 *
 * Restent en écriture latine : les noms de marque, les sigles (CV, PDF, TVA…), les nombres, les
 * adresses web et e-mail, et quelques mots étrangers cités entre parenthèses (« stage »).
 * Transcription lettre à lettre : elle ne remplace pas une relecture par une personne qui écrit
 * couramment le tifinagh.
 */

const LETTERS: Record<string, string> = {
  a: "ⴰ",
  b: "ⴱ",
  c: "ⵛ",
  č: "ⵞ",
  d: "ⴷ",
  ḍ: "ⴹ",
  e: "ⴻ",
  ɛ: "ⵄ",
  ε: "ⵄ",
  f: "ⴼ",
  g: "ⴳ",
  ǧ: "ⴵ",
  ğ: "ⴵ",
  ɣ: "ⵖ",
  γ: "ⵖ",
  h: "ⵀ",
  ḥ: "ⵃ",
  i: "ⵉ",
  j: "ⵊ",
  k: "ⴽ",
  l: "ⵍ",
  m: "ⵎ",
  n: "ⵏ",
  o: "ⵓ",
  p: "ⵒ",
  q: "ⵇ",
  r: "ⵔ",
  ṛ: "ⵕ",
  s: "ⵙ",
  ṣ: "ⵚ",
  t: "ⵜ",
  ṭ: "ⵟ",
  ţ: "ⵜⵙ",
  u: "ⵓ",
  v: "ⵠ",
  w: "ⵡ",
  x: "ⵅ",
  y: "ⵢ",
  z: "ⵣ",
  ẓ: "ⵥ",
  ʷ: "ⵯ",
};

/** Noms propres et mots cités qui ne se transcrivent pas (du plus long au plus court). */
const KEEP = [
  "Tamurt Services LLC",
  "Tamurt Jobs",
  "Recherche d'entreprises",
  "Corporations Canada",
  "Secretary of State",
  "Companies House",
  "file number",
  "Cloudflare",
  "alternance",
  "freelance",
  "Stripe",
  "Google",
  "macros",
  "Zefix",
  "stage",
  "React",
  "WebP",
  "Kbis",
  "Word",
  "Mo",
  "Ko",
  "km",
];

const PROTECT_OPEN = "";
const PROTECT_CLOSE = "";

/** Un mot à garder tel quel : sigle, nombre, adresse web ou e-mail. */
function keepToken(token: string): boolean {
  if (/\p{N}/u.test(token)) return true;
  if (/[@/]|:\/\/|\.[a-z]{2,}/i.test(token)) return true;
  // Sigles : au moins deux majuscules latines (CV, PDF, TVA, SIREN, IDE/UID).
  return /[A-Z].*[A-Z]/.test(token) && token === token.toUpperCase();
}

function transliterateWord(word: string): string {
  let out = "";
  for (const ch of word.normalize("NFC").toLowerCase()) out += LETTERS[ch] ?? ch;
  return out;
}

/** Texte tamazight en écriture latine → tifinagh. */
export function toTifinagh(text: string): string {
  if (!text) return text;
  const kept: string[] = [];
  let s = text.normalize("NFC");
  for (const phrase of KEEP) {
    s = s.replace(new RegExp(`(?<![\\p{L}])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "gu"), (m) => {
      kept.push(m);
      return `${PROTECT_OPEN}${kept.length - 1}${PROTECT_CLOSE}`;
    });
  }
  // Mots (lettres, signes diacritiques, apostrophes, traits d'union internes) et le reste.
  // Each part of a hyphenated word on its own: « CV-nwen » keeps « CV » and transcribes « nwen ».
  s = s.replace(/[\p{L}\p{M}][\p{L}\p{M}\p{N}’'.@/:_-]*/gu, (token) =>
    keepToken(token) && (!/-/.test(token) || /[@/.]/.test(token))
      ? token
      : token
          .split(/(-)/)
          .map((part) => (part === "-" || keepToken(part) ? part : transliterateWord(part)))
          .join(""),
  );
  return s.replace(new RegExp(`${PROTECT_OPEN}(\\d+)${PROTECT_CLOSE}`, "g"), (_, i: string) => kept[Number(i)]);
}

/** Les locales en tifinagh (même langue, autre écriture). */
export const TIFINAGH_LOCALES: readonly string[] = ["kab-tfng"];
export const isTifinagh = (locale: string) => TIFINAGH_LOCALES.includes(locale);
