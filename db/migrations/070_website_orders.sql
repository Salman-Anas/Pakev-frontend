-- ============================================================================
--  Website - orders from the website cart, fresh customer accounts
--  Run this in Supabase -> SQL Editor -> New query -> paste -> Run
--  Run AFTER 069_website_customers_and_cart.sql
--  (numbering continues the global sequence shared by every app; the last
--  orders change was dealers/058).
--  Safe to run again.
--
--  WHAT CHANGES
--
--  1. website_customers starts fresh: MongoDB users are NOT copied over, so
--     the legacy_id column (their old MongoDB _id) is dropped.
--
--  2. website_cart_items takes any quantity a customer wants (1 to 9999,
--     a sanity cap, not a stock limit). The website no longer shows stock.
--
--  3. public.orders learns a third kind of party, the website customer:
--
--       order_type 'website'      WO-000001, WO-000002 ... (own counter)
--       website_customer_id       -> website_customers(id)
--       website_delivery          name / phone / email / address / city as
--                                 they were when the order was placed, so
--                                 a later profile edit does not move it
--       price_list 'online'       always; lines use products.online_price
--       is_order_approved false   head office approves it, like a DS- order
--
--     customer_id and dealer_id stay NULL on a website order.
--
--  4. website_place_order(customer) turns the customer's cart into an order
--     in one transaction: order row, one order_items line per cart line at
--     today's online price, cart emptied. Backend only (service role).
--
--  BEFORE THE APPS ARE UPDATED
--  The warehouse / assembly / logistics boards show every order whose type is
--  not 'dealer' (or that is approved). A WO- order, approved or not, will show
--  there as if it were a customer order until those boards learn about
--  'website'. Approving a WO- order is the admin app's to add.
-- ============================================================================


-- 1. Fresh customer accounts -------------------------------------------------------
alter table public.website_customers drop column if exists legacy_id;


-- 2. Any quantity in the cart --------------------------------------------------------
alter table public.website_cart_items drop constraint if exists website_cart_items_quantity_check;
alter table public.website_cart_items drop constraint if exists website_cart_items_quantity_chk;
alter table public.website_cart_items
    add constraint website_cart_items_quantity_chk check (quantity between 1 and 9999);


-- 3. Website orders in public.orders -------------------------------------------------
alter table public.orders add column if not exists website_customer_id uuid;
alter table public.orders add column if not exists website_delivery jsonb;

do $$
begin
    if not exists (select 1 from pg_constraint where conname = 'orders_website_customer_id_fkey') then
        alter table public.orders
            add constraint orders_website_customer_id_fkey
            foreign key (website_customer_id) references public.website_customers(id) on delete restrict;
    end if;
end $$;

create index if not exists idx_orders_website_customer
    on public.orders (website_customer_id, created_at desc)
    where website_customer_id is not null;

comment on column public.orders.website_customer_id is
    'Website (WO-) orders only: the PAK EV website account that placed it. client/070.';
comment on column public.orders.website_delivery is
    'Website (WO-) orders only: {name, phone, email, address, city} copied from the website account when the order was placed. client/070.';

-- The type list. Same constraint names as dealers/040, which these replace.
alter table public.orders drop constraint if exists orders_order_type_chk;
alter table public.orders
    add constraint orders_order_type_chk
    check (order_type in ('dealer', 'customer', 'dealer_refund', 'website'));

alter table public.orders drop constraint if exists orders_party_chk;
alter table public.orders
    add constraint orders_party_chk check (
        (order_type = 'customer'
            and customer_id is not null and dealer_id is null and website_customer_id is null)
        or
        (order_type in ('dealer', 'dealer_refund')
            and dealer_id is not null and customer_id is null and website_customer_id is null)
        or
        (order_type = 'website'
            and website_customer_id is not null and customer_id is null and dealer_id is null)
    );

-- Waits for head office, like a dealer order.
alter table public.orders drop constraint if exists orders_approval_chk;
alter table public.orders
    add constraint orders_approval_chk check (
        (order_type in ('dealer', 'dealer_refund', 'website')) = (is_order_approved is not null)
    );

alter table public.orders drop constraint if exists orders_website_price_list_chk;
alter table public.orders
    add constraint orders_website_price_list_chk
    check (order_type <> 'website' or price_list = 'online');

