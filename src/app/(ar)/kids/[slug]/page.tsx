import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { StoryBook } from "@/components/kids/StoryBook";
import { kidsBook, kidsBooks } from "@/lib/kids";
import { pageMetadata } from "@/lib/page-metadata";
import { getClaimSources } from "@/lib/queries";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => kidsBooks().map((b) => ({ slug: b.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const book = kidsBook((await params).slug);
  if (!book) return {};
  return pageMetadata({ lang: "ar", path: `/kids/${book.slug}`, title: book.title, description: book.subtitle, langs: ["ar"], noindex: !book.reviewed });
}

export default async function KidsBookPage({ params }: Props) {
  const book = kidsBook((await params).slug);
  if (!book) notFound();
  const t = await getTranslations("kids");
  const facts = await getClaimSources([...new Set(book.pages.flatMap((p) => p.claims))]);
  const sources = [
    ...new Set(
      book.pages.flatMap((p) =>
        p.sources.map((s) =>
          [s.book, s.author, [s.vol ? `ج${s.vol}` : "", s.page ? `ص${s.page}` : ""].filter(Boolean).join(" "), s.grading].filter(Boolean).join("، ")
        )
      )
    ),
  ];
  return (
    <article className="mx-auto max-w-2xl space-y-6 px-4 pb-10 pt-20">
      <header className="space-y-2 text-center">
        <h1 className="text-3xl">{book.title}</h1>
        <p className="text-lg text-muted">{book.subtitle}</p>
        {!book.reviewed && <p className="mx-auto w-fit rounded-xl bg-accent px-3 py-1 text-sm font-semibold text-basalt">{t("draft")}</p>}
      </header>
      <StoryBook book={book} />
      {(sources.length > 0 || facts.length > 0) && (
        <details className="rounded-2xl border border-ink/10 bg-surface p-4">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{t("sources")}</summary>
          <ol className="mt-3 list-inside list-decimal space-y-2 text-sm leading-relaxed">
            {sources.map((s) => (
              <li key={s}>{s}</li>
            ))}
            {facts.map((c) => (
              <li key={c.id}>
                {c.text_ar}
                <span className="block text-muted">
                  {c.sources?.title_ar} ج{c.vol ?? "?"} ص{c.page ?? "?"}
                  {c.hadith_ref ? ` · ${c.hadith_ref}${c.grading ? ` (${c.grading})` : ""}` : ""}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}
      <p className="text-sm text-muted">
        {t("fictional")} {t("credit")}
      </p>
    </article>
  );
}
