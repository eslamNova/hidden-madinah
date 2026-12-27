"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { MessageCircle } from "lucide-react";
import { dirOf } from "@/lib/i18n";
import { AneesFace } from "./AneesFace";
import { useAnees, type AneesTarget } from "./AneesProvider";

/**
 * أنيس's introduction card on a page about a place or a journey stop. It also
 * tells the floating أنيس (AneesProvider, in the root layout) what this page
 * is about, so his answers use this place's sources; leaving the page puts him
 * back in the general context.
 */
export function AneesCard({ place, journey, stop, name }: AneesTarget) {
  const t = useTranslations("anees");
  const tGuide = useTranslations("guide");
  const { chat, lang, setPageTarget, openSheet } = useAnees();

  useEffect(() => {
    setPageTarget({ place, journey, stop, name });
    return () => setPageTarget(null);
  }, [place, journey, stop, name, setPageTarget]);

  const suggestions = [
    name ? t("askPlace", { name }) : tGuide("suggestStory"),
    tGuide("suggestNext"),
    tGuide("suggestElderly"),
  ];

  return (
    <section
      aria-labelledby="anees-title"
      lang={lang}
      dir={dirOf(lang)}
      className="space-y-4 rounded-3xl border border-ink/10 bg-surface p-5 shadow-sm"
    >
      <div className="flex items-start gap-4">
        <AneesFace mood={chat.mood} talking={chat.talking} className="anees-bob h-20 w-20 shrink-0" />
        <div className="space-y-2">
          <h2 id="anees-title" className="text-xl">
            {t("title")}
          </h2>
          <p className="leading-relaxed text-muted">{t("intro")}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              openSheet();
              // The page target may not have reached the chat yet on a very fast tap: pass it.
              void chat.ask(s, { place, journey, stop });
            }}
            className="min-h-11 rounded-full border border-ink/15 bg-sand/50 px-4 py-2 text-start font-medium"
          >
            {s}
          </button>
        ))}
        <button
          type="button"
          onClick={openSheet}
          className="flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 py-2 font-semibold text-paper"
        >
          <MessageCircle aria-hidden="true" className="h-5 w-5" />
          {t("ask")}
        </button>
      </div>
      <p className="text-sm text-muted">{tGuide("disclosure")}</p>
      {lang !== "ar" && <p className="text-sm text-muted">{tGuide("translationDisclosure")}</p>}
    </section>
  );
}
