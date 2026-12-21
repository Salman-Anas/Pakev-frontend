-- ============================================================================
--  Website - change what a phone uploaded for the warehouse; main photo
--  Run this in Supabase -> SQL Editor -> New query -> paste -> Run
--  Run AFTER warehouse/db/migrations/091_product_photos_from_phone.sql
--  (numbering continues the global sequence shared by every app and the
--  website). Needs warehouse/088 and 091. Nothing here is granted to anon:
--  the website's backend (service_role) calls the phone side, the signed-in
--  warehouse app (authenticated) the desktop side.
--  Safe to run again.
--
--  ---------------------------------------------------------------------------
--  WHAT CHANGES
--
--  The phone page (/warehouse_Uploads on the website) shows what has been
--  uploaded with a code and lets the person change it while the code is
--  live:
--
--  1. Counting video (088). video_upload_lookup also returns video_path.
--     video_upload_complete now REPLACES an uploaded video instead of
--     refusing, while the warehouse dialog is still open and the order has
--     not left that department (for the warehouse: dispatched). It returns
--     replaced_path, the old file, which the backend deletes. The warehouse
--     app keeps watching the code and takes the newest video; closing its
--     dialog closes the code (new: closed_at, warehouse_video_upload_close),
--     so the phone can never swap a video the dispatch page is holding.
--
--  2. Product photos (091). A code's photos can be removed or replaced, and
--     one can be marked as the product's MAIN photo (main_path; the rest
--     become extra photos). photo_upload_lookup also returns photo_paths,
--     main_path and max_photos; warehouse_photo_upload_status also returns
--     main_path. New, service_role only:
--        photo_upload_remove(code, path)
--        photo_upload_replace(code, old_path, new_path)   same position
--        photo_upload_set_main(code, path)
--     All refuse a closed or expired code, like photo_upload_add.
-- ============================================================================


-- ============================================================================
--  1. Counting video
-- ============================================================================

alter table public.order_video_uploads
    add column if not exists closed_at timestamptz;

comment on column public.order_video_uploads.closed_at is
    'Set when the warehouse dialog closes: the phone can no longer replace the video. client/092.';

create or replace function public.warehouse_video_upload_close(p_token text)
returns void
language sql
set search_path = ''
as $$
    update public.order_video_uploads
       set closed_at = coalesce(closed_at, now())
     where token = p_token;
$$;

comment on function public.warehouse_video_upload_close(text) is
    'The dispatch page is done with a phone video code (dialog closed): the phone can no longer replace the video. client/092.';

revoke execute on function public.warehouse_video_upload_close(text) from public, anon;
grant  execute on function public.warehouse_video_upload_close(text) to authenticated;


-- Which timestamp means the order has left each department: after that the
-- department's video has been used and must not change.
create or replace function public.video_upload_department_done(p_order_id uuid, p_department text)
returns boolean
language sql
stable
set search_path = ''
as $$
    select case p_department
               when 'warehouse' then o.warehouse_dispatched_at is not null
               when 'assembly'  then o.assembly_dispatched_at  is not null
               when 'logistics' then o.delivered_at            is not null
               else true
           end
    from public.orders o
    where o.id = p_order_id;
$$;

revoke execute on function public.video_upload_department_done(uuid, text) from public, anon, authenticated;
grant  execute on function public.video_upload_department_done(uuid, text) to service_role;


create or replace function public.video_upload_lookup(p_code text)
returns jsonb
language sql
stable
set search_path = ''
as $$
    select jsonb_build_object(
        'tracking_id', o.tracking_id,
        'department',  v.department,
        'status',      case when v.expires_at < now() then 'expired'
                            when v.closed_at is not null then 'closed'
                            when public.video_upload_department_done(o.id, v.department) then 'done'
                            when v.video_path is not null then 'uploaded'
                            else 'waiting' end,
        'video_path',  v.video_path,
        'uploaded_at', v.uploaded_at,
        'expires_at',  v.expires_at,
        -- Upload into the order-proofs bucket under exactly this folder.
        'bucket',      'order-proofs',
        'folder',      'orders/' || o.id::text || '/' || v.department || '/'
    )
    from public.order_video_uploads v
    join public.orders o on o.id = v.order_id
    where v.token = nullif(regexp_replace(btrim(coalesce(p_code, '')), '^VIDEOUPLOAD:', '', 'i'), '');
$$;

comment on function public.video_upload_lookup(text) is
    'For the website backend (service_role): what a scanned video-upload code is for - the tracking id, the department, waiting / uploaded / closed / done / expired, the video uploaded so far (video_path) and the order-proofs folder to upload into. "closed" = the warehouse dialog was closed, "done" = the order has left that department; either way the video can no longer change. Null for an unknown or replaced code. warehouse/088, client/092.';

revoke execute on function public.video_upload_lookup(text) from public, anon, authenticated;
grant  execute on function public.video_upload_lookup(text) to service_role;


create or replace function public.video_upload_complete(p_code text, p_path text)
returns jsonb
language plpgsql
set search_path = ''
as $fn$
declare
    v_row    public.order_video_uploads;
    v_folder text;
    v_path   text := btrim(coalesce(p_path, ''));
    v_done   boolean;
