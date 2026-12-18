import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PostForm } from "../post-form";

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: post } = await supabase.from("blog_posts").select("*").eq("id", id).maybeSingle();
  if (!post) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl text-ink">Edit Post</h1>
      <PostForm post={post} />
    </div>
  );
}
