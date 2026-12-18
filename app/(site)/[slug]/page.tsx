import { createClient } from "@/lib/supabase/public";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPageBySlug, pageMetadata } from "@/lib/pages";
import { PageSections } from "@/components/sections/PageSections";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPageBySlug(slug);
  if (!result) return {};
  return pageMetadata(result.page, `/${slug}`);
}

export default async function DynamicPage({ params }: Params) {
  const { slug } = await params;
  const result = await getPageBySlug(slug);
  if (!result) notFound();

  return <PageSections sections={result.sections} />;
}

// Cached and refreshed at most once a minute, so dashboard edits show up within ~60s.
export const revalidate = 60;

// Pre-renders every published page at build time; pages added later are
// rendered on first visit and cached the same way (dynamicParams default).
export async function generateStaticParams() {
  const { data } = await createClient().from("pages").select("slug").eq("status", "published").not("slug", "in", "(home,blog)");
  return (data ?? []).map(({ slug }) => ({ slug }));
}
