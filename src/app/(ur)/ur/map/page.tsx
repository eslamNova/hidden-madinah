import { setRequestLocale } from "next-intl/server";
import { MapView, mapMetadata } from "@/views/map";

export const revalidate = 86400;

export async function generateMetadata() {
  setRequestLocale("ur");
  return mapMetadata("ur");
}

export default function MapPage() {
  setRequestLocale("ur");
  return <MapView lang="ur" />;
}
