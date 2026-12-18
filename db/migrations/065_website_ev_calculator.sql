-- ============================================================================
--  Website - EV Conversion Calculator tables
--  Run this in Supabase -> SQL Editor -> New query -> paste -> Run
--  Run AFTER Admin_Desktop/db/migrations/064_admin_products_available_on_website.sql
--  (numbering continues the global sequence shared by every app).
--  Then run 066_website_ev_calculator_seed.sql to copy the data from MongoDB.
--  Safe to run again.
--
--  WHAT CHANGES
--  Every table the PAK EV website owns starts with website_. These replace the
--  MongoDB collections evchargers, evbatteries, evkits, evbikes and evranges.
--
--    website_ev_chargers          one row per charger
--    website_ev_batteries         one row per battery (price, box price, Ah)
--    website_ev_kits              one row per motor kit
--    website_ev_bikes             one row per bike (70cc, 100cc, ...)
--    website_ev_bike_kits         which kits fit which bike, in dropdown order
--    website_ev_kit_batteries     which batteries fit which kit, in order
--    website_ev_battery_chargers  which chargers fit which battery, in order
--    website_ev_ranges            km per charge for a kit + battery pair
--
--  mongo_id keeps the original MongoDB _id so the two databases can be
--  compared while the website runs on both. Drop it once MongoDB is gone.
--
--  ACCESS
--  The website only reads, so anon and authenticated get SELECT only. Editing
--  will come from the admin desktop app, which adds its own write policies.
-- ============================================================================

create table if not exists public.website_ev_chargers (
    id          uuid primary key default gen_random_uuid(),
    mongo_id    text unique,
    name        text not null,
    price       integer not null check (price >= 0),
    amperes     numeric not null default 0 check (amperes >= 0),
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

create table if not exists public.website_ev_batteries (
    id          uuid primary key default gen_random_uuid(),
    mongo_id    text unique,
    name        text not null,
    price       integer not null check (price >= 0),
    box_price   integer not null default 0 check (box_price >= 0),
    amperes     numeric not null default 0 check (amperes >= 0),
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

create table if not exists public.website_ev_kits (
    id            uuid primary key default gen_random_uuid(),
    mongo_id      text unique,
    name          text not null,
    price         integer not null check (price >= 0),
    fitting_cost  integer not null default 0 check (fitting_cost >= 0),
    top_speed     integer not null default 0 check (top_speed >= 0),  -- km/h
    created_at    timestamptz not null default now(),
    updated_at    timestamptz not null default now()
);

create table if not exists public.website_ev_bikes (
    id          uuid primary key default gen_random_uuid(),
    mongo_id    text unique,
    name        text not null,
    sort_order  integer not null default 0,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

create table if not exists public.website_ev_bike_kits (
    bike_id     uuid not null references public.website_ev_bikes(id) on delete cascade,
    kit_id      uuid not null references public.website_ev_kits(id) on delete cascade,
    sort_order  integer not null default 0,
    primary key (bike_id, kit_id)
);

create table if not exists public.website_ev_kit_batteries (
    kit_id      uuid not null references public.website_ev_kits(id) on delete cascade,
    battery_id  uuid not null references public.website_ev_batteries(id) on delete cascade,
    sort_order  integer not null default 0,
    primary key (kit_id, battery_id)
);

create table if not exists public.website_ev_battery_chargers (
    battery_id  uuid not null references public.website_ev_batteries(id) on delete cascade,
    charger_id  uuid not null references public.website_ev_chargers(id) on delete cascade,
    sort_order  integer not null default 0,
    primary key (battery_id, charger_id)
);

create table if not exists public.website_ev_ranges (
    id          uuid primary key default gen_random_uuid(),
    mongo_id    text unique,
    kit_id      uuid not null references public.website_ev_kits(id) on delete cascade,
    battery_id  uuid not null references public.website_ev_batteries(id) on delete cascade,
    range_km    integer not null check (range_km >= 0),
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now(),
    unique (kit_id, battery_id)
);

create index if not exists idx_website_ev_bike_kits_kit          on public.website_ev_bike_kits (kit_id);
create index if not exists idx_website_ev_kit_batteries_battery  on public.website_ev_kit_batteries (battery_id);
create index if not exists idx_website_ev_battery_chargers_chg   on public.website_ev_battery_chargers (charger_id);
create index if not exists idx_website_ev_ranges_battery         on public.website_ev_ranges (battery_id);

-- Keep updated_at current on every edit.
create or replace function public.website_set_updated_at()
returns trigger language plpgsql as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

do $$
declare t text;
begin
    foreach t in array array[
        'website_ev_chargers', 'website_ev_batteries', 'website_ev_kits',
        'website_ev_bikes', 'website_ev_ranges'
    ] loop
        execute format('drop trigger if exists trg_%1$s_updated_at on public.%1$I', t);
        execute format(
            'create trigger trg_%1$s_updated_at before update on public.%1$I
             for each row execute function public.website_set_updated_at()', t);
    end loop;
end
$$;

-- Read-only public access for the website.
do $$
declare t text;
begin
    foreach t in array array[
        'website_ev_chargers', 'website_ev_batteries', 'website_ev_kits',
        'website_ev_bikes', 'website_ev_bike_kits', 'website_ev_kit_batteries',
        'website_ev_battery_chargers', 'website_ev_ranges'
    ] loop
        execute format('alter table public.%I enable row level security', t);
        execute format('drop policy if exists "website public read" on public.%I', t);
        execute format(
            'create policy "website public read" on public.%I for select to anon, authenticated using (true)', t);
        execute format('grant select on public.%I to anon, authenticated', t);
    end loop;
end
$$;