alter table public.orders drop constraint if exists orders_website_delivery_chk;
alter table public.orders
    add constraint orders_website_delivery_chk
    check ((order_type = 'website') = (website_delivery is not null));

comment on column public.orders.order_type is
    '''customer'' (CO-), ''dealer'' (DS-, a dealer ordering from us), ''dealer_refund'' (DR-, a dealer sending products back) or ''website'' (WO-, placed on the PAK EV website, client/070).';

-- WO- numbers, minted by the same generator as the others (dealers/040 + website).
create sequence if not exists public.orders_website_tracking_seq;

create or replace function public.customer_care_generate_order_tracking_id(
    p_order_type text
)
returns text
language plpgsql
as $$
declare
    v_type text := lower(btrim(coalesce(p_order_type, '')));
begin
    if v_type = 'dealer' then
        return 'DS-' || lpad(nextval('public.orders_dealer_tracking_seq')::text, 6, '0');
    elsif v_type = 'dealer_refund' then
        return 'DR-' || lpad(nextval('public.orders_dealer_refund_tracking_seq')::text, 6, '0');
    elsif v_type = 'customer' then
        return 'CO-' || lpad(nextval('public.orders_customer_tracking_seq')::text, 6, '0');
    elsif v_type = 'website' then
        return 'WO-' || lpad(nextval('public.orders_website_tracking_seq')::text, 6, '0');
    else
        raise exception
            'Cannot build a tracking id: unknown order_type "%". Expected ''dealer'', ''dealer_refund'', ''customer'' or ''website''.',
            p_order_type;
    end if;
end;
$$;

comment on column public.orders.tracking_id is
    'Human-facing order number, minted by a trigger on insert. DS-000001 dealer, DR-000001 dealer refund, CO-000001 customer, WO-000001 website (client/070); each prefix counts on its own. Never write this from the client.';


-- 4. Cart -> order ---------------------------------------------------------------------
-- Raises (SQLSTATE P0001) with a message meant for the customer when the
-- order cannot be placed; the backend passes that message on.
create or replace function public.website_place_order(p_customer_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = public
as $fn$
declare
    v_customer public.website_customers;
    v_order    public.orders;
    v_lines    integer;
    v_hidden   integer;
    v_total    numeric(12,2);
begin
    -- Row lock: a double click waits here, then finds the cart already empty.
    select * into v_customer
      from public.website_customers
     where id = p_customer_id
       for update;

    if not found or not v_customer.is_verified then
        raise exception 'Customer account not found';
    end if;
    if not v_customer.profile_complete then
        raise exception 'Add your phone number, address and city before placing an order';
    end if;

    select count(*),
           count(*) filter (where not p.is_available_on_website),
           coalesce(sum(p.online_price * c.quantity), 0)
      into v_lines, v_hidden, v_total
      from public.website_cart_items c
      join public.products p on p.id = c.product_id
     where c.customer_id = p_customer_id;

    if v_lines = 0 then
        raise exception 'Your cart is empty';
    end if;
    if v_hidden > 0 then
        raise exception 'Some items in your cart are no longer available. Remove them and try again.';
    end if;

    insert into public.orders (
        order_type, price_list, website_customer_id, website_delivery,
        total_amount, is_order_approved
    ) values (
        'website', 'online', v_customer.id,
        jsonb_build_object(
            'name',    v_customer.name,
            'phone',   v_customer.phone,
            'email',   v_customer.email,
            'address', v_customer.address,
            'city',    v_customer.city
        ),
        v_total, false
    )
    returning * into v_order;

    insert into public.order_items (order_id, product_id, unit_price, quantity)
    select v_order.id, c.product_id, p.online_price, c.quantity
      from public.website_cart_items c
      join public.products p on p.id = c.product_id
     where c.customer_id = p_customer_id
     order by c.created_at;

    delete from public.website_cart_items where customer_id = p_customer_id;

    return v_order;
end;
$fn$;

comment on function public.website_place_order(uuid) is
    'PAK EV website: turns the customer''s cart into a WO- order (online prices, not approved) and empties the cart. Backend only. client/070.';

revoke execute on function public.website_place_order(uuid) from public, anon, authenticated;
grant execute on function public.website_place_order(uuid) to service_role;
