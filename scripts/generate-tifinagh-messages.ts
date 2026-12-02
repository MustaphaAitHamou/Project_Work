/**
 * Tamurt Jobs — génère messages/kab-tfng.json (tamazight en tifinagh) à partir de
 * messages/kab.json (tamazight en écriture latine), par transcription déterministe
 * (src/lib/i18n/tifinagh.ts).
 *
 *   npx tsx scripts/generate-tifinagh-messages.ts
 *
 * Seul le texte est transcrit : les variables, pluriels, sélections et balises ICU restent
 * intacts (positions fournies par l'analyseur ICU). Le back-office (admin, adminSecurity), en
 * français, est recopié sans transcription. À relancer après chaque modification de kab.json ;
 * un test vérifie que les deux fichiers restent alignés.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import { toTifinagh } from "../src/lib/i18n/tifinagh";

/** Espaces laissés en français (interface interne) : jamais transcrits. */
export const UNTRANSLATED_NAMESPACES = ["admin", "adminSecurity"];

/** Transcrit uniquement les segments de texte d'un message ICU. */
export function transliterateMessage(message: string): string {
  const ranges: Array<[number, number]> = [];
  const walk = (els: MessageFormatElement[]) => {
    for (const el of els) {
      if (el.type === TYPE.literal && el.location) ranges.push([el.location.start.offset, el.location.end.offset]);
      else if (el.type === TYPE.plural || el.type === TYPE.select) Object.values(el.options).forEach((o) => walk(o.value));
      else if (el.type === TYPE.tag) walk(el.children);
    }
  };
  walk(parse(message, { captureLocation: true }));
  let out = message;
  for (const [start, end] of ranges.sort((a, b) => b[0] - a[0])) out = out.slice(0, start) + toTifinagh(out.slice(start, end)) + out.slice(end);
  return out;
}

export type Tree = { [key: string]: string | Tree };
export function convert(tree: Tree, path: string[] = []): Tree {
  const out: Tree = {};
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value !== "string") out[key] = UNTRANSLATED_NAMESPACES.includes(key) && path.length === 0 ? value : convert(value, [...path, key]);
    else out[key] = transliterateMessage(value);
  }
  return out;
}

if (process.argv[1]?.endsWith("generate-tifinagh-messages.ts")) {
  const kab = JSON.parse(readFileSync("messages/kab.json", "utf8")) as Tree;
  writeFileSync("messages/kab-tfng.json", JSON.stringify(convert(kab), null, 1) + "\n");
  console.log("messages/kab-tfng.json generated");
}
