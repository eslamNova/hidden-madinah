import { setRequestLocale } from "next-intl/server";
import { TourView, tourMetadata } from "@/views/tour";

export const revalidate = 86400;

export async function generateMetadata() {
  setRequestLocale("ur");
  return tourMetadata("ur");
}

export default function TourPage() {
  setRequestLocale("ur");
  return <TourView lang="ur" />;
}
