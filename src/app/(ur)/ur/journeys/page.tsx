import { setRequestLocale } from "next-intl/server";
import { JourneysView, journeysMetadata } from "@/views/journeys";

export const revalidate = 86400;

export async function generateMetadata() {
  setRequestLocale("ur");
  return journeysMetadata("ur");
}

export default function JourneysPage() {
  setRequestLocale("ur");
  return <JourneysView lang="ur" />;
}
