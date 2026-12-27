/**
 * import-drafts — loads new content into the database for the owner's review.
 * Nothing it writes is public: claims go in as `pending`, journeys unpublished
 * with pending stops and quiz items.
 *
 *   npx tsx scripts/import-drafts.mts relations                  # content/relations/claims.json
 *   npx tsx scripts/import-drafts.mts journeys <dir>             # <dir>/*.json, with text in ar, en and ur
 *
 * Re-running skips what is already there. The Urdu texts are added to
 * content/i18n/ur.json, and each new journey is written to
 * content/journeys/<slug>.json in the format import-journeys.ts reads.
 */
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database, Enums } from "../src/lib/database.types";
import { sourceHash } from "../src/lib/i18n-content";

dotenv.config({ path: ".env.local", quiet: true });
const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

const readJson = async <T,>(f: string) => JSON.parse(await readFile(f, "utf8")) as T;
const UR = "content/i18n/ur.json";
type UrFile = Record<"journeys" | "claims" | "quiz", Record<string, unknown>>;
const entry = (ar: string, ur: string) => ({ text: ur.trim(), src: sourceHash(ar) });
const saveUr = (ur: UrFile) => writeFile(UR, JSON.stringify(ur, null, 2) + "\n", "utf8");

/** The books the relations claims come from. */
const BOOKS: Record<number, Database["public"]["Tables"]["sources"]["Insert"]> = {
  1681: { id: "bukhari", title_ar: "صحيح البخاري", title_en: "Sahih al-Bukhari", author_ar: "محمد بن إسماعيل البخاري (ت 256هـ)", author_en: "Muhammad ibn Isma'il al-Bukhari (d. 256 AH)", edition_ar: "الطبعة السلطانية، بولاق، 1311هـ (نص تراث، الكتاب 1681)", url: "https://app.turath.io/book/1681" },
  1727: { id: "muslim", title_ar: "صحيح مسلم", title_en: "Sahih Muslim", author_ar: "مسلم بن الحجاج النيسابوري (ت 261هـ)", author_en: "Muslim ibn al-Hajjaj (d. 261 AH)", edition_ar: "نص تراث، الكتاب 1727", url: "https://app.turath.io/book/1727" },
  25794: { id: "musnad-ahmad", title_ar: "مسند الإمام أحمد", title_en: "Musnad Ahmad", author_ar: "أحمد بن حنبل (ت 241هـ)", author_en: "Ahmad ibn Hanbal (d. 241 AH)", edition_ar: "نص تراث، الكتاب 25794", url: "https://app.turath.io/book/25794" },
};

async function placeIds() {
  const { data, error } = await db.from("places").select("id, slug");
  if (error) throw error;
  return new Map(data.map((p) => [p.slug, p.id]));
}

type Relation = {
  about: string; text_ar: string; text_en: string; text_ur: string; quote_ar: string;
  kind: Enums<"claim_kind">; content_level: Enums<"content_level">; themes: string[];
  hadith_ref: string; grading: string; book_id: number; vol: number | null; page: number;
};

async function relations() {
  const drafts = await readJson<Relation[]>("content/relations/claims.json");
  const places = await placeIds();
  const { error: srcErr } = await db.from("sources").upsert(Object.values(BOOKS), { onConflict: "id", ignoreDuplicates: true });
  if (srcErr) throw srcErr;
  const { data: have, error } = await db.from("claims").select("text_ar").in("source_id", Object.values(BOOKS).map((b) => b.id));
  if (error) throw error;
  const known = new Set(have.map((c) => c.text_ar));
  const ur = await readJson<UrFile>(UR);
  let added = 0;
  for (const d of drafts) {
    if (known.has(d.text_ar)) continue;
    const place = d.about === "nabawi" ? null : places.get(d.about);
    if (place === undefined) throw new Error(`unknown place ${d.about}`);
    const { data: row, error: insErr } = await db
      .from("claims")
      .insert({
        place_id: place, topic: place ? null : "nabawi", text_ar: d.text_ar, text_en: d.text_en, en_reviewed: false,
        source_id: BOOKS[d.book_id].id, vol: d.vol, page: d.page, quote_ar: d.quote_ar, hadith_ref: d.hadith_ref, grading: d.grading,
        needs_samarrai_check: false, content_level: d.content_level, kind: d.kind, themes: d.themes, status: "pending",
      })
      .select("id")
      .single();
    if (insErr) throw insErr;
    ur.claims[String(row.id)] = entry(d.text_ar, d.text_ur);
    added++;
  }
  await saveUr(ur);
  console.log(`relations: ${added} claims added as pending, ${drafts.length - added} already there`);
}

type Tri<K extends string> = Record<`${K}_ar` | `${K}_en` | `${K}_ur`, string>;
type Stop = Tri<"script"> & Tri<"human_moment"> & Tri<"reflection"> & {
  sort_order: number; place_slug: string | null; title_ar: string | null; title_en: string | null; title_ur: string | null;
  script_kids_ar: string; script_kids_ur: string; claim_ids: number[];
};
type Journey = Tri<"title"> & Tri<"subtitle"> & Tri<"theme"> & Tri<"intro"> & {
  slug: string; duration_min: number; mode: string; tags: string[]; stops: Stop[];
  quiz: (Tri<"question"> & { options_ar: string[]; options_en: string[]; options_ur: string[]; answer_index: number; explanation_claim_id: number })[];
};

