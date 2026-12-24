-- 010 — A second book for claims: «مختصر فضائل المدينة المنورة».
-- Paste into Supabase → SQL editor → Run (idempotent).
--
-- Claims from it are drafted from the owner's copy (scripts/import-claims.ts
-- --source khatir-fadail), cited by printed page (vol stays null: one volume),
-- reviewed in /admin/claims like every other claim, and reach visitors through
-- قنديل, whose citations name the book. The pages labelled «وفاء الوفاء» keep
-- showing only Wafa al-Wafa claims (WAFA_SOURCE_IDS in src/lib/constants.ts).
insert into sources (id, title_ar, title_en, author_ar, author_en, edition_ar, edition_en, url, notes_ar) values
  ('khatir-fadail',
   'مختصر فضائل المدينة المنورة', 'Mukhtasar Fada''il al-Madinah al-Munawwarah',
   'أ.د. خليل بن إبراهيم ملا خاطر', 'Prof. Khalil ibn Ibrahim Mulla Khatir',
   'الطبعة الخامسة، 1430هـ (سلسلة المدرسة المدنية 14)', '5th ed., 1430 AH (al-Madrasa al-Madaniyya series, 14)',
   null,
   'كتاب معاصر يجمع نصوص فضائل المدينة مع تخريج أحاديثها؛ تُنقل منه المعلومة بصياغتنا مع الإحالة إلى الصفحة وإلى مصدر الحديث الأصلي. المؤلف محفوظ الحقوق: لا يُنشر نصه.')
on conflict (id) do nothing;
