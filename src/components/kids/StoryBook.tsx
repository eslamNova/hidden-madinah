"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import Link from "@/components/i18n/Link";
import type { KidsBook } from "@/lib/kids";
import { PageTitle, StoryPage } from "./StoryPage";

/** Reads a storybook one page at a time, ending with the teacher's advice. */
export function StoryBook({ book }: { book: KidsBook }) {
  const t = useTranslations("kids");
  const [n, setN] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  const total = book.pages.length + 1;
  const last = n === total - 1;

  // Each turn of the page starts at its title, for eyes and screen readers alike.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    root.current?.scrollIntoView({ block: "start" });
    root.current?.querySelector<HTMLElement>("[data-kids-heading]")?.focus({ preventScroll: true });
  }, [n]);

  return (
    <div ref={root} className="scroll-mt-4 space-y-5">
      <p className="text-center font-medium text-muted">{t("page", { n: n + 1, total })}</p>
      {last ? (
        <div className="space-y-5 rounded-3xl border border-[#e2cf9f] bg-[#faf6ea] p-5 text-[#2e2e33] shadow-sm sm:p-8">
          <PageTitle>{t("advice")}</PageTitle>
          <ol className="space-y-3">
            {book.advice.map((a, i) => (
              <li key={a.title} className="flex gap-3 rounded-2xl border-e-4 border-[#a9743f] bg-[#f6e6c8] p-4">
                <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#143d28] font-bold text-[#faf6ef]">
                  <span className="ltr-nums leading-none">{i + 1}</span>
                </span>
                <div>
                  <p className="text-lg font-bold text-[#143d28]">{a.title}</p>
                  <p className="text-lg leading-loose">{a.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <StoryPage page={book.pages[n]} />
      )}
      <nav aria-label={book.title} className="flex gap-3">
        {n > 0 && (
          <button
            type="button"
            onClick={() => setN(n - 1)}
            className="flex min-h-14 items-center gap-2 rounded-2xl border-[1.5px] border-ink/40 px-5 font-medium"
          >
            <ArrowRight aria-hidden="true" className="h-5 w-5" />
            {t("previous")}
          </button>
        )}
        <button
          type="button"
          onClick={() => setN(last ? 0 : n + 1)}
          className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-lg font-semibold text-paper"
        >
          {last ? t("again") : t("next")}
          {last ? <RotateCcw aria-hidden="true" className="h-5 w-5" /> : <ArrowLeft aria-hidden="true" className="h-5 w-5" />}
        </button>
      </nav>
      {last && (
        <div className="flex flex-wrap gap-3">
          {book.journey && (
            <Link href={`/journeys/${book.journey}`} className="flex min-h-12 items-center rounded-2xl border-[1.5px] border-brand px-5 font-semibold text-brand">
              {t("journey")}
            </Link>
          )}
          <Link href="/kids" className="flex min-h-12 items-center rounded-2xl border-[1.5px] border-brand px-5 font-semibold text-brand">
            {t("all")}
          </Link>
        </div>
      )}
    </div>
  );
}