begin
    select * into v_row
      from public.order_video_uploads
     where token = nullif(regexp_replace(btrim(coalesce(p_code, '')), '^VIDEOUPLOAD:', '', 'i'), '')
       for update;

    if not found then
        raise exception 'This upload code is not valid any more. Ask for a new QR code on the warehouse screen.';
    end if;
    if v_row.expires_at < now() then
        raise exception 'This upload code has expired. Ask for a new QR code on the warehouse screen.';
    end if;
    if v_row.closed_at is not null then
        raise exception 'The warehouse screen has closed this code, so the video can no longer be changed here.';
    end if;

    -- Lock the order too, so a dispatch and a replacement cannot cross.
    perform 1 from public.orders where id = v_row.order_id for update;
    v_done := coalesce(public.video_upload_department_done(v_row.order_id, v_row.department), true);
    if v_done then
        raise exception 'This order has already moved on from the %, so its video can no longer be changed.', v_row.department;
    end if;

    v_folder := 'orders/' || v_row.order_id::text || '/' || v_row.department || '/';
    if left(v_path, length(v_folder)) <> v_folder or v_path !~* '\.(mp4|mov|qt)$' then
        raise exception 'The video must be an .mp4 or .mov uploaded into %.', v_folder;
    end if;
    if v_path = v_row.video_path then
        return jsonb_build_object('status', 'uploaded', 'video_path', v_path, 'replaced_path', null);
    end if;

    update public.order_video_uploads
       set video_path = v_path, uploaded_at = now()
     where id = v_row.id;

    return jsonb_build_object(
        'status',        'uploaded',
        'video_path',    v_path,
        -- The earlier video this one replaces; the backend deletes it.
        'replaced_path', v_row.video_path
    );
end;
$fn$;

comment on function public.video_upload_complete(text, text) is
    'For the website backend (service_role): records the uploaded counting video for a code, replacing an earlier one (returned as replaced_path, for the backend to delete) until the warehouse dialog closes the code or the order leaves that department. Refuses an unknown, closed or expired code, and a path outside the order''s folder or not .mp4 / .mov. warehouse/088, client/092.';

revoke execute on function public.video_upload_complete(text, text) from public, anon, authenticated;
grant  execute on function public.video_upload_complete(text, text) to service_role;


-- ============================================================================
--  2. Product photos: main photo, remove, replace
-- ============================================================================
alter table public.product_photo_uploads
    add column if not exists main_path text;

comment on column public.product_photo_uploads.main_path is
    'The photo the phone marked as the product''s main photo (one of photo_paths), or null to leave the form''s order alone. client/092.';

alter table public.product_photo_uploads
    drop constraint if exists product_photo_uploads_main_chk;
alter table public.product_photo_uploads
    add constraint product_photo_uploads_main_chk
    check (main_path is null or main_path = any (photo_paths));


-- The desktop form's view, now with main_path.
create or replace function public.warehouse_photo_upload_status(p_token text)
returns jsonb
language sql
stable
set search_path = ''
as $$
    select jsonb_build_object(
        'status',      case when v.closed_at is not null then 'closed'
                            when coalesce(array_length(v.photo_paths, 1), 0) >= v.max_photos then 'full'
                            when v.expires_at < now() then 'expired'
                            else 'waiting' end,
        'photo_paths', to_jsonb(v.photo_paths),
        'main_path',   v.main_path,
        'max_photos',  v.max_photos,
        'expires_at',  v.expires_at
    )
    from public.product_photo_uploads v
    where v.token = p_token;
$$;

comment on function public.warehouse_photo_upload_status(text) is
    'For the form waiting on a phone: waiting / full / expired / closed, every photo path the code holds now, in order (a photo the phone removed is gone from the list), and main_path. warehouse/091, client/092.';

revoke execute on function public.warehouse_photo_upload_status(text) from public, anon;
grant  execute on function public.warehouse_photo_upload_status(text) to authenticated;


create or replace function public.photo_upload_lookup(p_code text)
returns jsonb
language sql
stable
set search_path = ''
as $$
    select jsonb_build_object(
        'product_name', p.name,
        'status',       case when v.closed_at is not null then 'closed'
                             when coalesce(array_length(v.photo_paths, 1), 0) >= v.max_photos then 'full'
                             when v.expires_at < now() then 'expired'
                             else 'waiting' end,
        'uploaded',     coalesce(array_length(v.photo_paths, 1), 0),
        'remaining',    greatest(v.max_photos - coalesce(array_length(v.photo_paths, 1), 0), 0),
        'max_photos',   v.max_photos,
        'photo_paths',  to_jsonb(v.photo_paths),
        'main_path',    v.main_path,
        'expires_at',   v.expires_at,
        -- Upload into the product-images bucket under this folder.
        'bucket',       'product-images',
        'folder',       'products/'
    )
    from public.product_photo_uploads v
    left join public.products p on p.id = v.product_id
    where v.token = public.photo_upload_token_of(p_code);
$$;

