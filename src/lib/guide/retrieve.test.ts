import assert from "node:assert/strict";
import { test } from "node:test";
import { mentionedPlaces, rankClaims } from "./retrieve";

const places = [
  { slug: "masjid-quba", name_ar: "مسجد قباء", name_en: "Quba Mosque" },
  { slug: "jabal-al-rumah", name_ar: "جبل الرماة وميدان سيد الشهداء", name_en: "Archers' Hill" },
  { slug: "bir-ghars", name_ar: "بئر غرس", name_en: "Ghars Well" },
];
const named = (q: string) => mentionedPlaces(q, places).map((p) => p.slug);

test("finds the places a question names, in three languages", () => {
  assert.deepEqual(named("كيف أصل لقباء؟"), ["masjid-quba"]);
  assert.deepEqual(named("ما قصة جبل أحد وبئر غرس"), ["jabal-al-rumah", "bir-ghars"]);
  assert.deepEqual(named("How far is Quba from Uhud?"), ["masjid-quba", "jabal-al-rumah"]);
  assert.deepEqual(named("مسجدِ قبا کتنی دور ہے؟"), ["masjid-quba"]);
  assert.deepEqual(named("هل يوجد أحد هنا؟"), []);
});

test("ranks claims by the question's rare words and returns none without a match", () => {
  const claims = [
    { id: 1, text_ar: "كان النبي ﷺ يأتي قباء كل سبت راكبًا وماشيًا", text_en: null },
    { id: 2, text_ar: "حمل سلمان الفارسي رأيه في حفر الخندق", text_en: "Salman advised digging the trench" },
    { id: 3, text_ar: "غسل من ماء بئر غرس", text_en: null },
  ];
  assert.equal(rankClaims("من أشار بحفر الخندق؟ سلمان؟", claims, { limit: 5 })[0]?.id, 2);
  assert.deepEqual(rankClaims("ما عاصمة فرنسا؟", claims, { limit: 5 }), []);
});
