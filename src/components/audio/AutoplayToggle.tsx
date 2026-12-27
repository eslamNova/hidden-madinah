"use client";

import { useTranslations } from "next-intl";
import { setAutoplay, useAutoplaySetting } from "@/lib/autoplay";

/** "Play voices automatically": on by default, remembered on the device. */
export function AutoplayToggle({ className = "" }: { className?: string }) {
  const t = useTranslations("journey");
  const on = useAutoplaySetting();
  return (
    <label data-audio-control className={`flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm font-medium ${className}`}>
      <input type="checkbox" checked={on} onChange={(e) => setAutoplay(e.target.checked)} className="h-5 w-5 accent-brand" />
      {t("autoplay")}
    </label>
  );
}
