-- ============================================================================
--  Website - customer accounts, shopping cart, profile pictures
--  Run this in Supabase -> SQL Editor -> New query -> paste -> Run
--  Run AFTER 068_website_branches.sql
--  (numbering continues the global sequence shared by every app).
--  Safe to run again.
--
--  WHAT CHANGES
--  website_customers replaces the MongoDB users collection (a fresh start:
--  MongoDB users are not copied). The website's Express backend signs
--  customers in against this table (email + password, email OTP on sign-up /
--  password reset, Google).
--
--    website_customers     one row per customer account
--    website_cart_items    what each customer has in their cart
--    bucket website-customer-avatars   optional profile pictures
--
--  An order can only be placed once phone, address and city are filled in
--  (profile_complete). Profile picture is optional.
--
--  ACCESS
--  These tables hold password hashes and addresses, so anon and authenticated
--  get NOTHING: RLS is on with no policies. Only the website backend, using
--  the service role key, reads and writes them.
-- ============================================================================

create table if not exists public.website_customers (
    id              uuid primary key default gen_random_uuid(),
    name            text not null check (char_length(name) between 1 and 80),
    email           text not null unique check (email = lower(email)),
    password_hash   text not null,                 -- bcrypt
    auth_provider   text not null default 'email' check (auth_provider in ('email', 'google')),
    google_sub      text unique,
    is_verified     boolean not null default false,
    -- SHA-256 of the current one time code, never the code itself.
    otp_hash        text,
    otp_expires_at  timestamptz,
    otp_attempts    integer not null default 0,
    phone           text check (phone is null or phone ~ '^03[0-9]{9}$'),
    address         text check (address is null or char_length(address) <= 300),
    city            text check (city is null or char_length(city) <= 60),
    avatar_path     text,                          -- object path in website-customer-avatars
    profile_complete boolean generated always as (
        coalesce(phone, '') <> '' and coalesce(btrim(address), '') <> '' and coalesce(btrim(city), '') <> ''
    ) stored,
    last_login_at   timestamptz,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);

comment on table public.website_customers is
    'PAK EV website customer accounts. Backend-only (service role). Replaces the MongoDB users collection. client/069.';

create table if not exists public.website_cart_items (
    id           uuid primary key default gen_random_uuid(),
    customer_id  uuid not null references public.website_customers(id) on delete cascade,
    product_id   uuid not null references public.products(id) on delete cascade,
    quantity     integer not null check (quantity between 1 and 99),
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now(),
    unique (customer_id, product_id)
);

create index if not exists website_cart_items_customer_idx on public.website_cart_items (customer_id);

comment on table public.website_cart_items is
    'Shopping cart of each website customer. Backend-only (service role). client/069.';

-- website_set_updated_at() comes from 065.
drop trigger if exists trg_website_customers_updated_at on public.website_customers;
create trigger trg_website_customers_updated_at before update on public.website_customers
    for each row execute function public.website_set_updated_at();

drop trigger if exists trg_website_cart_items_updated_at on public.website_cart_items;
create trigger trg_website_cart_items_updated_at before update on public.website_cart_items
    for each row execute function public.website_set_updated_at();

alter table public.website_customers  enable row level security;
alter table public.website_cart_items enable row level security;
revoke all on public.website_customers  from anon, authenticated;
revoke all on public.website_cart_items from anon, authenticated;


-- Profile pictures -----------------------------------------------------------------
-- PUBLIC like product-images, so the site can show one without signing. Only
-- the backend uploads (service role); object paths start with the customer id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('website-customer-avatars', 'website-customer-avatars', true, 2097152,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
