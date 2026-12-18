# CLAUDE.md — Mehmed Super Foods Website

Guidance for Claude Code sessions working in this repo. Read [PLAN.md](PLAN.md) first — it's the source of truth for scope, site map, schema, and phasing. This file is about *how* to work in this codebase, not *what* to build.

## Project summary

Brand/marketing website for Mehmed Super Foods (whole wheat flour, Mehmed Rice, Rizqan sugarcane juice — distributed across Lahore to general stores, departmental stores, and bulk buyers like bakeries/factories). **Not an e-commerce site** — no cart, no checkout, no prices as transactions. The site exists to build brand credibility and generate inbound leads via forms.

Design is adapted 1:1 (layout, section rhythm, animation style) from the RollingBites template at `templatekit.selaraswp.com/restaurant` — see PLAN.md §2 for the section-by-section mapping. Don't re-derive that mapping from scratch; it's already decided.

## Accounts — read this before touching GitHub/Vercel/Supabase

This project's GitHub repo, Vercel project, and Supabase project live under a **separate business Gmail account** — not the personal Gmail that this Claude Code environment's Supabase/Vercel MCP integrations are connected to. Full rationale in PLAN.md §4.1.

**Do not use this session's connected Supabase/Vercel tools to provision or manage this project's actual cloud resources.** They authenticate as the personal account and would create/read the wrong project entirely. Use the CLIs instead (`gh`, `vercel`, `supabase`), authenticated separately by the user under the business account via `gh auth login` / `vercel login` / `supabase login` — those are login steps for the user to complete in their own browser, not something to do on their behalf. Once that login has happened, ordinary CLI commands in this repo (deploys, migrations, repo operations) are safe to run normally.

If you're ever unsure which account a tool call would hit, ask rather than assume — the cost of provisioning a database or deployment under the wrong Google account is real cleanup work.

**Gotcha discovered the hard way:** `vercel link` (and `vercel env pull`) overwrite `.env.local` with whatever env vars are currently set in the Vercel project — if the project has none set yet, this silently wipes out real local secrets. Before running either command, make sure Vercel's project env vars are already correct, or be ready to restore `.env.local` from a known-good copy immediately after. This is also why the Vercel project's env vars must be set (`vercel env add <NAME> production` — value piped in via `printf "%s" "value" | vercel env add ...` to avoid a trailing newline) before trusting any deployment that already happened.

**Also discovered:** Vercel's GitHub integration auto-deploys to production on every push to `main` as soon as a project is linked/imported — even before anyone runs `vercel deploy`. If a project already has deployments you didn't expect, check `vercel ls` before assuming nothing is live.

## Stack

Next.js (App Router) + TypeScript + Tailwind CSS + Supabase (Postgres/Auth/Storage) + Framer Motion + Embla Carousel + react-hook-form/zod. Deployed on Vercel. Full rationale in PLAN.md §4.

Two items from the original plan are deliberately deferred, not forgotten: **shadcn/ui** was skipped so far because plain Tailwind markup covered every form/dialog/accordion built to date without the extra dependency — reconsider it if a real need shows up (e.g. a genuinely complex dialog). **Tiptap** is still the right call for the Blog editor (Phase 5, not built yet); page-section rich text uses a plain textarea split on blank lines instead, which is enough for section copy but not a real editor.

**Lead notification email goes through the business mailbox over SMTP** (`lib/email/lead-notification.ts`, nodemailer, called from `submitLead`; Resend was removed). It no-ops until `SMTP_USER` + `SMTP_PASSWORD` are set (host/port default to `smtp.hostinger.com`/465; optional `LEAD_NOTIFY_TO` overrides the recipient, which otherwise is `site_settings.email`). Leads always save regardless of whether the email sends; the send runs in `after()` (visitor never waits), retries transient SMTP errors up to 3 times, logs failures with `console.error`, and writes the outcome to `leads.email_status`/`email_error`/`emailed_at` — `/admin/leads` shows that per lead with a Resend button. Production `LEAD_NOTIFY_TO` is `aamir.malik@mehmedsuperfood.pk` (set 2026-12-16; it overrides `site_settings.email`). Reply-To is the visitor's email when they gave one. Because it sends from the real mailbox, it aligns with the domain's existing Hostinger SPF/DKIM records.

