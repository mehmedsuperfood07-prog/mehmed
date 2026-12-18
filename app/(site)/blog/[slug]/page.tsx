import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/public";
import { formatPostDate, getPostBySlug, postHtml, postMetadata, postPath } from "@/lib/blog";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { PageHeader } from "@/components/sections/PageHeader";
import { Container } from "@/components/sections/Container";
import { Button } from "@/components/sections/Button";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  return post ? postMetadata(post) : {};
}

export default async function BlogPostPage({ params }: Params) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const url = `${SITE_URL}${postPath(post)}`;
  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description: post.seo_description || post.excerpt || undefined,
      image: post.cover_image_url ?? undefined,
      datePublished: post.published_at ?? post.created_at,
      dateModified: post.updated_at,
      author: { "@type": "Organization", name: post.author || SITE_NAME },
      publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
      mainEntityOfPage: url,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
        { "@type": "ListItem", position: 3, name: post.title, item: url },
      ],
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <PageHeader
        compactTitle
        content={{
          title: post.title,
          heading: `${formatPostDate(post)}${post.author ? ` · ${post.author}` : ""}`,
          body: post.excerpt || undefined,
          image_url: post.cover_image_url || undefined,
        }}
      />
      <article className="py-16 sm:py-24">
        <Container>
          <div className="mx-auto max-w-5xl">
          <nav aria-label="Breadcrumb" className="mb-10 text-sm text-ink-soft">
            <Link href="/" className="hover:text-primary">Home</Link>
            <span className="mx-2">/</span>
            <Link href="/blog" className="hover:text-primary">Blog</Link>
          </nav>
          {post.cover_image_url && (
            <div className="relative mb-10 aspect-[16/9] overflow-hidden rounded-3xl bg-cream">
              <Image src={post.cover_image_url} alt={post.title} fill priority sizes="(min-width: 1024px) 1024px, 100vw" className="object-cover" />
            </div>
          )}
          <div className="post-body" dangerouslySetInnerHTML={{ __html: postHtml(post) }} />
          <div className="mt-14 flex flex-wrap gap-3 border-t border-primary/10 pt-8">
            <Button href="/contact">Request a Quote</Button>
            <Button href="/blog" variant="outline-dark">More Articles</Button>
          </div>
          </div>
        </Container>
      </article>
    </>
  );
}

export async function generateStaticParams() {
  const { data } = await createClient().from("blog_posts").select("slug").eq("status", "published");
  return (data ?? []).map(({ slug }) => ({ slug }));
}

export const revalidate = 60;
