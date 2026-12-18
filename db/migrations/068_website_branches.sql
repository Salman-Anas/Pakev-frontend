-- ============================================================================
--  Website - branches
--  Run this in Supabase -> SQL Editor -> New query -> paste -> Run
--  Run AFTER 067_website_products_description_youtube.sql
--  (numbering continues the global sequence shared by every app).
--  Safe to run again: rows are matched on mongo_id and updated in place.
--
--  WHAT CHANGES
--  website_branches replaces the MongoDB branches collection on the website's
--  Branches page. The 21 branches below are copied from MongoDB
--  (test.branches export). Phone numbers that lost their leading 0 in the
--  export are stored with it (3xxxxxxxxx -> 03xxxxxxxxx).
--
--  ACCESS
--  The website only reads: anon and authenticated get SELECT only. Editing
--  will come from the admin desktop app, which adds its own write policies.
-- ============================================================================

create table if not exists public.website_branches (
    id          uuid primary key default gen_random_uuid(),
    mongo_id    text unique,
    city        text not null,
    holder      text not null default '',
    phone       text not null,
    address     text not null default '',
    sort_order  integer not null default 0,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

-- website_set_updated_at() comes from 065.
drop trigger if exists trg_website_branches_updated_at on public.website_branches;
create trigger trg_website_branches_updated_at before update on public.website_branches
    for each row execute function public.website_set_updated_at();

alter table public.website_branches enable row level security;
drop policy if exists "website public read" on public.website_branches;
create policy "website public read" on public.website_branches
    for select to anon, authenticated using (true);
grant select on public.website_branches to anon, authenticated;

insert into public.website_branches (mongo_id, city, holder, phone, address, sort_order) values
    ('69ea2313538c7d933f3682d1', 'Head Rajkan', 'Mr. Jawad Ashraf', '03247025901', '4F5V+VMH PAK EV in the back of ZTBL, Rajkan, Pakistan', 0),
    ('69ea2313538c7d933f3682d2', 'Karachi', 'Hafiz Sajjad', '03020029229', 'LG-48A Glamour View-1, Smama Bus Stop, University Road, Karachi.', 1),
    ('69ea2313538c7d933f3682d3', 'Lahore', 'Mr. Waqas Ali', '03312416728', 'Pak ev Nishat colony near milad chock nala wali side Lahore', 2),
    ('69ea2313538c7d933f3682d4', 'Rawalpindi', 'Mr. Waqas Ali', '03318265818', 'Shop#K19, Bobi Pan Wali Gali, cometee Chock, Main Muree Road Rawalpindi', 3),
    ('69ea2313538c7d933f3682d5', 'Bahawalpur', 'Mr. Khubab', '03253836600', 'Giri Ganj Bazaar, Mohallah Islampura, Old City, Bahawalpur', 4),
    ('69ea2313538c7d933f3682d6', 'Sialkot', 'Mr. Qamar Hussain', '03159535444', 'Near Zamzam Bakery Adda Rangpur Puli Gondal Road Sialkot', 5),
    ('69ea2313538c7d933f3682d7', 'Sargodha', 'Hafiz Khizr Hayat Shal', '03339608605', 'Ahmed Solar & Pak EV Farooq Noori Gate Main Road Farooq Sargodha', 6),
    ('69ea2313538c7d933f3682d8', 'Faisalabad', 'Mr. Abu Huraira', '03000611830', 'Rasool Park, Near Al-Noor Garden Gate No. #2, Madina Town, Faisalabad', 7),
    ('69ea2313538c7d933f3682d9', 'Dera Ghazi Khan', 'Mr. Tahir Iqbal', '03346736216', 'Khayaban E Sarwar Block A Near TopSun office Dera Ghazi Khan', 8),
    ('69ea2313538c7d933f3682da', 'Charsadda', 'Mr. Tayyab', '03339062638', 'Near Ali plaza mardan road charsadda', 9),
    ('69ea2313538c7d933f3682db', 'Bakkar', 'Mr. Rao Qaiser', '03324139152', 'Near Railway Football Ground Tehsil Kalur Kot District Bhakkar', 10),
    ('69ea2313538c7d933f3682dc', 'Talagang', 'Mr. Umer', '03318265818', 'Minhaj chowk V.p.o Saghar tehsil Talagang disst Talagang', 11),
    ('69ea2313538c7d933f3682dd', 'Lakkimarwat', 'Mr. Tanveer Khan', '03499619243', 'Workshop No.19 Sarai gambilla bazar Near sarai gambilla pump (kpk) lakki marwat', 12),
    ('69ea2313538c7d933f3682de', 'Kotmomin', 'Mr. Kamran Bilal', '03006066398', 'Mashraqi Bazar bhabra Sialvi Attar house', 13),
    ('69ea2313538c7d933f3682df', 'Toba Tek Singh', 'Mr. Asad Virk', '03097641402', 'Pak EV Warayam Wala Road Near Rehmat Petroleum Toba Tek Singh', 14),
    ('69ea2313538c7d933f3682e0', 'Peshawer', 'Mr. Muhammad Rehman', '03339178723', 'Shop No2596 Tipu Sultan Road, Kali Bari Bazar Peshawar Sadder', 15),
    ('69ea2313538c7d933f3682e1', 'Melsi', 'Mr. M Shoukat', '03003767242', 'Colony Chowk Kahror Pakka, Road fine city town Melsi', 16),
    ('69ea2313538c7d933f3682e2', 'Sadiqabad', 'Mr. Javed', '03087985302', 'Javed motor workshop near big Bazar sadiqabad', 17),
    ('69ea2313538c7d933f3682e3', 'Islamabad', 'Engr Ajmal', '03308512718', '', 18),
    ('69ea2313538c7d933f3682e4', 'Jehlum', 'Rameez Yusuf', '03337827124', 'Jehlum', 19),
    ('69ea2313538c7d933f3682e5', 'Nowshera', 'Mr. Waqas Ali', '03312416728', '', 20)
on conflict (mongo_id) do update set
    city = excluded.city, holder = excluded.holder, phone = excluded.phone,
    address = excluded.address, sort_order = excluded.sort_order;