Image uploads go through Supabase **Storage**, not a third-party service: a public `media` bucket (see `supabase/migrations/20260906180000_storage_media_bucket.sql`) with RLS-equivalent storage policies (public read, authenticated write) — same admin-only-write model as everything else.

## Where things live

- `/app/(site)/*` — public pages. `page.tsx` (home, fetches slug `"home"`) and `[slug]/page.tsx` (every other page) both go through `lib/pages.ts`'s `getPageBySlug`/`pageMetadata` and render via `components/sections/PageSections.tsx`. `layout.tsx` here wraps with `components/site/Header.tsx` + `Footer.tsx` — the admin routes deliberately don't get this layout.
- `/app/admin/*` — the custom dashboard, auth-gated via `proxy.ts` (Next.js 16 renamed the `middleware.ts` convention to `proxy.ts` — the exported function is `proxy`, not `middleware`; don't recreate a `middleware.ts` file out of habit)
- `/app/actions/leads.ts` — the one shared `submitLead` server action every lead form calls (general contact + bulk quote). Note: the `quote_form` section always submits `type: "quote"` regardless of which page hosts it, even on `/become-a-distributor` — the DB's `distributor` lead type exists but isn't wired up separately; this was a deliberate scope cut (identical fields, marginal value) rather than an oversight. Revisit only if the client actually wants to filter distributor vs. quote leads separately in `/admin/leads`.
- `/components/sections/*` — the closed section library (PLAN.md §3.1): `types.ts` (content shape + `FieldSchema` per type), `schemas.ts` (admin field schema + default content per type), `registry.tsx` (type → public renderer, used by `PageSections.tsx`), then one renderer file per type (`Hero.tsx`, `RichText.tsx`, `ProductGrid.tsx`, `TestimonialSlider.tsx` + its client-side `TestimonialCarousel.tsx`, `ContactForm.tsx`, `QuoteForm.tsx` + `QuoteFormFields.tsx`, etc.). `Reveal.tsx` is the shared scroll-reveal wrapper nearly every renderer uses. `Button.tsx` is the one pill-button component (solid/lime/outline variants) — use it instead of hand-rolling button markup. `Accent.tsx` exports `renderHeading(text, color)`, which every heading passes through to support the `**phrase**` italic-accent syntax (PLAN.md §5.2) — see the "heading accent syntax" convention above before touching any heading.
- `/components/admin/SectionEditorFields.tsx` — the one generic, recursive form that edits ANY section's JSON content by reading its `FieldSchema[]` from `schemas.ts`. This is why there's no per-type admin editor component — don't add one; extend the field schema instead. Its `image` field type renders `ImageUploadField.tsx` (upload-to-Storage + manual URL entry + thumbnail preview) — reuse that component directly wherever else a form needs an image, don't rebuild it (Products and Testimonials forms already do this).
- `/app/actions/media.ts` — `uploadImage(formData)`, the one upload path every image field goes through (Storage `media` bucket, via the session-aware server client so it's gated by the same "authenticated" storage policies as everything else).
- `/lib/email/resend.ts` — `sendLeadNotification`, called from `submitLead`. `server-only`-guarded and uses the admin client internally (to read `site_settings.email` as the notification recipient), so don't import it from a standalone script either — same caveat as `lib/supabase/admin.ts`.
- `/components/site/*` — `Header.tsx` (nav is hardcoded to match the pages actually seeded — see its own comment) and `Footer.tsx` (reads `site_settings`).
- `/lib/supabase/*` — `client.ts`/`server.ts` (session-aware, RLS-respecting) and `admin.ts` (service-role, bypasses RLS, `server-only`-guarded — **do not import `admin.ts` from a standalone Node script**; `server-only` throws unconditionally outside Next's build, which only aliases it to a no-op for server bundles. `scripts/seed.ts` constructs its own `createClient` from `@supabase/supabase-js` instead — copy that pattern for future one-off scripts). `types.ts` is real CLI-generated output.
- `/lib/pages.ts` — `getPageBySlug` + `pageMetadata`, shared by every public page route.
- `/lib/validations/leads.ts` — zod schemas (`generalLeadSchema`, `quoteLeadSchema`) shared between the client forms and `submitLead`.
- `/scripts/seed.ts` — idempotent content seed (run via `npm run seed`). Deliberately does NOT invent specific numeric business claims (years in business, partner counts) — see its own header comment and PLAN.md §8. Re-run it any time to reset seeded pages/products/testimonials/site_settings back to this baseline; it replaces a page's sections wholesale rather than diffing, so don't run it against a page an admin has hand-edited unless you mean to overwrite those edits.

## Working conventions

- **Section library is closed by design.** Adding a new page from the dashboard means composing existing section types, not writing new markup per page. Only add a new section type to `/components/sections` when a real page genuinely needs a layout none of the existing types cover — check PLAN.md §3.1's list first.
- **Colors are theme tokens, not literals.** The palette in PLAN.md §5.1 is confirmed from packaging, but applied the template's way: white page background, exactly two colors doing real work (`primary` green for full-bleed sections/buttons, `lime` for card backgrounds/accent text), everything else (`maroon`, `red`, `gold`) held in reserve rather than forced into the current sections. Every color goes through Tailwind theme tokens (`bg-primary`, `bg-lime`, `text-ink`, etc.) defined in `app/globals.css`, never a hardcoded hex in a component.
- **Design fidelity to the template is a hard requirement, not a vibe.** The client explicitly asked for an exact clone of `templatekit.selaraswp.com/restaurant`, and the first implementation pass drifted into a generic look instead — real rework was needed to fix it (PLAN.md §5 has the full before/after). Before inventing a new visual pattern for a section, check whether the template already has one and clone its layout/spacing/typography, not just its content structure. When in doubt, re-audit the live template (screenshot + `getComputedStyle` via the browser tools) rather than guessing from memory.
- **Heading accent syntax:** any heading field supports `**phrase**` for the italic-serif emphasis treatment (`components/sections/Accent.tsx`'s `renderHeading`). Every call site must pass an explicit accent `color` matching its own background (`text-lime` on dark/photo sections, the default `text-primary` on white ones) — there is no safe default, and getting this wrong makes the accented text invisible. This exact bug shipped once during the rebuild and was only caught by looking at a real screenshot, not by the type checker.
- **Check mobile, not just desktop, before calling a section done.** Layouts built around `position: absolute` (the Hero's floating widget cards and bottom-anchored headline/CTA block) can look perfect on desktop and completely collide on a narrow viewport — this happened once during the rebuild. Verify with the browser's mobile preset, not just a visual skim at desktop width.
- **All content is DB-driven, not hardcoded.** Copy, images, nav items, contact info, and section content live in Supabase tables (PLAN.md §3.3), edited via the dashboard. Placeholder content still goes through the DB/seed data, not inline JSX strings — that's the difference between "temporary copy" and "the dashboard actually works."
- **Every lead form behaves the same way**: react-hook-form + zod validation → the shared `submitLead` server action (`app/actions/leads.ts`) → insert into `leads` via the service-role client → inline success state (no redirect). Resend notification is a `TODO` in that same action, not yet wired — don't build a one-off flow per form; extend the shared pattern and its zod schema in `lib/validations/leads.ts`.
- **SEO fields are mandatory on every content model** that renders a public page (`pages`, `products`, `blog_posts`): seo_title, seo_description, og_image, canonical, no_index. Wire through `generateMetadata`, never skip it "for now."
- **Images:** always through `next/image`, always with real `alt` text. Placeholder images must be visually plausible stock (wheat/rice/sugarcane categories) — never invented "product photos" implying they're real Mehmed products.
- **No comments explaining what code does.** Only comment on non-obvious *why* (e.g., a Supabase RLS quirk, a Vercel/serverless constraint). This matches the general Claude Code house style, not something specific to this repo.
- **Don't build ahead of the current phase.** PLAN.md §7 defines the phase order (foundations → admin shell → public structure → content pages → blog → lead-gen → SEO → content population → QA → deploy). If you're mid-phase and notice work that belongs to a later phase, note it rather than doing it early — e.g., don't wire real analytics before the SEO phase.

## Environment variables (expected once scaffolded)

Values come from the Supabase/Vercel projects created under the business Gmail account (see "Accounts" above) — never from any project connected to this session's personal-account integrations.

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=      # server-only, never exposed to client
SMTP_USER=                       # business mailbox, e.g. info@mehmedsuperfood.pk
SMTP_PASSWORD=                   # that mailbox password -- secret, Vercel env only
ADMIN_ALLOWED_EMAILS=            # comma-separated allow-list for dashboard login
```

## Known open items (don't silently resolve these — flag back to the user)

See PLAN.md §8 in full. Color palette, the flour/Rizqan product facts, and the domain (mehmedsuperfood.pk) are now resolved. Still outstanding: Resend account, Mehmed Rice packaging/branding, vector logo files, real contact details, unconfirmed flour pack sizes beyond 5kg, regulatory certification marks, facility/lifestyle photography, real testimonial quotes. Until these arrive, placeholders must stay obviously placeholder (not fabricated as if real) and easy to find/replace.

## Accounts status

GitHub repo (`mehmedsuperfood07-prog/mehmed`), Vercel project (`mehmed`, under the `mehmed2` team scope), and Supabase project have all been created under the business Gmail. This machine's `gh`/`vercel` CLIs are logged in and the local repo is linked to the Vercel project (`.vercel/project.json`, git-ignored).

## Deployment status

**Live and verified**, as of this writing: https://mehmed.vercel.app — every route returns 200, real content renders (checked via DOM inspection and a live end-to-end lead submission that was confirmed in the database, then deleted).

Getting here took two real fixes, both worth knowing about:

1. **Deployment Protection** ("Vercel Authentication") was ON by default, gating every URL — including production — behind a Vercel login. Dashboard-only setting (Project → Settings → Deployment Protection), no CLI path; the client turned it off.
2. **The Vercel project's Framework Preset was "Other", not "Next.js"** — meaning Vercel ran `npm run build` successfully but had no idea how to serve the output, so *every* route 404'd (including static ones), even though the build logs looked completely clean. Fixed with a `vercel.json` at the repo root declaring `{"framework": "nextjs"}`, which overrides the dashboard preset. **If routes ever 404 in production despite a clean build log, check this first** — a clean build does not imply Vercel is serving it correctly.

Other status:
- Vercel's GitHub integration auto-deploys `main` to production on every push — has been doing so since the project was linked, so check `vercel ls` before assuming a deployment doesn't exist yet.
- Production and Preview env vars are set in the Vercel project: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_ALLOWED_EMAILS`. `RESEND_API_KEY` is intentionally not set yet, matching `.env.local`.
- Production aliases: `https://mehmed.vercel.app` and `https://mehmed-mehmed2.vercel.app`. Custom domain `mehmedsuperfood.pk` is not yet attached to the Vercel project.
- Testing-tool note: this session's Browser-preview pane sometimes fails to deliver a click to a button via ref/coordinate on this deployment specifically (no error, click silently no-ops — confirmed by checking button state and network requests after clicking), while a JS-dispatched `.click()` on the same element works immediately. If a browser-driven test looks like a submit button "does nothing," try `.click()` via the JS execution tool before concluding the app is broken.

## Commands

```
npm run dev      # local dev server (Turbopack), http://localhost:3000
npm run build    # production build
npm run start    # run a production build locally
npm run lint     # eslint
npm run seed     # idempotent content seed -- see scripts/seed.ts
```

```
npx supabase migration list                              # compare local vs. remote migrations
npx supabase db push                                      # apply new migrations to the linked project
npx supabase gen types typescript --linked > lib/supabase/types.ts   # regenerate types after any schema change
```

## Current state

- Next.js 16 (App Router) + TypeScript + Tailwind v4 scaffolded, brand palette wired into `app/globals.css` as theme tokens
- **Design was rebuilt once already to actually match the template** (Inter + Instrument Serif italic accent, pill buttons, white base with two-color discipline, template-cloned section layouts — PLAN.md §5 has the full detail and the reasoning). The first version used a different font (Fraunces) and a generic Tailwind-defaults look instead of cloning the template; don't reintroduce that drift by "improving" a section's look without checking what the template actually does there.
- `.env.local` holds real Supabase project credentials plus `ADMIN_ALLOWED_EMAILS=mehmedsuperfood07@gmail.com`; `RESEND_API_KEY` still blank (email notifications no-op until it's set, but everything else works without it)
- Database schema applied to the live Supabase project (`supabase/migrations/20260906120000_init_schema.sql`, all 8 tables, RLS policies). CLI is logged in and linked. Future schema changes: new migration file → `npx supabase db push` → regenerate types — don't hand-edit the live schema from the dashboard
- `proxy.ts` gates `/admin/*` on an authenticated session matching `ADMIN_ALLOWED_EMAILS`; the only admin account is `mehmedsuperfood07@gmail.com`, created manually in Supabase Auth (no public sign-up anywhere — PLAN.md §3.1)
- **Admin dashboard**, verified as far as possible without the admin password (build, lint, real-browser auth-redirect checks on every route, and direct DB queries to confirm joins/data shapes) — actual sign-in and clicking through the forms still needs the client to test:
  - `/admin/login`, `/admin` (overview with live counts), `/admin/leads` (real inbox, status dropdown via server action)
  - `/admin/pages`, `/admin/pages/new`, `/admin/pages/[id]` — full Pages CRUD: metadata form (title/slug/SEO/status/no-index), and a section manager (add/reorder/remove/edit) built on the generic `SectionEditorFields` form
  - `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, `/admin/products/categories` — full Products + Categories CRUD, sharing one `ProductForm` component for both create and edit
  - `/admin/testimonials` — add/edit/delete testimonials (expand-to-edit list, same interaction pattern as the Pages section manager)
  - Image fields everywhere (`SectionEditorFields`, `ProductForm`, `TestimonialForm`, `SettingsForm`) use the same `ImageUploadField` → `uploadImage` server action → Supabase Storage `media` bucket
  - `/admin/settings` — edits the `site_settings` singleton row (phone, WhatsApp, email, address, opening hours, logo, Facebook/Instagram URLs). `header_nav`/`footer_nav` columns exist in the schema but aren't wired to this form or to `Header.tsx`/`Footer.tsx` (both still hardcode their nav) — don't assume editing settings changes navigation.
  - Sidebar nav (`app/admin/(dashboard)/layout.tsx`) lists Overview/Pages/Products/Testimonials/Leads/Settings — extend `NAV_ITEMS` as the Blog screen gets built; don't add dead links ahead of the page existing
- **All 17 section-library types have real renderers** (`components/sections/`): Hero (homepage only), PageHeader (every inner page's actual hero — see below), LogoCarousel (pure-CSS marquee), RichText, ImageWithText, StatsCounter (count-up on scroll), FeatureGrid, ProductGrid (homepage grid, live DB query), ProductList (Menu-page category-grouped listing, live DB query), CoverageArea, TestimonialSlider (live DB query + Embla carousel), CTABanner, FAQAccordion, Gallery, ContactForm (dark full-bleed variant), ContactInfo (reads `site_settings` live), QuoteForm — the last two forms fully wired to `submitLead`, not just visual.
- **`Hero` vs `PageHeader` — don't conflate these.** `Hero` is the homepage-only rich pattern (floating widget cards, full overlay). `PageHeader` is what every other page actually opens with in the template (split photo+title / cream info panel, no floating cards, no CTAs). Reusing `Hero` everywhere was the single biggest fidelity gap found when the client asked to "check the rest of the pages" — don't repeat that mistake by defaulting a new page's first section to `Hero`; check which one the template actually uses for that page type first.
- **`ProductGrid` vs `ProductList` — also not interchangeable.** `ProductGrid` is the homepage's flat "Best Sellers" grid inside a white card on a green band. `ProductList` is the Products/Menu page's category-grouped listing (photo beside a stack of lime row-cards). Picking the wrong one for a given page is exactly the kind of mistake the audit above was trying to prevent.
- **Public site is real and seeded**, not the create-next-app starter: `/`, `/products`, `/about`, `/contact`, `/faq`, `/reviews`, `/become-a-distributor` all exist as `pages` rows built from these sections, seeded via `npm run seed` (idempotent, safe to re-run — replaces a page's sections wholesale, so don't re-run it against a page an admin has hand-edited unless overwriting is intended). Verified in a real browser: every page renders correct content/SEO titles and correct interactive behavior (FAQ accordion, testimonial carousel), a live contact-form submission was confirmed to land in the `leads` table (then deleted as a test row), and every `/admin/*` route correctly redirects an unauthenticated visitor to `/admin/login`.
- **Gallery page (PLAN.md §2.7) deliberately not built yet** — it exists only to show photos, and there are none yet (see the known image gap below), so an empty Gallery page isn't worth shipping. Build it once real facility/product photography exists.
- **Known gap**: no real images anywhere, even though upload now works. The client shared product-packaging *photos* in chat, which gives Claude something to look at but not a file to upload — every `image_url` is still null, and renderers show a "photo coming soon" placeholder rather than a broken image. Fixing this now just needs the client to actually use the working upload button in `/admin/products/[id]` (or send the image files directly some other way).
- **Blog is built**: `/blog` (header/SEO from the `blog` row in `pages`, post grid from `lib/blog.ts`) and `/blog/<slug>` (BlogPosting + BreadcrumbList JSON-LD, `.post-body` styles in globals.css). Admin at `/admin/blog` with a Tiptap editor; content is stored as Tiptap JSON in `blog_posts.content` and rendered server-side with the same `lib/blog-extensions.ts` config (links deliberately not nofollow/_blank). Saving a post revalidates `/blog`, the post and the sitemap immediately.
- **Not built yet**: Gallery page (see above), a nav editor (header_nav/footer_nav are schema-only).
- **SEO/technical audit done** (pre-indexing pass): `lib/site.ts` holds the canonical `SITE_URL` constant (`https://mehmedsuperfood.pk` — hardcoded, not an env var, since canonical/OG URLs must point to the same authority regardless of which environment renders them). `lib/pages.ts`'s `pageMetadata` now always emits a **self-referencing canonical** (`page.canonical_url` remains a rare override, not the only path to a canonical tag) plus full OpenGraph/Twitter tags, falling back to `site_settings.logo_url` as the default share image. `app/robots.ts` and `app/sitemap.ts` are real routes now (sitemap pulls from `pages` where `status=published` and `no_index=false`); robots disallows `/admin`, and `app/admin/layout.tsx` additionally sets `noindex` on the whole admin tree as defense in depth (proxy.ts auth-gates the dashboard, but `/admin/login` itself was previously a publicly indexable page). `getPageBySlug` now filters on `status=published` — previously a **draft page was publicly reachable at its slug the moment it was created** (pages default to `draft`), fixed here. `components/seo/OrganizationSchema.tsx` renders sitewide Organization JSON-LD (name/logo/address/contactPoint/sameAs) from live `site_settings`, included in `app/(site)/layout.tsx`.
  - **Still open before submitting to Search Console**: `mehmedsuperfood.pk`'s DNS still isn't pointed at Vercel (see "Nameservers" — unresolved as of this writing), so canonical URLs currently resolve to nothing publicly; don't request indexing until that's fixed. `blog_posts` has `seo_title`/`seo_description` but no `canonical_url`/`no_index`/`og_image_url` columns (fine for now since no blog routes exist yet — revisit when Blog is actually built). **Products have their own pages** at `/products/<slug>` (`app/(site)/products/[slug]/page.tsx`, data via `lib/products.ts`): published-only, SEO columns on `products` (migration `20261218120000`, edited in the admin product form), Product + BreadcrumbList JSON-LD (brand = first word of the name, so Rizqan products are branded Rizqan), listed in the sitemap, and linked from both product card components. The banner photo and quote form are read from the `/products` page's own sections rather than duplicated per product. Both pages and products build metadata through `seoMetadata` in `lib/pages.ts`.
  - **Real favicon wired**: the client sent a proper square icon (96×96 PNG, badge-style "MEHMED" mark) — it's `app/icon.png` + `app/apple-icon.png` (Next.js's file-convention icons, auto-generates the `<link rel="icon">`/`<link rel="apple-touch-icon">` tags, no code needed). The old scaffold `app/favicon.ico` was deleted rather than kept alongside it, to avoid two competing icon sources. 96×96 covers standard browser favicon sizes fine; if the client ever sends a higher-res version (180×180+ is ideal for `apple-icon.png`), swap the files in place.
- Screenshot caveat for future sessions: this session's Browser-pane preview showed a cosmetic sticky-header artifact when scrolling programmatically and screenshotting (header appears to "float" mid-frame). Direct DOM inspection (`getBoundingClientRect`) confirmed the actual page is correct (`position: sticky` computing `top: 0` as expected) — treat it as a preview-tool rendering quirk, not a site bug, unless a real browser confirms otherwise.
