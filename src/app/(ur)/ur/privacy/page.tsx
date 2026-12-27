import { setRequestLocale } from "next-intl/server";
import { PrivacyView, privacyMetadata } from "@/views/privacy";

export async function generateMetadata() {
  setRequestLocale("ur");
  return privacyMetadata("ur");
}

export default function PrivacyPage() {
  setRequestLocale("ur");
  return <PrivacyView lang="ur" />;
}
