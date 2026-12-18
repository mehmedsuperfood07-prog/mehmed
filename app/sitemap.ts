import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/public";
import { productPath } from "@/lib/products";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient();
  const [{ data: pages }, { data: products }] = await Promise.all([
    supabase.from("pages").select("slug, updated_at").eq("status", "published").eq("no_index", false),
    supabase.from("products").select("slug, updated_at").eq("status", "published").eq("no_index", false),
  ]);

  const pageEntries: MetadataRoute.Sitemap = (pages ?? []).map((page) => ({
    url: page.slug === "home" ? SITE_URL : `${SITE_URL}/${page.slug}`,
    lastModified: page.updated_at,
    changeFrequency: "weekly",
    priority: page.slug === "home" ? 1 : 0.8,
  }));

  const productEntries: MetadataRoute.Sitemap = (products ?? []).map((product) => ({
    url: `${SITE_URL}${productPath(product)}`,
    lastModified: product.updated_at,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  return [...pageEntries, ...productEntries];
}

// Cached and refreshed at most once a minute, so dashboard edits show up within ~60s.
export const revalidate = 60;
