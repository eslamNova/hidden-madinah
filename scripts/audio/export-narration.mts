/**
 * export-narration — writes every text the site can play as a recording to
 * one .txt file per audio file (recorded with scripts/audio/tts.mts, or by
 * hand in ElevenLabs), plus an index.
 *
 *   npx tsx scripts/audio/export-narration.mts [outDir=my_data/tts]
 *
 * File names are the names the recorded MP3s must have (same name, .mp3):
 *   <journey>-<stop>-ar / -kids-ar / -en   a journey stop's narration
 *   <journey>-<stop>-moment-ar             the stop's «لحظة إنسانية»
 *   <journey>-<stop>-reflection-ar         the stop's «تأمّل»
 *   <journey>-intro-ar                     the journey's introduction
 *   place-<slug>-ar                        a place page: summary, quote, story, virtue
 * The text is exactly what the site shows, made speakable: ﷺ written out,
 * Quran brackets and guillemets dropped (the words stay), [VERIFY] markers
 * removed as on the page.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { stripVerify } from "../../src/lib/content";

dotenv.config({ path: ".env.local", quiet: true });

const speakable = (text: string, lang: "ar" | "en") =>
  (stripVerify(text) ?? "")
    .replace(/\s*ﷺ/g, lang === "ar" ? " صلى الله عليه وسلم" : " (peace be upon him)")
    .replace(/[﴿﴾«»]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();

/** The home page story's narration, panel by panel (approved by the owner 2026-12-24). */
const HOME = {
  open: "حول المسجد النبوي في المدينة المنورة أماكنُ شهدت أيام السيرة: مساجدُ صلّى فيها النبيُّ ﷺ، وآبارٌ شرب من مائها، وبساتينُ ومعالمُ مرّ بها أصحابه. يمرّ بها كثيرٌ من الزوّار ولا يعرفون قصتها. مزاراتُ المدينة يدلّك عليها، ويحكي لك خبرها من المصادر الموثوقة.",
  categories: "اختر ما تحب أن تزوره: مساجدَ أثرية، أو آبارًا، أو بساتين، أو مواقعَ تاريخية. لكل مكانٍ صفحتُه: قصتُه وفضلُه وصورُه، وكيف تصل إليه.",
  routes: "وإن شئت فامشِ مع السيرة في جولةٍ منسّقة، تنتقل فيها من محطةٍ إلى محطة، ويُروى لك عند كل محطةٍ ما جرى فيها.",
  closing: "وفي الطريق معك قنديل: اسأله عن أي مكان، فيجيبك مما في المصادر، ويقول لك بصراحة إن لم يجد جوابًا. ابدأ رحلتك في مزارات المدينة.",
};

type Item = { name: string; text: string | null | undefined; lang: "ar" | "en"; label: string; where: string };

