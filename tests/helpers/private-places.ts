import { createHash } from "node:crypto";

/**
 * Lieux privés du propriétaire qui ne doivent jamais apparaître dans les textes publics (mentions
 * légales, CGU, CGV, factures, coordonnées). Ils sont stockés sous forme d'empreintes SHA-256 du
 * mot en minuscules, sans accents, pour que le dépôt (public) ne les nomme pas lui-même.
 */
const PRIVATE_PLACE_HASHES = new Set([
  "e137599975c539a7e0a1c2afd626e35c3cb2061d1ae7e609e0d9aa5cef53d66a",
  "cc815743539ade554ebbc5bff355b4e90b67af37ea14f6af4fc44299d5f0274f",
  "49fda2397bd742abe4398bc3b3a6135b6198f29e484b4e61d80b83c99f307691",
]);

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** Number of words of the text that name one of these places (0 when the text is clean). */
export function privatePlaceMentions(text: string): number {
  const words =
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu) ?? [];
  return words.filter((w) => PRIVATE_PLACE_HASHES.has(sha256(w))).length;
}
