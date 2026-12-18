import type { Metadata } from "next";
import { generateHTML } from "@tiptap/html/server";
import type { JSONContent } from "@tiptap/core";
import { createClient } from "@/lib/supabase/public";
import type { Database } from "@/lib/supabase/types";
import { seoMetadata } from "@/lib/pages";
import { SITE_NAME } from "@/lib/site";
import { blogExtensions } from "@/lib/blog-extensions";

export type PostRow = Database["public"]["Tables"]["blog_posts"]["Row"];

export function postPath(post: Pick<PostRow, "slug">) {
  return `/blog/${post.slug}`;
}

export async function getPublishedPosts(): Promise<PostRow[]> {
  const { data } = await createClient()
    .from("blog_posts")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false });
  return data ?? [];
}

export async function getPostBySlug(slug: string): Promise<PostRow | null> {
  const { data } = await createClient()
    .from("blog_posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  return data;
}

export function postHtml(post: PostRow) {
  if (!post.content) return "";
  return generateHTML(post.content as JSONContent, blogExtensions);
}

export function formatPostDate(post: PostRow) {
  const date = post.published_at ?? post.created_at;
  return new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export async function postMetadata(post: PostRow): Promise<Metadata> {
  return seoMetadata({
    title: post.seo_title || `${post.title} | ${SITE_NAME}`,
    description: post.seo_description || post.excerpt,
    path: postPath(post),
    canonicalUrl: post.canonical_url,
    noIndex: post.no_index,
    image: post.og_image_url || post.cover_image_url,
  });
}
