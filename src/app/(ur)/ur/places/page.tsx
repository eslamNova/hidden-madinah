import { setRequestLocale } from "next-intl/server";
import { PlacesView, placesMetadata } from "@/views/places";

export const revalidate = 86400;

export async function generateMetadata() {
  setRequestLocale("ur");
  return placesMetadata("ur");
}

export default function PlacesPage() {
  setRequestLocale("ur");
  return <PlacesView lang="ur" />;
}