async function journeys(dir: string) {
  const places = await placeIds();
  const { data: all, error } = await db.from("journeys").select("slug, sort_order");
  if (error) throw error;
  let order = Math.max(0, ...all.map((j) => j.sort_order));
  const ur = await readJson<UrFile>(UR);
  for (const file of (await readdir(dir)).filter((f) => f.endsWith(".json")).sort()) {
    const j = await readJson<Journey>(path.join(dir, file));
    if (all.some((x) => x.slug === j.slug)) {
      console.log(`${j.slug}: already there, skipped`);
      continue;
    }
    const cited = [...new Set(j.stops.flatMap((s) => s.claim_ids))];
    const { data: ok, error: cErr } = await db.from("claims").select("id").in("id", cited).eq("status", "verified");
    if (cErr) throw cErr;
    if (ok.length !== cited.length) throw new Error(`${j.slug}: cites claims that are not verified`);

    const { data: row, error: jErr } = await db
      .from("journeys")
      .insert({
        slug: j.slug, title_ar: j.title_ar, title_en: j.title_en, subtitle_ar: j.subtitle_ar, subtitle_en: j.subtitle_en,
        intro_ar: j.intro_ar, intro_en: j.intro_en, theme_ar: j.theme_ar, theme_en: j.theme_en,
        duration_min: j.duration_min, mode: j.mode, tags: j.tags, sort_order: ++order, is_published: false,
      })
      .select("id")
      .single();
    if (jErr) throw jErr;
    const { data: stops, error: sErr } = await db
      .from("journey_stops")
      .insert(
        j.stops.map((s) => ({
          journey_id: row.id, sort_order: s.sort_order, place_id: s.place_slug ? places.get(s.place_slug)! : null,
          title_ar: s.title_ar, title_en: s.title_en, script_ar: s.script_ar, script_en: s.script_en, script_kids_ar: s.script_kids_ar,
          human_moment_ar: s.human_moment_ar, human_moment_en: s.human_moment_en, reflection_ar: s.reflection_ar, reflection_en: s.reflection_en,
          claim_ids: s.claim_ids, status: "pending" as const,
        }))
      )
      .select("id, sort_order");
    if (sErr) throw sErr;
    const { data: quiz, error: qErr } = await db
      .from("quiz_items")
      .insert(
        j.quiz.map((q, i) => ({
          journey_id: row.id, sort_order: i + 1, question_ar: q.question_ar, question_en: q.question_en, options_ar: q.options_ar,
          options_en: q.options_en, answer_index: q.answer_index, explanation_claim_id: q.explanation_claim_id, status: "pending" as const,
        }))
      )
      .select("id, sort_order");
    if (qErr) throw qErr;

    const t = (k: "title" | "subtitle" | "theme" | "intro") => entry(j[`${k}_ar`], j[`${k}_ur`]);
    ur.journeys[j.slug] = {
      title: t("title"), subtitle: t("subtitle"), intro: t("intro"), theme: t("theme"),
      stops: Object.fromEntries(
        j.stops.map((s) => [
          s.sort_order,
          {
            ...(s.title_ar && s.title_ur ? { title: entry(s.title_ar, s.title_ur) } : {}),
            script: entry(s.script_ar, s.script_ur), script_kids: entry(s.script_kids_ar, s.script_kids_ur),
            human_moment: entry(s.human_moment_ar, s.human_moment_ur), reflection: entry(s.reflection_ar, s.reflection_ur),
          },
        ])
      ),
    };
    for (const q of quiz) {
      const d = j.quiz[q.sort_order - 1];
      ur.quiz[q.id] = { question: entry(d.question_ar, d.question_ur), options: d.options_ar.map((o, i) => entry(o, d.options_ur[i])) };
    }
    await writeFile(
      path.join("content", "journeys", `${j.slug}.json`),
      JSON.stringify(
        {
          slug: j.slug, intro_ar: j.intro_ar, intro_en: j.intro_en,
          stops: j.stops.map((s) => ({
            stop_id: stops.find((x) => x.sort_order === s.sort_order)!.id, sort_order: s.sort_order,
            script_ar: s.script_ar, script_en: s.script_en, script_kids_ar: s.script_kids_ar,
            human_moment_ar: s.human_moment_ar, human_moment_en: s.human_moment_en, reflection_ar: s.reflection_ar, reflection_en: s.reflection_en,
            claim_ids: s.claim_ids,
          })),
          quiz: j.quiz.map(({ question_ar, question_en, options_ar, options_en, answer_index, explanation_claim_id }) => ({
            question_ar, question_en, options_ar, options_en, answer_index, explanation_claim_id,
          })),
        },
        null,
        1
      ) + "\n",
      "utf8"
    );
    await saveUr(ur);
    console.log(`${j.slug}: ${j.stops.length} stops, ${j.quiz.length} quiz items → unpublished, pending review`);
  }
}

const [what, dir] = process.argv.slice(2);
const run = what === "relations" ? relations() : what === "journeys" && dir ? journeys(dir) : Promise.reject(new Error("usage: import-drafts.mts relations | journeys <dir>"));
run.catch((err) => {
  console.error(err);
  process.exit(1);
});
