"use client";

import { usePathname } from "next/navigation";
import { Languages } from "lucide-react";
import { LANGS, hasTwin, localizeHref, type Lang } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";

/**
 * The page in view in the other languages: one pill, one link per language,
 * each written in its own language so a visitor finds theirs at a glance
 * (العربية · English · اردو). Plain links (full load): each language has its
 * own root document (lang/dir), and the query string — e.g. a hotel card's
 * ?from= — is carried over at click time.
 */
const NAMES: Record<Lang, { name: string; label: string }> = {
  ar: { name: "العربية", label: "اقرأ هذه الصفحة بالعربية" },
  en: { name: "English", label: "Read this page in English" },
  ur: { name: "اردو", label: "یہ صفحہ اردو میں پڑھیں" },
};

export function LanguageSwitch({ className = "" }: { className?: string }) {
  const lang = useLang();
  const pathname = usePathname();
  if (!hasTwin(pathname)) return null;

  const others = LANGS.filter((l) => l !== lang);

  return (
    <nav aria-label="Language · اللغة · زبان" className={`flex h-12 items-center gap-1 rounded-full border ps-3 pe-1 font-semibold shadow-lg ${className}`}>
      <Languages aria-hidden="true" className="h-5 w-5 shrink-0" />
      {others.map((l, i) => {
        const target = localizeHref(pathname, l);
        return (
          <span key={l} className="flex items-center">
            {i > 0 && (
              <span aria-hidden="true" className="opacity-50">
                ·
              </span>
            )}
            <a
              href={target}
              hrefLang={l}
              lang={l}
              dir={l === "en" ? "ltr" : "rtl"}
              aria-label={NAMES[l].label}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                const extra = window.location.search + window.location.hash;
                if (extra) {
                  e.preventDefault();
                  window.location.assign(target + extra);
                }
              }}
              className="press flex h-11 items-center rounded-full px-2.5"
            >
              {NAMES[l].name}
            </a>
          </span>
        );
      })}
    </nav>
  );
}
