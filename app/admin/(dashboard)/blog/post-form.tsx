"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { JSONContent } from "@tiptap/core";
import { createPost, deletePost, updatePost, type PostInput, type PostStatus } from "./actions";
import { RichTextEditor } from "./rich-text-editor";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import type { Database, Json } from "@/lib/supabase/types";

type Post = Database["public"]["Tables"]["blog_posts"]["Row"];

function slugify(input: string) {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function PostForm({ post }: { post?: Post }) {
  const router = useRouter();
  const [form, setForm] = useState({
    title: post?.title ?? "",
    slug: post?.slug ?? "",
    excerpt: post?.excerpt ?? "",
    cover_image_url: post?.cover_image_url ?? "",
    author: post?.author ?? "",
    status: (post?.status as PostStatus) ?? "draft",
    seo_title: post?.seo_title ?? "",
    seo_description: post?.seo_description ?? "",
    no_index: post?.no_index ?? false,
  });
  const [content, setContent] = useState<JSONContent | null>((post?.content as JSONContent | null) ?? null);
  const [slugTouched, setSlugTouched] = useState(Boolean(post));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const inputClass = "mt-1 w-full rounded-lg border border-black/10 px-3 py-2 text-sm text-ink";

  async function handleSubmit() {
    if (!form.title.trim()) {
      setError("Title is required.");
      return;
    }
    setSaving(true);
    setError(null);
    const input: PostInput = {
      title: form.title,
      slug: form.slug || slugify(form.title),
      excerpt: form.excerpt || null,
      content: (content ?? { type: "doc", content: [] }) as Json,
      cover_image_url: form.cover_image_url || null,
      author: form.author || null,
      status: form.status,
      seo_title: form.seo_title || null,
      seo_description: form.seo_description || null,
      no_index: form.no_index,
    };
    try {
      if (post) await updatePost(post.id, input);
      else await createPost(input);
      router.push("/admin/blog");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!post || !confirm(`Delete "${post.title}"? This cannot be undone.`)) return;
    await deletePost(post.id, post.slug);
    router.push("/admin/blog");
  }

  return (
    <div className="space-y-4 rounded-2xl border border-black/5 bg-surface p-6">
      {error && <p className="rounded-lg bg-red/10 px-3 py-2 text-sm text-red">{error}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-ink">Title</label>
          <input
            value={form.title}
            onChange={(e) => {
              const title = e.target.value;
              setForm((f) => ({ ...f, title, slug: slugTouched ? f.slug : slugify(title) }));
            }}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-ink">Slug</label>
          <input
            value={form.slug}
            onChange={(e) => {
              setSlugTouched(true);
              setForm((f) => ({ ...f, slug: e.target.value }));
            }}
            className={inputClass}
          />
          <p className="mt-1 text-xs text-ink/50">/blog/{form.slug || "…"}</p>
        </div>
        <div>
          <label className="block text-sm font-medium text-ink">Status</label>
          <select
            value={form.status}
            onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as PostStatus }))}
            className={inputClass}
          >
            <option value="draft">Draft (not visible)</option>
            <option value="published">Published</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-ink">Excerpt (shown on the blog list and under the title)</label>
          <textarea
            value={form.excerpt}
            onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
            rows={2}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-ink">Author</label>
          <input
            value={form.author}
            onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
            placeholder="Mehmed Super Foods"
            className={inputClass}
          />
        </div>
        <div className="sm:col-span-2">
          <ImageUploadField
            label="Cover image"
            value={form.cover_image_url}
            onChange={(url) => setForm((f) => ({ ...f, cover_image_url: url }))}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-ink">Article</label>
          <RichTextEditor value={content} onChange={setContent} />
        </div>
      </div>

      <div className="space-y-4 border-t border-black/5 pt-4">
        <p className="text-sm font-medium text-ink">SEO</p>
        <div>
          <label className="block text-sm font-medium text-ink">SEO Title</label>
          <input
            value={form.seo_title}
            onChange={(e) => setForm((f) => ({ ...f, seo_title: e.target.value }))}
            placeholder={`${form.title || "Post title"} | Mehmed Super Foods`}
            className={inputClass}
          />
          <p className="mt-1 text-xs text-ink/50">{form.seo_title.length}/60 characters</p>
        </div>
        <div>
          <label className="block text-sm font-medium text-ink">SEO Description</label>
          <textarea
            value={form.seo_description}
            onChange={(e) => setForm((f) => ({ ...f, seo_description: e.target.value }))}
            rows={2}
            placeholder="Leave blank to use the excerpt"
            className={inputClass}
          />
          <p className="mt-1 text-xs text-ink/50">{form.seo_description.length}/160 characters</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={form.no_index}
            onChange={(e) => setForm((f) => ({ ...f, no_index: e.target.checked }))}
          />
          Hide this post from search engines (no-index)
        </label>
      </div>

      <div className="flex items-center gap-4 pt-2">
        <button
          onClick={handleSubmit}
          disabled={saving}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-dark disabled:opacity-60"
        >
          {saving ? "Saving..." : post ? "Save Changes" : "Create Post"}
        </button>
        {post?.status === "published" && (
          <a href={`/blog/${post.slug}`} target="_blank" className="text-sm text-primary hover:underline">
            View live ↗
          </a>
        )}
        {post && (
          <button onClick={handleDelete} className="ml-auto text-sm text-red hover:underline">
            Delete Post
          </button>
        )}
      </div>
    </div>
  );
}
