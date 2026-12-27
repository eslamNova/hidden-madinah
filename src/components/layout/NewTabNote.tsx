import { useTranslations } from "next-intl";

/** Spoken after the text of a link that opens another tab or app. */
export function NewTabNote() {
  const t = useTranslations("common");
  return <span className="sr-only"> ({t("newTab")})</span>;
}
