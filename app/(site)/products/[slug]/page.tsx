import { createClient } from "@/lib/supabase/public";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPageBySlug } from "@/lib/pages";
import { getProductBySlug, productDescription, productMetadata, productPath } from "@/lib/products";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { PageHeader } from "@/components/sections/PageHeader";
import { PageSections } from "@/components/sections/PageSections";
import { ProductCard } from "@/components/sections/ProductList";
import { Container } from "@/components/sections/Container";
import { Reveal } from "@/components/sections/Reveal";
import { Button } from "@/components/sections/Button";
import { renderHeading } from "@/components/sections/Accent";
import type { PageHeaderContent } from "@/components/sections/types";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const result = await getProductBySlug(slug);
  if (!result) return {};
  return productMetadata(result.product);
}

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  const [result, productsPage] = await Promise.all([getProductBySlug(slug), getPageBySlug("products")]);
  if (!result) notFound();

  const { product, category, related } = result;
  const inquireHref = `/contact?product=${encodeURIComponent(product.name)}`;

  // Banner photo and the quote form come from the /products page's own
  // sections, so they stay editable from the dashboard instead of being
  // duplicated per product.
  const listingHeader = productsPage?.sections.find((s) => s.type === "page_header")?.content as
    | PageHeaderContent
    | undefined;
  const quoteForm = productsPage?.sections.filter((s) => s.type === "quote_form") ?? [];

  const url = `${SITE_URL}${productPath(product)}`;
  // Brand is the first word of the product name ("Mehmed ...", "Rizqan ..."):
  // the range sells under more than one brand, all made by Mehmed Super Foods.
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: productDescription(product) ?? undefined,
    image: product.image_url ?? undefined,
    url,
    brand: { "@type": "Brand", name: product.name.split(" ")[0] },
    manufacturer: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    category: category?.name,
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Products", item: `${SITE_URL}/products` },
      { "@type": "ListItem", position: 3, name: product.name, item: url },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([productSchema, breadcrumbSchema]) }}
      />

      <PageHeader
        compactTitle
        content={{
          title: product.name,
          heading: category ? `**${category.name}** by ${SITE_NAME}` : `By **${SITE_NAME}**`,
          body: product.short_description || undefined,
          image_url: listingHeader?.image_url,
        }}
      />

      <section className="py-20 sm:py-28">
        <Container>
          <nav aria-label="Breadcrumb" className="mb-10 text-sm text-ink-soft">
            <Link href="/" className="hover:text-primary">
              Home
            </Link>
            <span className="mx-2">/</span>
            <Link href="/products" className="hover:text-primary">
              Products
            </Link>
            <span className="mx-2">/</span>
            <span className="text-ink">{product.name}</span>
          </nav>

          <Reveal className="grid grid-cols-1 items-center gap-12 md:grid-cols-2 md:gap-16">
            <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-cream">
              {product.image_url ? (
                <Image
                  src={product.image_url}
                  alt={product.name}
                  fill
                  priority
                  sizes="(min-width: 768px) 540px, 100vw"
                  className="object-contain p-8"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-primary/40">
                  Photo coming soon
                </div>
              )}
            </div>

            <div>
              {category && (
                <p className="mb-3 text-sm font-medium uppercase tracking-wide text-primary">{category.name}</p>
              )}
              <h2 className="h2 text-ink">{renderHeading("Product **Details**")}</h2>
              {product.description && (
                <p className="mt-5 max-w-md whitespace-pre-line text-ink-soft">{product.description}</p>
              )}
              {product.pack_sizes.length > 0 && (
                <div className="mt-6">
                  <p className="text-sm font-medium text-ink">Available pack sizes</p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {product.pack_sizes.map((size) => (
                      <li key={size} className="rounded-full bg-lime px-4 py-1.5 text-sm text-lime-text">
                        {size}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-8 flex flex-wrap gap-3">
                <Button href={inquireHref}>Request a Quote</Button>
                <Button href="/products" variant="outline-dark">
                  All Products
                </Button>
              </div>
            </div>
          </Reveal>
        </Container>
      </section>

      {related.length > 0 && (
        <section className="pb-20 sm:pb-28">
          <Container>
            <Reveal className="mb-8 flex items-center gap-4">
              <h2 className="text-3xl tracking-tight text-ink">
                {category && related.every((p) => p.category_id === product.category_id)
                  ? `More ${category.name}`
                  : "More Products"}
              </h2>
              <span className="h-px flex-1 bg-primary/20" />
            </Reveal>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item, index) => (
                <Reveal key={item.id} delay={index * 0.08} className="flex">
                  <ProductCard product={item} />
                </Reveal>
              ))}
            </div>
          </Container>
        </section>
      )}

      <PageSections sections={quoteForm} />
    </>
  );
}

// Cached and refreshed at most once a minute, so dashboard edits show up within ~60s.
export const revalidate = 60;

export async function generateStaticParams() {
  const { data } = await createClient().from("products").select("slug").eq("status", "published");
  return (data ?? []).map(({ slug }) => ({ slug }));
}
