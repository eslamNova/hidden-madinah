import { setRequestLocale } from "next-intl/server";
import { SourcesView, sourcesMetadata } from "@/views/sources";

export async function generateMetadata() {
  setRequestLocale("ur");
  return sourcesMetadata("ur");
}

export default function SourcesPage() {
  setRequestLocale("ur");
  return <SourcesView lang="ur" />;
}
