import { setRequestLocale } from "next-intl/server";
import { StoriesView, storiesMetadata } from "@/views/stories";

export const revalidate = 86400;

export async function generateMetadata() {
  setRequestLocale("ur");
  return storiesMetadata("ur");
}

export default function StoriesPage() {
  setRequestLocale("ur");
  return <StoriesView lang="ur" />;
}
