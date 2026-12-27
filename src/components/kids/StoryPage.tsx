"use client";

import { useTranslations } from "next-intl";
import type { KidsBlock, KidsPage } from "@/lib/kids";
import { Avatar, Scene, TitlePalm } from "./KidsScenes";

/**
 * One page of a children's storybook, laid out like the team's printed
 * booklet: palms beside the title, a round picture, narration, the talk
 * between the teacher and the children, a child's big question, word meanings.
 * The page is paper-coloured in both themes, like a book.
 */
export function StoryPage({ page, headingLevel = 2 }: { page: KidsPage; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div lang="ar" dir="rtl" className="space-y-5 rounded-3xl border border-[#e2cf9f] bg-[#faf6ea] p-5 text-[#2e2e33] shadow-sm sm:p-8">
      <PageTitle as={Heading}>{page.title}</PageTitle>
      <Scene name={page.scene} className="mx-auto h-48 w-48 sm:h-60 sm:w-60" />
      {page.blocks.map((b, i) => (
        <Block key={i} block={b} />
      ))}
    </div>
  );
}

export function PageTitle({ as: As = "h2", children }: { as?: "h1" | "h2" | "h3"; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-fit max-w-full items-center gap-2 rounded-full border-2 border-double border-[#c8a24b] bg-[#fbeed3] px-4 py-1">
      <TitlePalm />
      <As tabIndex={-1} data-kids-heading className="text-center text-xl text-[#143d28] outline-none sm:text-2xl">
        {children}
      </As>
      <TitlePalm />
    </div>
  );
}

function Block({ block }: { block: KidsBlock }) {
  const t = useTranslations("kids");
  switch (block.type) {
    case "tell":
      return <p className="text-xl leading-loose">{block.text}</p>;
    case "quote":
      return (
        <blockquote className="rounded-2xl border-s-4 border-[#a9743f] bg-[#f6e6c8] p-4 text-xl leading-loose text-[#6b4315]">{block.text}</blockquote>
      );
    case "say": {
      const teacher = block.who === "teacher";
      return (
        <div className={`flex items-end gap-2 ${teacher ? "" : "flex-row-reverse"}`}>
          <Avatar who={block.who} />
          <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${teacher ? "rounded-ee-2xl rounded-es-md bg-[#f6e6c8]" : "rounded-ee-md bg-[#e1ede5]"}`}>
            <p className="text-sm font-bold text-[#7a4b12]">{t(`who.${block.who}`)}</p>
            <p className="text-lg leading-loose">{block.text}</p>
          </div>
        </div>
      );
    }
    case "ask":
      return (
        <div className="flex items-center gap-3 rounded-2xl bg-[#143d28] p-4 text-[#faf6ef]">
          <Avatar who={block.who} className="h-14 w-14" />
          <div>
            <p className="text-sm text-[#e9cf8f]">{t("asks", { name: t(`who.${block.who}`) })}</p>
            <p className="text-xl font-bold leading-relaxed">{block.text}</p>
          </div>
        </div>
      );
    case "words":
      return (
        <div className="space-y-2">
          <p className="font-bold text-[#143d28]">{t("words")}</p>
          <dl className="space-y-2">
            {block.items.map((w) => (
              <div key={w.word} className="rounded-xl border-s-4 border-[#c8a24b] bg-white px-4 py-2 text-lg">
                <dt className="inline font-bold">{w.word}: </dt>
                <dd className="inline">{w.meaning}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
  }
}
