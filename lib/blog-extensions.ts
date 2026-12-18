import StarterKit from "@tiptap/starter-kit";

// Shared by the admin editor and the public renderer so both understand the
// same document shape. Links: Tiptap defaults to target=_blank + nofollow on
// every link, which would throw away the SEO value of internal links (posts
// linking to product and ration pages), so both are switched off here.
export const blogExtensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    link: { openOnClick: false, HTMLAttributes: { target: null, rel: null } },
  }),
];
