# Urdu style guide — Mazarat Madinah

For everyone translating the site into Urdu (people and AI agents). The Arabic
is the source of truth; the English, where it exists, only helps with meaning.

## Readers

Pilgrims and visitors from Pakistan and India, many of them elderly, reading on
a phone at the place itself. Write clear, standard Urdu (the Urdu of a good
newspaper or a carefully written Islamic book for the general public): warm,
respectful (always آپ), short sentences. Avoid heavy Persian or Arabic words
when a common Urdu word exists, but use the Islamic vocabulary Urdu readers
already know (صحابہ کرام، غزوہ، ہجرت، سیرت، فضیلت، زیارت).

## Faithfulness

- Translate the meaning faithfully. Never add a fact, a date, a number, a
  hadith, a grading or a virtue that is not in the Arabic. Never drop one.
- If the Arabic says something is uncertain («قيل», «يُروى», «في رواية»), keep
  the uncertainty («کہا جاتا ہے», «روایت ہے», «ایک روایت میں ہے»).
- If a passage is unclear, translate it as literally as reads well and note
  the key in your notes file. Don't guess.

## Quran, hadith and honorifics

- Quran verses (inside ﴿ ﴾): keep the Arabic exactly as it is, then the Urdu
  meaning in parentheses: ﴿…﴾ (ترجمہ: …).
- Hadith wording inside «»: translate it into Urdu, keep the «».
- References: «رواه البخاري (1189)» → «صحیح بخاری (1189)»; مسلم → صحیح مسلم;
  الترمذي → جامع ترمذی; أبو داود → سنن ابی داؤد; النسائي → سنن نسائی;
  ابن ماجه → سنن ابن ماجہ; أحمد → مسند احمد. Gradings: صحیح، حسن، ضعیف.
- ﷺ stays ﷺ. After companions: رضی اللہ عنہ / عنہا / عنہم. After prophets:
  علیہ السلام. Allah: اللہ تعالیٰ where the Arabic has تعالى.

## Names

| Arabic | Urdu |
|---|---|
| المدينة المنورة | مدینہ منورہ |
| المسجد النبوي | مسجدِ نبوی |
| مسجد قباء | مسجدِ قبا |
| مسجد القبلتين | مسجدِ قبلتین |
| مسجد الجمعة | مسجدِ جمعہ |
| جبل أحد | جبلِ احد (احد پہاڑ) |
| جبل الرماة | جبلِ رماۃ (تیر اندازوں کی پہاڑی) |
| المساجد السبعة | مساجدِ سبعہ (سات مساجد) |
| مسجد الفتح | مسجدِ فتح |
| بئر غرس | بئرِ غرس |
| بئر عثمان / رومة | بئرِ عثمان (بئرِ رومہ) |
| بستان المستظل | بستانِ مستظل |
| مسجد أبي بكر الصديق | مسجدِ ابوبکر صدیق |
| مسجد العصبة | مسجدِ عصبہ |
| مسجد بني أنيف | مسجدِ بنی انیف |
| غزوة أحد / الخندق | غزوۂ احد / غزوۂ خندق |
| الهجرة | ہجرت |
| النبي ﷺ / رسول الله ﷺ | نبی کریم ﷺ / رسول اللہ ﷺ |
| الأنصار / المهاجرون | انصار / مہاجرین |
| أنيس (the site's guide) | انیس |
| مزارات المدينة (the site's name) | keep it as «مزارات المدينة» |
| وفاء الوفاء للسمهودي | «وفاء الوفاء» (علامہ سمہودی) |
| السامرائي | السامرائی |
| مختصر فضائل المدينة | «مختصر فضائل المدينة» |

Other people's names: the usual Urdu spelling (عمر بن خطاب، عثمان بن عفان،
ابو ایوب انصاری، حمزہ بن عبدالمطلب، مصعب بن عمیر، سعد بن معاذ).

## Writing

- Urdu letters, not Arabic ones: ی not ي, ک not ك, ہ/ۃ not ة (Arabic letters
  are fine only inside a kept Quran verse or a kept title in «»).
- Punctuation: full stop ۔ , comma ، , question mark ؟ .
- Digits: Western 0–9, exactly as in the Arabic (1189, 5 کلومیٹر, 30 منٹ).
- Units: کلومیٹر، میٹر، منٹ، گھنٹہ، ریال.
- Hijri years: «سنہ 2 ہجری» / «2ھ».
- The children's version (script_kids): very simple Urdu for a 7–10 year old.

## Interface strings (messages)

- Keep every key. Translate only the values.
- Keep placeholders exactly: {name}, {count}, {n}, {total}… Never translate
  or rename what is inside the braces.
- ICU plurals: keep the structure, translate the words inside:
  `{count, plural, one {# جگہ} other {# جگہیں}}`. Urdu needs only `one` and
  `other`; drop Arabic-only categories (zero, two, few, many) unless the
  English has them.
- Keep HTML-like tags (<b>…</b>, <link>…</link>) and their names exactly.
- Buttons: short (ایک دو لفظ). Labels for screen readers: complete phrases.
