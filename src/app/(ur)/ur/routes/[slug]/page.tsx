import { setRequestLocale } from "next-intl/server";
import { RouteView, routeMetadata, routeStaticParams } from "@/views/route";

export const revalidate = 86400;

export function generateStaticParams() {
  return routeStaticParams();
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  setRequestLocale("ur");
  return routeMetadata("ur", params);
}

export default function RouteDetailPage({ params }: Props) {
  setRequestLocale("ur");
  return <RouteView lang="ur" params={params} />;
}
