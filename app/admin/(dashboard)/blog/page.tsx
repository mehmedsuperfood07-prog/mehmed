import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function AdminBlogListPage() {
  const supabase = await createClient();
  const { data: posts } = await supabase
    .from("blog_posts")
    .select("id, title, slug, status, published_at, updated_at")
    .order("updated_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl text-ink">Blog</h1>
          <p className="mt-1 text-sm text-ink/60">Articles shown at /blog. Drafts are not visible on the site.</p>
        </div>
        <Link
          href="/admin/blog/new"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-dark"
        >
          New Post
        </Link>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-black/5 bg-surface">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/5 text-left text-xs uppercase tracking-wide text-ink/50">
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Published</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {(posts ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-ink/60">No posts yet.</td>
              </tr>
            )}
            {posts?.map((post) => (
              <tr key={post.id} className="border-b border-black/5 last:border-0">
                <td className="px-4 py-3 text-ink">
                  {post.title}
                  <div className="text-xs text-ink/40">/blog/{post.slug}</div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      post.status === "published" ? "bg-primary/10 text-primary-dark" : "bg-gold/15 text-ink/70"
                    }`}
                  >
                    {post.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-ink/60">
                  {post.published_at ? new Date(post.published_at).toLocaleDateString("en-GB") : "—"}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link href={`/admin/blog/${post.id}`} className="text-sm font-medium text-primary hover:text-primary-dark">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