comment on function public.photo_upload_lookup(text) is
    'For the website backend (service_role): what a scanned product-photo code is - the product (null on a new one), waiting / full / expired / closed, the photos uploaded so far and the main one, how many more it takes, and the product-images folder to upload into. Null for an unknown code. warehouse/091, client/092.';

revoke execute on function public.photo_upload_lookup(text) from public, anon, authenticated;
grant  execute on function public.photo_upload_lookup(text) to service_role;


-- A live code, locked for a change. "Full" still allows changes: only adding
-- needs room.
create or replace function public.photo_upload_lock(p_code text)
returns public.product_photo_uploads
language plpgsql
set search_path = ''
as $fn$
declare
    v_row public.product_photo_uploads;
begin
    select * into v_row
      from public.product_photo_uploads
     where token = public.photo_upload_token_of(p_code)
       for update;

    if not found then
        raise exception 'This photo code is not valid. Ask for a new QR code on the warehouse screen.';
    end if;
    if v_row.closed_at is not null then
        raise exception 'The product form has been closed, so these photos can no longer be changed here.';
    end if;
    if v_row.expires_at < now() then
        raise exception 'This photo code has expired. Ask for a new QR code on the warehouse screen.';
    end if;
    return v_row;
end;
$fn$;

revoke execute on function public.photo_upload_lock(text) from public, anon, authenticated;
grant  execute on function public.photo_upload_lock(text) to service_role;


create or replace function public.photo_upload_remove(p_code text, p_path text)
returns jsonb
language plpgsql
set search_path = ''
as $fn$
declare
    v_row  public.product_photo_uploads := public.photo_upload_lock(p_code);
    v_path text := btrim(coalesce(p_path, ''));
    v_left text[];
begin
    if not (v_path = any (v_row.photo_paths)) then
        raise exception 'That photo is not one of this code''s photos.';
    end if;

    v_left := array_remove(v_row.photo_paths, v_path);
    update public.product_photo_uploads
       set photo_paths = v_left,
           main_path   = case when main_path = v_path then null else main_path end
     where id = v_row.id;

    return jsonb_build_object(
        'removed_path', v_path,
        'uploaded',     coalesce(array_length(v_left, 1), 0),
        'remaining',    v_row.max_photos - coalesce(array_length(v_left, 1), 0)
    );
end;
$fn$;

comment on function public.photo_upload_remove(text, text) is
    'For the website backend (service_role): takes one photo off a live code (the backend deletes the file; the form drops it). Clears main_path when it was the main photo. client/092.';

revoke execute on function public.photo_upload_remove(text, text) from public, anon, authenticated;
grant  execute on function public.photo_upload_remove(text, text) to service_role;


create or replace function public.photo_upload_replace(p_code text, p_old_path text, p_new_path text)
returns jsonb
language plpgsql
set search_path = ''
as $fn$
declare
    v_row public.product_photo_uploads := public.photo_upload_lock(p_code);
    v_old text := btrim(coalesce(p_old_path, ''));
    v_new text := btrim(coalesce(p_new_path, ''));
begin
    if not (v_old = any (v_row.photo_paths)) then
        raise exception 'That photo is not one of this code''s photos.';
    end if;
    if left(v_new, 9) <> 'products/' or v_new !~* '\.(jpe?g|png|webp)$' then
        raise exception 'A photo must be a JPEG, PNG or WebP uploaded into products/.';
    end if;
    if v_new = any (v_row.photo_paths) then
        raise exception 'That photo has already been added.';
    end if;

    update public.product_photo_uploads
       set photo_paths = array_replace(photo_paths, v_old, v_new),
           main_path   = case when main_path = v_old then v_new else main_path end
     where id = v_row.id;

    return jsonb_build_object('replaced_path', v_old, 'photo_path', v_new);
end;
$fn$;

comment on function public.photo_upload_replace(text, text, text) is
    'For the website backend (service_role): swaps one of a live code''s photos for a newly uploaded one, in the same position (and as main if the old one was). The backend deletes the old file. client/092.';

revoke execute on function public.photo_upload_replace(text, text, text) from public, anon, authenticated;
grant  execute on function public.photo_upload_replace(text, text, text) to service_role;


create or replace function public.photo_upload_set_main(p_code text, p_path text)
returns jsonb
language plpgsql
set search_path = ''
as $fn$
declare
    v_row  public.product_photo_uploads := public.photo_upload_lock(p_code);
    v_path text := btrim(coalesce(p_path, ''));
begin
    if not (v_path = any (v_row.photo_paths)) then
        raise exception 'That photo is not one of this code''s photos.';
    end if;

    update public.product_photo_uploads set main_path = v_path where id = v_row.id;
    return jsonb_build_object('main_path', v_path);
end;
$fn$;

comment on function public.photo_upload_set_main(text, text) is
    'For the website backend (service_role): marks one of a live code''s photos as the product''s main photo; the form moves it to the front. client/092.';

revoke execute on function public.photo_upload_set_main(text, text) from public, anon, authenticated;
grant  execute on function public.photo_upload_set_main(text, text) to service_role;


notify pgrst, 'reload schema';
