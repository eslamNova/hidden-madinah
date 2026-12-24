/**
 * import-claims — loads drafted claims into the database as `pending`, after
 * strict validation against the source text.
 *
 *   npx tsx scripts/import-claims.ts                 # all files
 *   npx tsx scripts/import-claims.ts --place bir-ghars
 *   npx tsx scripts/import-claims.ts --replace       # delete that place's PENDING claims from this book first
 *   npx tsx scripts/import-claims.ts --dry-run
 *   npx tsx scripts/import-claims.ts --source khatir-fadail [--place …] [--dry-run]
 *
 * Books (--source, default wafa-dki):
 *   wafa-dki       drafts content/claims/<slug>.json, each pointing at a
 *                  paragraph of .cache/wafa/<slug>.json (scripts/content/build_wafa_corpus.py)
 *   khatir-fadail  «مختصر فضائل المدينة المنورة» (خليل ملا خاطر, 5th ed. 1430هـ),
 *                  a book under copyright: drafts stay out of the repo in
 *                  .cache/khatir/drafts/<slug>.json, each pointing at a printed
 *                  page of .cache/khatir/fadail.json (built from the owner's PDF)
 *
 * Drafts are written by an AI assistant in the development pipeline (Claude).
 * Nothing a draft says is trusted: each claim must point at a passage of the
 * corpus, and its verbatim excerpt must be found in that passage
 * (diacritics/punctuation-insensitive). For a book under copyright the claim
 * must also be in its own words: no run of 8 words copied from the page
 * (hadith wording inside «» excepted). Failing claims are reported and
 * skipped. Verified and rejected claims are never touched.
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database, Enums, TablesInsert } from "../src/lib/database.types";

dotenv.config({ path: ".env.local", quiet: true });

type Draft = {
  paragraph?: number; // Wafa al-Wafa: index into the place's passages
  page?: number; // a one-volume book: the printed page
  text_ar: string;
  text_en?: string;
  quote_ar: string;
  kind: Enums<"claim_kind">;
  content_level: Enums<"content_level">;
  themes?: string[];
  hadith_ref?: string;
  grading?: string;
};

/** Where a draft's quote must be found, and the location columns it gets. */
type Located = { text: string; vol: number | null; page: number | null; samarrai_ref: string | null };

type Book = {
  draftsDir: string;
  /** Wafa claims still need the al-Samarrai cross-check; other books don't have one. */
  needsSamarrai: boolean;
  /** Under copyright: the claim must be reworded, not copied. */
  ownWords: boolean;
  /** Loads what one place's drafts may quote; returns a locator for each draft. */
  open(slug: string): Promise<(d: Draft) => Located | string>;
};

const BOOKS: Record<string, Book> = {
  "wafa-dki": {
    draftsDir: path.join("content", "claims"),
    needsSamarrai: true,
    ownWords: false,
    async open(slug) {
      type Passage = { vol: number; page: number; text: string; samarrai: { vol: number; page: number } | null };
      const corpus = JSON.parse(await readFile(path.join(".cache", "wafa", `${slug}.json`), "utf8")) as { passages: Passage[] };
      return (d) => {
        const p = d.paragraph != null ? corpus.passages[d.paragraph] : undefined;
        if (!p) return "no such paragraph";
        return { text: p.text, vol: p.vol, page: p.page, samarrai_ref: p.samarrai ? `ج${p.samarrai.vol} ص${p.samarrai.page}` : null };
      };
    },
  },
  "khatir-fadail": {
    draftsDir: path.join(".cache", "khatir", "drafts"),
    needsSamarrai: false,
    ownWords: true,
    async open() {
      type Page = { page: number; body: string; notes: string };
      const corpus = JSON.parse(await readFile(path.join(".cache", "khatir", "fadail.json"), "utf8")) as { pages: Page[] };
      const byPage = new Map(corpus.pages.map((p) => [p.page, p]));
      return (d) => {
        const p = d.page != null ? byPage.get(d.page) : undefined;
        if (!p) return "no such page";
        return { text: `${p.body}\n${p.notes}`, vol: null, page: p.page, samarrai_ref: null };
      };
    },
  },
};

const KINDS = new Set(["fact", "virtue", "humane", "practical"]);
const LEVELS = new Set(["A", "B", "C"]);
const TOPIC_SLUGS = new Set(["nabawi"]);

