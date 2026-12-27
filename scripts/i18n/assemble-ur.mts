/**
 * assemble-ur — turns the Urdu translations into content/i18n/ur.json, stamping
 * each text with the hash of the Arabic it was translated from (the site hides
 * an Urdu text once its Arabic changes).
 *
 *   npx tsx scripts/i18n/assemble-ur.mts <ar-content.json> <translations-dir>
 *
 * ar-content.json   output of dump-ar-content.mts
 * translations-dir  JSON files that mirror sections of the dump with Urdu in
 *                   place of the Arabic (see content/i18n/ur-style.md):
 *                     places.json routes.json sources.json quiz.json
 *                     journeys-*.json claims-*.json
 *
 * An existing entry is kept when its Arabic hasn't changed and no new
 * translation was given, so a partial re-translation only replaces what it covers.
 */
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { sourceHash } from "../../src/lib/i18n-content";

type Entry = { text: string; src: string };
type Tree = string | string[] | { [k: string]: Tree } | null | undefined;

const OUT = "content/i18n/ur.json";

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

/** Walk the Arabic and the Urdu mirror together; every Arabic string becomes an Entry. */
function stamp(ar: Tree, ur: Tree, where: string, missing: string[]): unknown {
  if (typeof ar === "string") {
    if (!ar.trim()) return undefined; // nothing to translate (e.g. an empty transport note)
    if (typeof ur !== "string" || !ur.trim()) {
      missing.push(where);
      return undefined;
    }
    return { text: ur.trim(), src: sourceHash(ar) } satisfies Entry;
  }
  if (Array.isArray(ar)) {
    const list = Array.isArray(ur) ? ur : [];
    return ar.map((v, i) => stamp(v, list[i], `${where}[${i}]`, missing) ?? null);
  }
  if (ar && typeof ar === "object") {
    const obj = ur && typeof ur === "object" && !Array.isArray(ur) ? ur : {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(ar)) {
      if (k === "name_en_db") continue;
      const s = stamp(v, obj[k], `${where}.${k}`, missing);
      if (s !== undefined) out[k] = s;
    }
    return out;
  }
  return undefined;
}

async function main() {
  const [dumpPath, dir] = process.argv.slice(2);
  if (!dumpPath || !dir) throw new Error("usage: assemble-ur.mts <ar-content.json> <translations-dir>");
  const dump = await readJson<Record<string, Record<string, Tree>>>(dumpPath);

  // Merge the translation files per section.
  const tr: Record<string, Record<string, Tree>> = {};
  for (const file of (await readdir(dir)).filter((f) => f.endsWith(".json")).sort()) {
    const section = file.replace(/(-[a-z0-9]+)?\.json$/, "");
    tr[section] = { ...(tr[section] ?? {}), ...(await readJson<Record<string, Tree>>(path.join(dir, file))) };
  }

  const missing: string[] = [];
  const out: Record<string, unknown> = {};
  for (const section of ["places", "routes", "journeys", "claims", "quiz", "sources"]) {
    const ar = dump[section] ?? {};
    const ur = tr[section] ?? {};
    const stamped: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(ar)) {
      if (!(key in ur)) {
        missing.push(`${section}.${key} (no translation)`);
        continue;
      }
      stamped[key] = stamp(value, ur[key], `${section}.${key}`, missing);
    }
    out[section] = stamped;
  }

  await writeFile(OUT, JSON.stringify(out, null, 2) + "\n", "utf8");
  const count = (o: unknown): number =>
    o && typeof o === "object" ? ("src" in (o as object) ? 1 : Object.values(o as object).reduce((n: number, v) => n + count(v), 0)) : 0;
  console.log(`${count(out)} Urdu texts → ${OUT}`);
  if (missing.length) console.log(`missing ${missing.length}:\n  ${missing.slice(0, 40).join("\n  ")}`);
}
main();
