import { test } from "node:test";
import assert from "node:assert/strict";
import { dirOf, hasTwin, langOf, languageAlternates, localizeHref, pathLang, stripLang } from "./i18n";

test("paths: Arabic at the root, English under /en, Urdu under /ur", () => {
  assert.equal(pathLang("/places/masjid-quba"), "ar");
  assert.equal(pathLang("/en/places"), "en");
  assert.equal(pathLang("/ur"), "ur");
  assert.equal(pathLang("/urdu-guide"), "ar"); // a prefix only as a whole segment
  assert.equal(stripLang("/ur/places/masjid-quba"), "/places/masjid-quba");
  assert.equal(stripLang("/ur"), "/");
  assert.equal(stripLang("/en/plan"), "/plan");
  assert.equal(localizeHref("/plan?from=x", "ur"), "/ur/plan?from=x");
  assert.equal(localizeHref("/", "ur"), "/ur");
  assert.equal(localizeHref("/en/places", "ur"), "/ur/places");
  assert.equal(localizeHref("/ur/places", "ar"), "/places");
  assert.equal(localizeHref("/admin", "ur"), "/admin"); // no twin
  assert.equal(hasTwin("/ur/journeys/hijra"), true);
});

test("locale strings and direction", () => {
  assert.equal(langOf("ur-u-nu-latn"), "ur");
  assert.equal(langOf("ar-u-nu-latn"), "ar");
  assert.equal(langOf("en"), "en");
  assert.equal(dirOf("ur"), "rtl");
  assert.equal(dirOf("en"), "ltr");
});

test("hreflang lists only the languages a page exists in", () => {
  const all = languageAlternates("/places/masjid-quba", "ur");
  assert.equal(all.canonical, "/ur/places/masjid-quba");
  assert.deepEqual(Object.keys(all.languages).sort(), ["ar", "en", "ur", "x-default"]);
  const some = languageAlternates("/journeys/hijra", "ar", ["ar", "ur"]);
  assert.deepEqual(Object.keys(some.languages).sort(), ["ar", "ur", "x-default"]);
});
