import { SITE_NAME, SITE_URL } from "@/lib/site";
import type { SocialLinks } from "@/lib/social";
import { createClient } from "@/lib/supabase/public";

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const SERVICE_SLUGS = ["ration-packs", "private-label"];
const AREA_SERVED = { "@type": "AdministrativeArea", name: "Punjab, Pakistan" };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// The DB stores one free-text address, written "street..., city". Anything
// without a comma stays whole as the street so nothing is guessed.
function postalAddress(address: string) {
  const parts = address
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part && part.toLowerCase() !== "pakistan");
  const locality = parts.length > 1 ? parts.pop() : undefined;

  return {
    "@type": "PostalAddress",
    streetAddress: parts.join(", "),
    ...(locality && { addressLocality: locality }),
    ...(locality === "Lahore" && { addressRegion: "Punjab" }),
    addressCountry: "PK",
  };
}

// Reads the admin's free-text hours ("Mon–Sat: 9:00 AM – 7:00 PM"). Any other
// wording returns null, so the markup is left out rather than stating wrong hours.
function openingHours(text: string) {
  const match = text
    .trim()
    .match(
      /^([a-z]{3})[a-z]*\s*(?:-|–|to)\s*([a-z]{3})[a-z]*\s*:?\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i,
    );
  if (!match) return null;

  const [, from, to, openHour, openMinute, openPeriod, closeHour, closeMinute, closePeriod] = match;
  const dayIndex = (day: string) => DAYS.findIndex((name) => name.toLowerCase().startsWith(day.toLowerCase()));
  const first = dayIndex(from);
  const last = dayIndex(to);
  if (first < 0 || last < first) return null;

  const time = (hour: string, minute: string | undefined, period: string) => {
    const hour24 = (Number(hour) % 12) + (period.toLowerCase() === "pm" ? 12 : 0);
    return `${String(hour24).padStart(2, "0")}:${minute ?? "00"}`;
  };

  return {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: DAYS.slice(first, last + 1),
    opens: time(openHour, openMinute, openPeriod),
    closes: time(closeHour, closeMinute, closePeriod),
  };
}

export async function OrganizationSchema({
  logoUrl,
  phone,
  email,
  address,
  socialLinks,
}: {
  logoUrl?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  socialLinks?: SocialLinks | null;
}) {
  const supabase = await createClient();
  const [{ data: settings }, { data: servicePages }] = await Promise.all([
    supabase.from("site_settings").select("opening_hours").eq("id", 1).maybeSingle(),
    // Same visibility rule as the sitemap: never describe a page search engines can't see.
    supabase
      .from("pages")
      .select("slug, title, seo_description")
      .in("slug", SERVICE_SLUGS)
      .eq("status", "published")
      .eq("no_index", false),
  ]);

  const sameAs = Object.values(socialLinks ?? {}).filter(
    (url): url is string => Boolean(url),
  );
  const hours = settings?.opening_hours ? openingHours(settings.opening_hours) : null;

  const organization = {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: SITE_NAME,
    url: SITE_URL,
    areaServed: AREA_SERVED,
    ...(logoUrl && { logo: logoUrl }),
    ...(address && { address: postalAddress(address) }),
    ...((phone || email) && {
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer service",
        areaServed: AREA_SERVED,
        ...(phone && { telephone: phone }),
        ...(email && { email }),
        // Hours of the contact line. Organization has no opening-hours field;
        // that needs LocalBusiness, which also claims a visitable location.
        ...(hours && { hoursAvailable: hours }),
      },
    }),
    ...(sameAs.length > 0 && { sameAs }),
  };

  const website = {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    publisher: { "@id": ORGANIZATION_ID },
  };

  const services = (servicePages ?? []).map((page) => ({
    "@type": "Service",
    "@id": `${SITE_URL}/${page.slug}#service`,
    name: page.title,
    url: `${SITE_URL}/${page.slug}`,
    ...(page.seo_description && { description: page.seo_description }),
    provider: { "@id": ORGANIZATION_ID },
    areaServed: AREA_SERVED,
  }));

  const data = { "@context": "https://schema.org", "@graph": [organization, website, ...services] };

  // Escape "<" so admin-entered text can't close the script tag early.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