const squash = (s: string) =>
  s
    .replace(/[ؐ-ًؚ-ٰٟـ]/g, "") // marks and tatweel (escaped: combining marks reorder when shown)
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[«»"“”'()[\]{}،,.:؛;!؟?\-–—…ـ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** The first run of `n` words of the claim (outside «» quotations) found in the source, if any. */
function copiedRun(claim: string, source: string, n = 8): string | null {
  const words = squash(claim.replace(/«[^»]*»/g, " | ")).split(" ");
  const src = ` ${squash(source)} `;
  for (let i = 0; i + n <= words.length; i++) {
    const run = words.slice(i, i + n);
    if (run.includes("|")) continue;
    if (src.includes(` ${run.join(" ")} `)) return run.join(" ");
  }
  return null;
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const only = opt("--place");
  const sourceId = opt("--source") ?? "wafa-dki";
  const replace = args.includes("--replace");
  const dryRun = args.includes("--dry-run");
  const book = BOOKS[sourceId];
  if (!book) throw new Error(`unknown --source ${sourceId} (known: ${Object.keys(BOOKS).join(", ")})`);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing in .env.local");
  const db = createClient<Database>(url, key, { auth: { persistSession: false } });
  const { data: places, error: placesErr } = await db.from("places").select("id, slug");
  if (placesErr) throw placesErr;
  const placeId = new Map((places ?? []).map((p) => [p.slug, p.id]));
  if (!dryRun) {
    const { data: src } = await db.from("sources").select("id").eq("id", sourceId).maybeSingle();
    if (!src) throw new Error(`source row ${sourceId} missing — apply its migration first`);
  }

  let totalOk = 0;
  let totalBad = 0;
  for (const file of (await readdir(book.draftsDir)).filter((f) => f.endsWith(".json"))) {
    const slug = file.replace(/\.json$/, "");
    if (only && slug !== only) continue;
    const locate = await book.open(slug);
    const drafts = JSON.parse(await readFile(path.join(book.draftsDir, file), "utf8")) as Draft[];
    const isTopic = TOPIC_SLUGS.has(slug);
    const pid = isTopic ? null : placeId.get(slug);
    if (!isTopic && !pid) {
      console.warn(`skip ${slug}: no place row`);
      continue;
    }

    // Claims already reviewed (verified/rejected) for this place: a draft
    // quoting the same passage would duplicate the reviewer's decision.
    const reviewedQ = db.from("claims").select("quote_ar").neq("status", "pending");
    const { data: reviewed } = await (isTopic ? reviewedQ.is("place_id", null).eq("topic", slug) : reviewedQ.eq("place_id", pid!));
    const reviewedQuotes = (reviewed ?? []).map((r) => squash(r.quote_ar ?? "")).filter((q) => q.length >= 20);
    let duplicates = 0;

    const rows: TablesInsert<"claims">[] = [];
    const problems: string[] = [];
    drafts.forEach((d, i) => {
      const where = `#${i} (${d.paragraph != null ? `P${d.paragraph}` : `p.${d.page}`})`;
      const at = locate(d);
      if (typeof at === "string") return problems.push(`${where}: ${at}`);
      if (!d.text_ar?.trim()) return problems.push(`${where}: empty text_ar`);
      if (!KINDS.has(d.kind)) return problems.push(`${where}: bad kind ${d.kind}`);
      if (!LEVELS.has(d.content_level)) return problems.push(`${where}: bad level ${d.content_level}`);
      const q = squash(d.quote_ar ?? "");
      if (q.length < 20) return problems.push(`${where}: quote too short`);
      if (!squash(at.text).includes(q)) return problems.push(`${where}: quote not found verbatim: «${d.quote_ar.slice(0, 60)}…»`);
      if (book.ownWords) {
        const run = copiedRun(d.text_ar, at.text);
        if (run) return problems.push(`${where}: copies 8+ words from the page: «${run}»`);
      }
      if (reviewedQuotes.some((r) => r.includes(q) || q.includes(r))) {
        duplicates++;
        return;
      }
      rows.push({
        place_id: pid ?? null,
        topic: isTopic ? slug : null,
        text_ar: d.text_ar.trim(),
        text_en: d.text_en?.trim() || null,
        quote_ar: d.quote_ar.trim(),
        source_id: sourceId,
        vol: at.vol,
        page: at.page,
        samarrai_ref: at.samarrai_ref,
        needs_samarrai_check: book.needsSamarrai,
        hadith_ref: d.hadith_ref?.trim() || null,
        grading: d.grading?.trim() || null,
        kind: d.kind,
        content_level: d.content_level,
        themes: d.themes ?? [],
        status: "pending",
      });
    });

    totalOk += rows.length;
    totalBad += problems.length;
    console.log(`${slug}: ${rows.length} valid, ${problems.length} rejected, ${duplicates} already reviewed`);
    for (const pr of problems) console.log(`   ✗ ${pr}`);
    if (dryRun) continue;

    if (replace) {
      // Only this book's pending drafts: another book's drafts for the place stay.
      const del = db.from("claims").delete().eq("status", "pending").eq("source_id", sourceId);
      const { error } = await (isTopic ? del.is("place_id", null).eq("topic", slug) : del.eq("place_id", pid!));
      if (error) throw error;
    }
    if (rows.length) {
      const { error } = await db.from("claims").insert(rows);
      if (error) throw error;
    }
  }
  console.log(`\ntotal: ${totalOk} ${dryRun ? "valid (dry run, nothing written)" : "imported"}, ${totalBad} rejected by validation`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
