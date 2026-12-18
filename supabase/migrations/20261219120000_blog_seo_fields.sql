-- Blog posts get the remaining mandatory SEO fields (CLAUDE.md conventions)
-- now that /blog/<slug> routes exist.
alter table blog_posts add column og_image_url text;
alter table blog_posts add column canonical_url text;
alter table blog_posts add column no_index boolean not null default false;
