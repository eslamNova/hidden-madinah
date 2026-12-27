import { setRequestLocale } from "next-intl/server";
import { HomeView, homeMetadata } from "@/views/home";

export const revalidate = 86400;

export async function generateMetadata() {
  setRequestLocale("ur");
  return homeMetadata("ur");
}

export default function HomePage() {
  setRequestLocale("ur");
  return <HomeView lang="ur" />;
}
