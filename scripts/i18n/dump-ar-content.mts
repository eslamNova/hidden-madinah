/**
 * dump-ar-content — writes the Arabic text the other languages need translated
 * (published places, their media captions, routes, journeys and their stops,
 * verified claims, quiz items, source titles) to a JSON file, exactly as the
 * public pages display it ([VERIFY] markers stripped).
 *
 *   npx tsx scripts/i18n/dump-ar-content.mts <out.json>
 */
import { writeFile } from "node:fs/promises";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { stripVerify } from "../../src/lib/content";
import { PLACE_TEXT_FIELDS } from "../../src/lib/i18n-content";

dotenv.config({ path: ".env.local", quiet: true });

async function main() {
  const out = process.argv[2];
  if (!out) throw new Error("usage: dump-ar-content.mts <out.json>");
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

  const { data: places, error } = await db.from("places").select("*, media(id, caption_ar, sort_order)").eq("is_published", true).order("slug");
  if (error) throw error;
  const { data: routes, error: rErr } = await db.from("routes").select("slug, title_ar, description_ar").order("slug");
  if (rErr) throw rErr;
  const { data: journeys, error: jErr } = await db
    .from("journeys")
    .select("slug, title_ar, subtitle_ar, intro_ar, theme_ar, journey_stops(sort_order, title_ar, script_ar, script_kids_ar, human_moment_ar, reflection_ar)")
    .order("slug");
  if (jErr) throw jErr;
  const { data: claims, error: cErr } = await db.from("claims").select("id, text_ar").eq("status", "verified").order("id");
  if (cErr) throw cErr;
  const { data: quiz, error: qErr } = await db.from("quiz_items").select("id, question_ar, options_ar").order("id");
  if (qErr) throw qErr;
  const { data: sources, error: sErr } = await db.from("sources").select("id, title_ar, author_ar").order("id");
  if (sErr) throw sErr;
  const texts = (o: Record<string, string | null | undefined>) =>
    Object.fromEntries(Object.entries(o).flatMap(([k, v]) => {
      const t = stripVerify(v ?? null);
      return t ? [[k, t]] : [];
    }));

  const dump = {
    places: Object.fromEntries(
      (places ?? []).map((p) => {
        const fields: Record<string, string> = {};
        for (const f of PLACE_TEXT_FIELDS) {
          const v = f === "name" ? p.name_ar : stripVerify(p[`${f}_ar` as keyof typeof p] as string | null);
          if (v) fields[f] = v;
        }
        const transport = Array.isArray(p.transport_options)
          ? (p.transport_options as { mode_ar?: string; note_ar?: string }[]).map((o) => ({ mode: o.mode_ar ?? "", note: o.note_ar ?? "" }))
          : [];
        const captions = Object.fromEntries(
          ((p.media ?? []) as { id: string; caption_ar: string | null }[]).flatMap((m) => {
            const c = stripVerify(m.caption_ar);
            return c ? [[m.id, c]] : [];
          })
        );
        return [p.slug, { name_en_db: p.name_en, fields, transport, captions }];
      })
    ),
    routes: Object.fromEntries(
      (routes ?? []).map((r) => [r.slug, { title: r.title_ar, description: stripVerify(r.description_ar) ?? "" }])
    ),
    journeys: Object.fromEntries(
      (journeys ?? []).map((j) => [
        j.slug,
        {
          ...texts({ title: j.title_ar, subtitle: j.subtitle_ar, intro: j.intro_ar, theme: j.theme_ar }),
          stops: Object.fromEntries(
            [...(j.journey_stops ?? [])]
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((st) => [
                String(st.sort_order),
                texts({ title: st.title_ar, script: st.script_ar, script_kids: st.script_kids_ar, human_moment: st.human_moment_ar, reflection: st.reflection_ar }),
              ])
          ),
        },
      ])
    ),
    claims: Object.fromEntries((claims ?? []).map((c) => [String(c.id), c.text_ar])),
    quiz: Object.fromEntries((quiz ?? []).map((q) => [q.id, { question: q.question_ar, options: q.options_ar }])),
    sources: Object.fromEntries((sources ?? []).map((x) => [x.id, texts({ title: x.title_ar, author: x.author_ar })])),
  };
  await writeFile(out, JSON.stringify(dump, null, 2), "utf8");
  console.log(
    `places ${Object.keys(dump.places).length}, routes ${Object.keys(dump.routes).length}, journeys ${Object.keys(dump.journeys).length}, claims ${Object.keys(dump.claims).length}, quiz ${Object.keys(dump.quiz).length}, sources ${Object.keys(dump.sources).length} → ${out}`
  );
}
main();
