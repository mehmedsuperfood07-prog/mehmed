"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";

export type PostStatus = "draft" | "published";

export type PostInput = {
  title: string;
  slug: string;
  excerpt: string | null;
  content: Json;
  cover_image_url: string | null;
  author: string | null;
  status: PostStatus;
  seo_title: string | null;
  seo_description: string | null;
  no_index: boolean;
};

// Public blog routes are ISR-cached; refresh them immediately on save so a
// published post doesn't wait out the 60s window.
function refreshPublic(slug: string) {
  revalidatePath("/blog");
  revalidatePath(`/blog/${slug}`);
  revalidatePath("/sitemap.xml");
}

async function withPublishedAt(input: PostInput, id?: string) {
  if (input.status !== "published") return input;
  const supabase = await createClient();
  if (id) {
    const { data } = await supabase.from("blog_posts").select("published_at").eq("id", id).maybeSingle();
    if (data?.published_at) return input;
  }
  return { ...input, published_at: new Date().toISOString() };
}

export async function createPost(input: PostInput) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("blog_posts").insert(await withPublishedAt(input)).select("id").single();
  if (error) throw new Error(error.message);
  revalidatePath("/admin/blog");
  refreshPublic(input.slug);
  return data.id as string;
}

export async function updatePost(id: string, input: PostInput) {
  const supabase = await createClient();
  const { error } = await supabase.from("blog_posts").update(await withPublishedAt(input, id)).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/blog");
  revalidatePath(`/admin/blog/${id}`);
  refreshPublic(input.slug);
}

export async function deletePost(id: string, slug: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("blog_posts").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/blog");
  refreshPublic(slug);
}
