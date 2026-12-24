/**
 * tts — records narration texts with ElevenLabs. Runs locally only: the key
 * (ELEVENLABS_API_KEY) stays in .env.local and is never needed on Vercel.
 *
 *   npx tsx scripts/audio/tts.mts [names or .txt paths…] [--all-ar] [--out my_data/tts/mp3]
 *                                 [--voice <id>] [--model eleven_v4] [--force] [--dry-run]
 *
 * Texts come from my_data/tts/<name>.txt (scripts/audio/export-narration.mts).
 * --all-ar records every Arabic text (*-ar.txt). Each text becomes
 * <out>/<name>.mp3; an MP3 already there is skipped unless --force, so a
 * stopped run resumes where it left off. Prints the characters sent and the
 * credits the account reports used.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local", quiet: true });

const args = process.argv.slice(2);
const opt = (name: string, fallback: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const flag = (name: string) => args.includes(name);
const TEXTS = "my_data/tts";
const OUT = opt("--out", path.join(TEXTS, "mp3"));
const VOICE = opt("--voice", "xvhpbk8otnNHtT3fjCpr"); // «Omar – Premium Arabic Voice» (Modern Standard Arabic narrator)
const MODEL = opt("--model", "eleven_v4");
const FORMAT = "mp3_44100_96";
const valueOpts = new Set(["--out", "--voice", "--model"]);
const positional = args.filter((a, i) => !a.startsWith("--") && !valueOpts.has(args[i - 1]));

const key = process.env.ELEVENLABS_API_KEY;
if (!key) throw new Error("ELEVENLABS_API_KEY missing in .env.local");
const headers = { "xi-api-key": key };

async function creditsUsed(): Promise<{ used: number; limit: number }> {
  const s = await (await fetch("https://api.elevenlabs.io/v1/user/subscription", { headers })).json();
  return { used: s.character_count, limit: s.character_limit };
}

async function main() {
  let names = positional.map((p) => path.basename(p).replace(/\.(txt|mp3)$/, ""));
  if (flag("--all-ar")) names = (await readdir(TEXTS)).filter((f) => f.endsWith("-ar.txt")).map((f) => f.slice(0, -4));
  if (!names.length) throw new Error("nothing to record: pass names (e.g. hijra-1-kids-ar) or --all-ar");
  await mkdir(OUT, { recursive: true });

  const todo: { name: string; text: string }[] = [];
  for (const name of names) {
    const target = path.join(OUT, `${name}.mp3`);
    if (existsSync(target) && !flag("--force")) continue;
    const text = (await readFile(path.join(TEXTS, `${name}.txt`), "utf8")).trim();
    if (text) todo.push({ name, text });
  }
  const chars = todo.reduce((a, t) => a + t.text.length, 0);
  const before = await creditsUsed();
  console.log(`${todo.length} to record, ${chars.toLocaleString("en")} characters · ${MODEL} · voice ${VOICE} · balance ${(before.limit - before.used).toLocaleString("en")} credits`);
  if (flag("--dry-run") || !todo.length) return;
  if (chars > before.limit - before.used) throw new Error("not enough credits for this batch: record fewer files or wait for the monthly reset");

  for (const [i, t] of todo.entries()) {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=${FORMAT}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text: t.text, model_id: MODEL }),
    });
    if (!res.ok || !res.headers.get("content-type")?.includes("audio")) {
      throw new Error(`${t.name}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
    }
    const audio = Buffer.from(await res.arrayBuffer());
    await writeFile(path.join(OUT, `${t.name}.mp3`), audio);
    console.log(`  ${i + 1}/${todo.length} ${t.name}.mp3  ${t.text.length} chars  ${(audio.length / 1024).toFixed(0)} KB`);
  }
  const after = await creditsUsed();
  console.log(`done · credits used ${(after.used - before.used).toLocaleString("en")} · left ${(after.limit - after.used).toLocaleString("en")}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