async function main() {
  const out = process.argv[2] ?? "my_data/tts";
  await mkdir(out, { recursive: true });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: journeys, error } = await db
    .from("journeys")
    .select("slug, title_ar, title_en, intro_ar, is_published, sort_order, journey_stops(sort_order, title_ar, title_en, script_ar, script_kids_ar, script_en, human_moment_ar, reflection_ar, places(name_ar, name_en))")
    .order("sort_order");
  if (error) throw error;
  const { data: places, error: placesErr } = await db
    .from("places")
    .select("slug, name_ar, summary_ar, featured_quote_ar, featured_quote_source_ar, story_ar, virtue_ar")
    .eq("is_published", true)
    .order("slug");
  if (placesErr) throw placesErr;

  const sections: { title: string; items: Item[] }[] = [];
  for (const j of journeys ?? []) {
    const stops = [...(j.journey_stops ?? [])].sort((a, b) => a.sort_order - b.sort_order);
    const items: Item[] = [{ name: `${j.slug}-intro-ar`, text: j.intro_ar, lang: "ar", label: "Arabic — journey introduction", where: "—" }];
    for (const s of stops) {
      const place = (s.places as { name_ar: string; name_en: string | null } | null) ?? null;
      const where = `${s.sort_order}. ${s.title_ar || place?.name_ar || `stop ${s.sort_order}`}`;
      const base = `${j.slug}-${s.sort_order}`;
      items.push(
        { name: `${base}-ar`, text: s.script_ar, lang: "ar", label: "Arabic", where },
        { name: `${base}-kids-ar`, text: s.script_kids_ar, lang: "ar", label: "Arabic — children's version", where },
        { name: `${base}-moment-ar`, text: s.human_moment_ar, lang: "ar", label: "Arabic — human moment", where },
        { name: `${base}-reflection-ar`, text: s.reflection_ar, lang: "ar", label: "Arabic — reflection", where },
        { name: `${base}-en`, text: s.script_en, lang: "en", label: "English", where },
      );
    }
    sections.push({ title: `${j.is_published ? "★ PUBLISHED — record first: " : "Draft (not published yet): "}${j.title_ar} — ${j.title_en ?? ""} (${j.slug})`, items });
  }
  sections.push({
    title: "Place pages (one recording each: summary, quote, story, virtue)",
    items: (places ?? []).map((p) => {
      const quote = stripVerify(p.featured_quote_ar);
      const source = stripVerify(p.featured_quote_source_ar);
      // A quote the summary already recites is not read twice.
      const bare = (s: string | null | undefined) => (s ?? "").replace(/[ً-ْٰ«»﴿﴾]/g, "").replace(/\s+/g, " ").trim();
      const quoted = quote && bare(p.summary_ar).includes(bare(quote));
      const parts = [p.summary_ar, quote && !quoted && (source ? `${quote}\n${source}.` : quote), p.story_ar, p.virtue_ar];
      return {
        name: `place-${p.slug}-ar`,
        text: parts.map((t) => stripVerify(t)).filter(Boolean).join("\n\n"),
        lang: "ar" as const,
        label: "Arabic — place page",
        where: p.name_ar,
      };
    }),
  });

  // The home page story: one clip per panel (StoryLanding plays them in
  // order). Place panels rotate, so every place gets its own short clip.
  sections.push({
    title: "Home page story (one clip per panel)",
    items: [
      ...Object.entries(HOME).map(([key, text]) => ({ name: `home-${key}-ar`, text, lang: "ar" as const, label: "Arabic — home story", where: key })),
      ...(places ?? []).map((p) => ({
        name: `home-place-${p.slug}-ar`,
        text: [p.name_ar, stripVerify(p.summary_ar)].filter(Boolean).join(".\n"),
        lang: "ar" as const,
        label: "Arabic — home story place panel",
        where: p.name_ar,
      })),
    ],
  });

  const rows: string[] = [];
  let files = 0;
  let chars = 0;
  for (const sec of sections) {
    rows.push(`\n## ${sec.title}\n`, "| File (save the MP3 with this exact name) | Where | Language | Characters |", "|---|---|---|---|");
    for (const it of sec.items) {
      if (!it.text?.trim()) continue;
      const body = speakable(it.text, it.lang);
      if (!body) continue;
      await writeFile(path.join(out, `${it.name}.txt`), body + "\n", "utf8");
      rows.push(`| \`${it.name}.mp3\` | ${it.where} | ${it.label} | ${body.length} |`);
      files++;
      chars += body.length;
    }
  }

  const index = [
    "# Narration texts for recording",
    "",
    "Each `.txt` file in this folder is one recording: `npx tsx scripts/audio/tts.mts` records them with ElevenLabs into `my_data/tts/mp3/` (or paste a text into ElevenLabs and save the MP3 with the **same name**, only the extension changes). Then `npm run audio:install`.",
    "",
    `${files} recordings, ${chars.toLocaleString("en")} characters in total.`,
    "",
    "Use one voice for all Arabic files and one for all English files.",
    ...rows,
    "",
  ].join("\n");
  await writeFile(path.join(out, "INDEX.md"), index, "utf8");
  console.log(`${files} files, ${chars} chars → ${out}`);
}
main();
