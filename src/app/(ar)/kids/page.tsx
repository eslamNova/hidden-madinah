import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/layout/PageHero";
import { Scene } from "@/components/kids/KidsScenes";
import { HERO_IMAGES } from "@/lib/hero-images";
import { kidsBooks } from "@/lib/kids";
import { pageMetadata } from "@/lib/page-metadata";

/** /kids: the children's storybooks (Arabic only). */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("kids");
  return pageMetadata({ lang: "ar", path: "/kids", title: t("title"), description: t("subtitle"), langs: ["ar"], noindex: kidsBooks().length === 0 });
}

export default async function KidsPage() {
  const t = await getTranslations("kids");
  const books = kidsBooks();
  return (
    <>
      <PageHero photo={HERO_IMAGES[4]} title={t("title")} subtitle={t("subtitle")} />
      <div className="mx-auto max-w-3xl space-y-5 px-4 pb-10 pt-8">
        {books.length === 0 && <p className="card-elevated p-8 text-center text-lg text-muted">{t("empty")}</p>}
        {books.length > 0 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/kids/group.webp" alt={t("groupAlt")} width={760} height={760} className="mx-auto h-56 w-56" />
        )}
        <ul className="grid gap-4 sm:grid-cols-2">
          {books.map((b) => (
            <li key={b.slug}>
              <Link
                href={`/kids/${b.slug}`}
                className="card-lift flex h-full flex-col items-center gap-3 rounded-3xl border border-[#e2cf9f] bg-[#faf6ea] p-5 text-center text-[#2e2e33] shadow-sm"
              >
                <Scene name={b.cover} className="h-40 w-40" />
                <h2 className="text-2xl text-[#143d28]">{b.title}</h2>
                <span className="leading-relaxed">{b.subtitle}</span>
                <span className="text-sm text-[#7a4b12]">{t("pages", { count: b.pages.length })}</span>
                {!b.reviewed && <span className="rounded-xl bg-[#143d28] px-3 py-1 text-sm text-[#faf6ef]">{t("draft")}</span>}
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">
          {t("fictional")} {t("credit")}
        </p>
      </div>
    </>
  );
}
