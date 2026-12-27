import "../globals.css";
import { setRequestLocale } from "next-intl/server";
import { SiteDocument, rootMetadata, rootViewport } from "@/components/layout/SiteDocument";

/** Root layout for the Urdu site (/ur/*). */
export const metadata = rootMetadata("ur");
export const viewport = rootViewport;

export default function UrduRootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  setRequestLocale("ur");
  return <SiteDocument lang="ur">{children}</SiteDocument>;
}
