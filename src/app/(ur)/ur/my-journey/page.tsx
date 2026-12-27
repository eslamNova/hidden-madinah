import { setRequestLocale } from "next-intl/server";
import { MyJourneyView, myJourneyMetadata } from "@/views/my-journey";

export const revalidate = 86400;

export async function generateMetadata() {
  setRequestLocale("ur");
  return myJourneyMetadata("ur");
}

export default function MyJourneyPage() {
  setRequestLocale("ur");
  return <MyJourneyView lang="ur" />;
}
