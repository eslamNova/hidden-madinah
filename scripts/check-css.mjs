/**
 * Runs after `next build` and fails it when the built CSS is out of date: a
 * restored build cache once shipped new pages with an old stylesheet, and the
 * site's icons filled the screen. Every size class of the floating أنيس button
 * and the last rules of globals.css must be in the output.
 */
import { readFileSync, readdirSync } from "node:fs";

const dir = ".next/static/css";
const css = readdirSync(dir).filter((f) => f.endsWith(".css")).map((f) => readFileSync(`${dir}/${f}`, "utf8")).join("\n");
const missing = ["4.25rem", "data-kids-heading", "anees-shine", "faf6ea", ".w-56"].filter((s) => !css.includes(s));
if (missing.length) {
  console.error(`Stale CSS in the build, missing: ${missing.join(", ")}. Delete .next and build again.`);
  process.exit(1);
}
console.log("CSS is up to date.");
