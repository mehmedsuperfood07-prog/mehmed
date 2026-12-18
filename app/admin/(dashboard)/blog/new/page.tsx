import { PostForm } from "../post-form";

export default function NewPostPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl text-ink">New Post</h1>
      <PostForm />
    </div>
  );
}
