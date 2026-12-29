-- VAYGO production hardening (2026-12-29)
-- Run AFTER schema, CEO/staff, partner-management and partner-response SQL.
-- Safe to re-run. This file mirrors the final function definitions applied to production.

create or replace function public.ceo_list_team()
returns table(user_id uuid, email text, role text, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not exists (
    select 1 from public.user_roles as ur
    where ur.user_id = (select auth.uid()) and ur.role = 'ceo'
  ) then
    raise exception 'CEO access required';
  end if;

  return query
  select ur.user_id, au.email::text, ur.role, ur.created_at
  from public.user_roles as ur
  join auth.users as au on au.id = ur.user_id
  where ur.role in ('ceo','admin','staff')
  order by case ur.role when 'ceo' then 0 when 'admin' then 1 else 2 end, au.email;
end;
$function$;

create or replace function public.admin_assign_partner_member(p_partner_id uuid, p_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_partner_type text;
  v_role text;
  v_existing_role text;
begin
  if (select public.current_app_role()) <> 'admin' then
    raise exception 'Only VAYGO admins can assign partner accounts';
  end if;

  select pa.partner_type into v_partner_type
  from public.partner_accounts as pa
  where pa.id = p_partner_id;

  if v_partner_type is null then
    raise exception 'Partner account not found';
  end if;

  select au.id into v_user_id
  from auth.users as au
  where lower(au.email) = lower(trim(p_email))
  limit 1;

  if v_user_id is null then
    raise exception 'No registered VAYGO account found for this email';
  end if;

  v_role := case when v_partner_type = 'hotel' then 'hotel_partner' else 'service_provider' end;

  select ur.role into v_existing_role
  from public.user_roles as ur
  where ur.user_id = v_user_id;

  if v_existing_role in ('ceo','admin','staff') then
    raise exception 'CEO, admin and staff accounts cannot be converted to partner accounts';
  end if;

  if v_existing_role in ('hotel_partner','service_provider') and v_existing_role <> v_role then
    raise exception 'This account already belongs to a different partner portal type';
  end if;

  insert into public.user_roles(user_id, role)
  values (v_user_id, v_role)
  on conflict (user_id) do update set role = excluded.role;

  insert into public.partner_members(partner_id, user_id, member_role, is_active)
  values (p_partner_id, v_user_id, 'owner', true)
  on conflict (partner_id, user_id) do update set is_active = true;

  return v_user_id;
end;
$function$;

create or replace function public.ceo_set_team_role(p_email text, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid;
begin
  if not exists (
    select 1 from public.user_roles as ur
    where ur.user_id = (select auth.uid()) and ur.role = 'ceo'
  ) then
    raise exception 'CEO access required';
  end if;

  if lower(trim(p_role)) not in ('admin','staff') then
    raise exception 'Role must be admin or staff';
  end if;

  select au.id into v_user
  from auth.users as au
  where lower(au.email) = lower(trim(p_email))
  limit 1;

  if v_user is null then
    raise exception 'No registered VAYGO account found for this email. Ask them to register first.';
  end if;

  if exists (
    select 1 from public.user_roles as ur
    where ur.user_id = v_user and ur.role = 'ceo'
  ) then
    raise exception 'Cannot change CEO access';
  end if;

  insert into public.user_roles(user_id, role)
  values (v_user, lower(trim(p_role)))
  on conflict (user_id) do update set role = excluded.role;

  update public.partner_members
  set is_active = false
  where user_id = v_user and is_active = true;
end;
$function$;

create or replace function public.ceo_remove_team_role(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid;
begin
  if not exists (
    select 1 from public.user_roles as ur
    where ur.user_id = (select auth.uid()) and ur.role = 'ceo'
  ) then
    raise exception 'CEO access required';
  end if;

  select au.id into v_user
  from auth.users as au
  where lower(au.email) = lower(trim(p_email))
  limit 1;

  if v_user is null then
    raise exception 'Account not found';
  end if;

  if exists (
    select 1 from public.user_roles as ur
    where ur.user_id = v_user and ur.role = 'ceo'
  ) then
    raise exception 'CEO account cannot be removed';
  end if;

  update public.user_roles
  set role = 'customer'
  where user_id = v_user and role in ('admin','staff');

  update public.partner_members
  set is_active = false
  where user_id = v_user and is_active = true;
end;
$function$;

create or replace function public.partner_booking_requests()
returns table(
  booking_item_id uuid, booking_reference text, service_title text, service_type text,
  customer_name text, travel_start date, travel_end date, quantity integer,
  booking_status text, requested_at timestamptz, partner_response text, partner_note text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select bi.id, b.booking_reference, bi.product_title_snapshot, bi.product_type::text,
         b.customer_name, b.travel_start, b.travel_end, bi.quantity,
         b.status::text, b.created_at, r.decision, r.note
  from public.booking_items bi
  join public.bookings b on b.id = bi.booking_id
  join public.products p on p.id = bi.product_id
  join public.partner_members pm on pm.partner_id = p.partner_id
  join public.partner_accounts pa on pa.id = pm.partner_id
  left join public.partner_booking_responses r
    on r.booking_item_id = bi.id and r.partner_id = pa.id
  where pm.user_id = (select auth.uid())
    and pm.is_active = true
    and pa.status = 'active'
    and (select auth.uid()) is not null
    and exists (
      select 1 from public.user_roles ur
      where ur.user_id = (select auth.uid())
        and ur.role = case when pa.partner_type = 'hotel' then 'hotel_partner' else 'service_provider' end
    )
  order by b.created_at desc;
$function$;

create or replace function public.partner_respond_booking(
  p_booking_item_id uuid, p_decision text, p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_partner_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if p_decision not in ('accepted','declined') then
    raise exception 'Decision must be accepted or declined';
  end if;

  select p.partner_id into v_partner_id
  from public.booking_items bi
  join public.products p on p.id = bi.product_id
  join public.partner_members pm on pm.partner_id = p.partner_id
  join public.partner_accounts pa on pa.id = pm.partner_id
  join public.user_roles ur on ur.user_id = pm.user_id
  where bi.id = p_booking_item_id
    and pm.user_id = (select auth.uid())
    and pm.is_active = true
    and pa.status = 'active'
    and ur.role = case when pa.partner_type = 'hotel' then 'hotel_partner' else 'service_provider' end
  for update of bi;

  if v_partner_id is null then
    raise exception 'Booking request not found or not assigned to your active partner account';
  end if;

  if exists (
    select 1 from public.partner_booking_responses
    where booking_item_id = p_booking_item_id
  ) then
    raise exception 'This booking request has already been answered';
  end if;

  insert into public.partner_booking_responses(
    booking_item_id, partner_id, decision, note, responded_by
  )
  values (
    p_booking_item_id, v_partner_id, p_decision,
    nullif(left(trim(coalesce(p_note,'')),1000),''), (select auth.uid())
  );

  if p_decision = 'declined' then
    perform public.release_booking_item_inventory(p_booking_item_id);
  end if;
end;
$function$;

revoke all on function public.ceo_list_team() from public, anon;
grant execute on function public.ceo_list_team() to authenticated;
revoke all on function public.admin_assign_partner_member(uuid,text) from public, anon;
grant execute on function public.admin_assign_partner_member(uuid,text) to authenticated;
revoke all on function public.ceo_set_team_role(text,text) from public, anon;
grant execute on function public.ceo_set_team_role(text,text) to authenticated;
revoke all on function public.ceo_remove_team_role(text) from public, anon;
grant execute on function public.ceo_remove_team_role(text) to authenticated;
revoke all on function public.partner_booking_requests() from public, anon;
grant execute on function public.partner_booking_requests() to authenticated;
revoke all on function public.partner_respond_booking(uuid,text,text) from public, anon;
grant execute on function public.partner_respond_booking(uuid,text,text) to authenticated;
