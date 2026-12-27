# Children's storybooks

One JSON file per book, shown at /kids/<slug> and, for a journey, in place of the
plain children's text of each stop. The layout follows the team's printed
children's booklet: a titled page, a round picture, narration, a talk between
the teacher and the children, one child's question, word meanings, and advice
at the end.

```jsonc
{
  "slug": "hijra",              // same as the journey, or its own name for a stand-alone story
  "journey": "hijra",           // or null
  "reviewed": false,            // only the owner sets true; false = hidden on the live site
  "title": "…", "subtitle": "…",
  "cover": "camel",             // scene, see below
  "pages": [{
    "stop": 1,                  // journey stop sort_order, or null
    "title": "…",               // short, usually a question
    "scene": "mosque",
    "blocks": [
      { "type": "tell",  "text": "…" },                       // narration
      { "type": "say",   "who": "teacher", "text": "…" },     // speech bubble
      { "type": "ask",   "who": "khadijah", "text": "…" },    // the big question banner, max one per page
      { "type": "quote", "text": "…" },                       // wording taken from a source
      { "type": "words", "items": [{ "word": "…", "meaning": "…" }] }
    ],
    "claims": [12, 15],         // verified claim ids that support the page
    "sources": []               // for facts outside the claims: [{ "book","author","vol","page","turath_book_id","turath_page_id","grading" }]
  }],
  "advice": [{ "title": "…", "text": "…" }]                   // 3–5, at the end
}
```

who: teacher, khadijah, omar, ruqayyah, nour, sufyan, juwayriyah (the children are fictional).
scene: tent, palms, mosque, well, mountain, garden, camel, trench, night, town, lantern, open-ground, wind.
A page or piece of advice with "held" is set aside and never shown.

The Prophet ﷺ and the Companions are never drawn, and never given words that are
not in the source. Text is our own wording; copyrighted books are never copied.
