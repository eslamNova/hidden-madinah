import { setRequestLocale } from "next-intl/server";
import { BlogView, blogMetadata } from "@/views/blog";

export const revalidate = 86400;

export async function generateMetadata() {
  setRequestLocale("ur");
  return blogMetadata("ur");
}

export default function BlogPage() {
  setRequestLocale("ur");
  return <BlogView lang="ur" />;
}
