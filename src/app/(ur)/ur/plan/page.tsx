import { setRequestLocale } from "next-intl/server";
import { PlanView, planMetadata } from "@/views/plan";

export const revalidate = 86400;

export async function generateMetadata() {
  setRequestLocale("ur");
  return planMetadata("ur");
}

export default function PlanPage() {
  setRequestLocale("ur");
  return <PlanView lang="ur" />;
}
