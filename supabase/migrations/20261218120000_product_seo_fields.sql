-- Products now have their own public pages (/products/<slug>), so they get
-- the same mandatory SEO fields as `pages` (see CLAUDE.md conventions).
alter table products add column seo_title text;
alter table products add column seo_description text;
alter table products add column og_image_url text;
alter table products add column canonical_url text;
alter table products add column no_index boolean not null default false;
