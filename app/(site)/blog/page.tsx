import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPageBySlug, pageMetadata } from "@/lib/pages";
import { formatPostDate, getPublishedPosts, postPath } from "@/lib/blog";
import { PageSections } from "@/components/sections/PageSections";
import { Container } from "@/components/sections/Container";
import { Reveal } from "@/components/sections/Reveal";

// Header copy and SEO come from the "blog" row in `pages` (editable in the
// dashboard like any page); the post grid is appended after its sections.
export async function generateMetadata(): Promise<Metadata> {
  const result = await getPageBySlug("blog");
  return result ? pageMetadata(result.page, "/blog") : {};
}

export default async function BlogIndexPage() {
  const [result, posts] = await Promise.all([getPageBySlug("blog"), getPublishedPosts()]);
  if (!result) notFound();

  return (
    <>
      <PageSections sections={result.sections} />
      <section className="py-20 sm:py-28">
        <Container>
          {posts.length === 0 ? (
            <p className="text-center text-sm text-ink-soft">Articles are on their way — check back soon.</p>
          ) : (
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post, index) => (
                <Reveal key={post.id} delay={index * 0.06} className="flex">
                  <Link
                    href={postPath(post)}
                    className="group flex w-full flex-col overflow-hidden rounded-3xl border border-primary/10 bg-lime/40 transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10"
                  >
                    <div className="relative aspect-[16/10] bg-cream">
                      {post.cover_image_url && (
                        <Image
                          src={post.cover_image_url}
                          alt={post.title}
                          fill
                          sizes="(min-width: 1024px) 360px, (min-width: 640px) 45vw, 100vw"
                          className="object-cover"
                        />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <p className="text-xs uppercase tracking-wide text-primary">{formatPostDate(post)}</p>
                      <h2 className="mt-2 text-xl font-medium text-lime-text group-hover:text-primary">{post.title}</h2>
                      {post.excerpt && <p className="mt-2 text-sm leading-relaxed text-lime-text/70">{post.excerpt}</p>}
                      <span className="mt-auto pt-5 text-sm font-medium text-primary">Read article →</span>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          )}
        </Container>
      </section>
    </>
  );
}

export const revalidate = 60;
