import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import { seoMetadata } from "@/lib/pages";
import { SITE_NAME } from "@/lib/site";

export type ProductRow = Database["public"]["Tables"]["products"]["Row"];
export type CategoryRow = Database["public"]["Tables"]["product_categories"]["Row"];

export function productPath(product: Pick<ProductRow, "slug">) {
  return `/products/${product.slug}`;
}

export async function getProductBySlug(
  slug: string,
): Promise<{ product: ProductRow; category: CategoryRow | null; related: ProductRow[] } | null> {
  const supabase = await createClient();
  // Published only, same rule as pages: a draft product must not be
  // reachable just because someone guesses its slug.
  const { data: product } = await supabase
    .from("products")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (!product) return null;

  const [{ data: category }, { data: others }] = await Promise.all([
    product.category_id
      ? supabase.from("product_categories").select("*").eq("id", product.category_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("products")
      .select("*")
      .eq("status", "published")
      .neq("id", product.id)
      .order("sort_order", { ascending: true }),
  ]);

  const sameCategory = (others ?? []).filter((p) => p.category_id === product.category_id);
  const related = (sameCategory.length > 0 ? sameCategory : others ?? []).slice(0, 3);

  return { product, category: category ?? null, related };
}

export function productDescription(product: ProductRow) {
  if (product.seo_description) return product.seo_description;
  const text = product.description || product.short_description || "";
  return text.length > 160 ? `${text.slice(0, 157).trimEnd()}…` : text || null;
}

export async function productMetadata(product: ProductRow): Promise<Metadata> {
  return seoMetadata({
    title: product.seo_title || `${product.name} | ${SITE_NAME}`,
    description: productDescription(product),
    path: productPath(product),
    canonicalUrl: product.canonical_url,
    noIndex: product.no_index,
    image: product.og_image_url || product.image_url,
  });
}
