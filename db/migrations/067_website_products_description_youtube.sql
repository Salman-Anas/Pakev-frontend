-- ============================================================================
--  Website - product description and YouTube link
--  Run this in Supabase -> SQL Editor -> New query -> paste -> Run
--  Run AFTER 066_website_ev_calculator_seed.sql
--  (numbering continues the global sequence shared by every app).
--  Safe to run again.
--
--  WHAT CHANGES
--  products gains two optional columns the PAK EV website shows on a
--  product's page:
--      description   free text, line breaks kept
--      youtube_url   a link to a video about the product
--  Both start empty. Products only appear on the website when
--  is_available_on_website is on (Admin_Desktop/064). Every app keeps
--  working unchanged; nothing else reads these yet.
-- ============================================================================

alter table public.products add column if not exists description text;
alter table public.products add column if not exists youtube_url text;

comment on column public.products.description is
    'Shown on the product page of the PAK EV website. Line breaks are kept. client/067.';
comment on column public.products.youtube_url is
    'Optional link to a video about the product, shown on the website product page. client/067.';
