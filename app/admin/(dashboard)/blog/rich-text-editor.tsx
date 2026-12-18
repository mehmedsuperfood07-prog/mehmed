"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import { blogExtensions } from "@/lib/blog-extensions";

export function RichTextEditor({ value, onChange }: { value: JSONContent | null; onChange: (doc: JSONContent) => void }) {
  const editor = useEditor({
    extensions: blogExtensions,
    content: value ?? "",
    immediatelyRender: false,
    editorProps: { attributes: { class: "post-body min-h-[320px] px-4 py-3 focus:outline-none" } },
    onUpdate: ({ editor }) => onChange(editor.getJSON()),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e && {
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        h2: e.isActive("heading", { level: 2 }),
        h3: e.isActive("heading", { level: 3 }),
        bullet: e.isActive("bulletList"),
        ordered: e.isActive("orderedList"),
        quote: e.isActive("blockquote"),
        link: e.isActive("link"),
      },
  });

  if (!editor) return <div className="min-h-[360px] rounded-lg border border-black/10" />;

  const btn = (active: boolean | undefined, label: string, run: () => void) => (
    <button
      type="button"
      onClick={run}
      className={`rounded px-2 py-1 text-xs font-medium ${active ? "bg-primary text-white" : "text-ink hover:bg-black/5"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="mt-1 rounded-lg border border-black/10">
      <div className="flex flex-wrap gap-1 border-b border-black/10 p-1.5">
        {btn(state?.h2, "H2", () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
        {btn(state?.h3, "H3", () => editor.chain().focus().toggleHeading({ level: 3 }).run())}
        {btn(state?.bold, "Bold", () => editor.chain().focus().toggleBold().run())}
        {btn(state?.italic, "Italic", () => editor.chain().focus().toggleItalic().run())}
        {btn(state?.bullet, "• List", () => editor.chain().focus().toggleBulletList().run())}
        {btn(state?.ordered, "1. List", () => editor.chain().focus().toggleOrderedList().run())}
        {btn(state?.quote, "Quote", () => editor.chain().focus().toggleBlockquote().run())}
        {btn(state?.link, "Link", () => {
          if (editor.isActive("link")) {
            editor.chain().focus().unsetLink().run();
            return;
          }
          const href = window.prompt("Link URL (e.g. /ration-packs or https://...)");
          if (href) editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
        })}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
