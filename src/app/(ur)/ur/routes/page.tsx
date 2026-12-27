import { setRequestLocale } from "next-intl/server";
import { RoutesView, routesMetadata } from "@/views/routes";

export const revalidate = 86400;

export async function generateMetadata() {
  setRequestLocale("ur");
  return routesMetadata("ur");
}

export default function RoutesPage() {
  setRequestLocale("ur");
  return <RoutesView lang="ur" />;
}
