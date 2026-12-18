-- ============================================================================
--  Website - product reviews from customers who received the product
--  Run this in Supabase -> SQL Editor -> New query -> paste -> Run
--  Run AFTER 070_website_orders.sql
--  (numbering continues the global sequence shared by every app).
--  Safe to run again.
--
--  WHAT CHANGES
--  website_product_reviews: one review per customer per product (they can
--  edit it), 1-5 stars and an optional comment, shown under the product on
--  the PAK EV website.
--
--  A customer may review a product only once they have RECEIVED it on one of
--  their website (WO-) orders: logistics confirmed it arrived
--  (delivery_confirmed_at) or customer care closed the order (closed_at),
--  and the order was not cancelled or refunded. delivered_at alone is not
--  enough - it only means the parcel was sent out.
--
--  is_hidden lets head office take a review down; nothing sets it yet (the
--  admin app's to add).
--
--  ACCESS
--  Backend only (service role), like website_customers: the website reads
--  reviews through the backend, which shows the reviewer's first name only.
-- ============================================================================

create table if not exists public.website_product_reviews (
    id           uuid primary key default gen_random_uuid(),
    product_id   uuid not null references public.products(id) on delete cascade,
    customer_id  uuid not null references public.website_customers(id) on delete cascade,
    order_id     uuid references public.orders(id) on delete set null,  -- the order it was received on
    rating       smallint not null check (rating between 1 and 5),
    comment      text not null default '' check (char_length(comment) <= 1000),
    is_hidden    boolean not null default false,
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now(),
    unique (customer_id, product_id)
);

create index if not exists website_product_reviews_product_idx
    on public.website_product_reviews (product_id, created_at desc)
    where not is_hidden;

comment on table public.website_product_reviews is
    'Reviews on the PAK EV website, one per customer per product, only after the customer received it on a WO- order. Backend only. client/071.';

-- website_set_updated_at() comes from 065.
drop trigger if exists trg_website_product_reviews_updated_at on public.website_product_reviews;
create trigger trg_website_product_reviews_updated_at before update on public.website_product_reviews
    for each row execute function public.website_set_updated_at();

alter table public.website_product_reviews enable row level security;
revoke all on public.website_product_reviews from anon, authenticated;


-- The most recent received website order of this customer that has the product,
-- or NULL when they have not received it (yet).
create or replace function public.website_reviewable_order(p_customer_id uuid, p_product_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $fn$
    select o.id
      from public.orders o
      join public.order_items i on i.order_id = o.id
     where o.order_type = 'website'
       and o.website_customer_id = p_customer_id
       and i.product_id = p_product_id
       and (o.delivery_confirmed_at is not null or o.closed_at is not null)
       and o.cancelled_at is null
       and coalesce(o.delivery_status, '') <> 'cancelled'
       and not coalesce(o.is_refunded, false)
     order by coalesce(o.delivery_confirmed_at, o.closed_at) desc
     limit 1;
$fn$;

-- Creates or updates the customer's review. Raises (SQLSTATE P0001) with a
-- message for the customer when they have not received the product.
create or replace function public.website_save_review(
    p_customer_id uuid,
    p_product_id  uuid,
    p_rating      integer,
    p_comment     text
)
returns public.website_product_reviews
language plpgsql
security definer
set search_path = public
as $fn$
declare
    v_order  uuid := public.website_reviewable_order(p_customer_id, p_product_id);
    v_review public.website_product_reviews;
begin
    if v_order is null then
        raise exception 'You can review this product once you have received it.';
    end if;
    if p_rating is null or p_rating not between 1 and 5 then
        raise exception 'Choose a rating from 1 to 5 stars.';
    end if;

    insert into public.website_product_reviews (product_id, customer_id, order_id, rating, comment)
    values (p_product_id, p_customer_id, v_order, p_rating, left(btrim(coalesce(p_comment, '')), 1000))
    on conflict (customer_id, product_id) do update
        set rating   = excluded.rating,
            comment  = excluded.comment,
            order_id = excluded.order_id
    returning * into v_review;

    return v_review;
end;
$fn$;

revoke execute on function public.website_reviewable_order(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.website_save_review(uuid, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.website_reviewable_order(uuid, uuid) to service_role;
grant execute on function public.website_save_review(uuid, uuid, integer, text) to service_role;
