-- ============================================================================
--  Website - notes on cart items and on the whole order
--  Run this in Supabase -> SQL Editor -> New query -> paste -> Run
--  Run AFTER 071_website_product_reviews.sql
--  (numbering continues the global sequence shared by every app).
--  Safe to run again.
--
--  WHAT CHANGES
--  1. website_cart_items.note: the customer's note on one cart line
--     ("blue colour", "fit it to a 70cc"), up to 300 characters.
--
--  2. website_place_order(customer, note) replaces website_place_order(customer):
--     each line's note goes to order_items.customer_note and the note on the
--     whole order to orders.special_note - the same columns customer care
--     writes, so every app already shows them. The note is optional, so
--     calling it with the customer alone still works.
-- ============================================================================

alter table public.website_cart_items add column if not exists note text;

alter table public.website_cart_items drop constraint if exists website_cart_items_note_chk;
alter table public.website_cart_items
    add constraint website_cart_items_note_chk check (note is null or char_length(note) <= 300);

comment on column public.website_cart_items.note is
    'The customer''s note on this cart line; becomes order_items.customer_note when the order is placed. client/072.';


drop function if exists public.website_place_order(uuid);

create or replace function public.website_place_order(p_customer_id uuid, p_note text default null)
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
    v_note     text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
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
        total_amount, is_order_approved, special_note
    ) values (
        'website', 'online', v_customer.id,
        jsonb_build_object(
            'name',    v_customer.name,
            'phone',   v_customer.phone,
            'email',   v_customer.email,
            'address', v_customer.address,
            'city',    v_customer.city
        ),
        v_total, false, v_note
    )
    returning * into v_order;

    insert into public.order_items (order_id, product_id, unit_price, quantity, customer_note)
    select v_order.id, c.product_id, p.online_price, c.quantity, nullif(btrim(coalesce(c.note, '')), '')
      from public.website_cart_items c
      join public.products p on p.id = c.product_id
     where c.customer_id = p_customer_id
     order by c.created_at;

    delete from public.website_cart_items where customer_id = p_customer_id;

    return v_order;
end;
$fn$;

comment on function public.website_place_order(uuid, text) is
    'PAK EV website: turns the customer''s cart into a WO- order (online prices, not approved), with line notes and an order note, and empties the cart. Backend only. client/070, 072.';

revoke execute on function public.website_place_order(uuid, text) from public, anon, authenticated;
grant execute on function public.website_place_order(uuid, text) to service_role;
