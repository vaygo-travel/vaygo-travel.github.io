-- VAYGO partner accounts and isolated hotel/service-provider access.
-- Safe to re-run. Apply in Supabase SQL Editor as a database owner.

begin;

alter table public.user_roles drop constraint if exists user_roles_role_check;
alter table public.user_roles add constraint user_roles_role_check
  check (role = any (array['customer','ceo','staff','admin','hotel_partner','service_provider']));

create table if not exists public.partner_accounts (
  id uuid primary key default gen_random_uuid(),
  partner_type text not null check (partner_type in ('hotel','service_provider')),
  business_name text not null,
  legal_name text,
  email text,
  phone text,
  country text not null default 'Laos',
  address text,
  description text,
  logo_url text,
  status text not null default 'pending' check (status in ('pending','active','suspended','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.partner_members (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partner_accounts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'owner' check (member_role in ('owner','manager','staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(partner_id,user_id)
);

alter table public.products add column if not exists partner_id uuid references public.partner_accounts(id) on delete set null;
create index if not exists products_partner_id_idx on public.products(partner_id);
create index if not exists partner_members_user_id_idx on public.partner_members(user_id);
create index if not exists partner_members_partner_id_idx on public.partner_members(partner_id);

alter table public.partner_accounts enable row level security;
alter table public.partner_members enable row level security;

drop policy if exists "Partner members read own partner" on public.partner_accounts;
create policy "Partner members read own partner" on public.partner_accounts
for select to authenticated using (
  exists (select 1 from public.partner_members pm
          where pm.partner_id=partner_accounts.id and pm.user_id=(select auth.uid()) and pm.is_active)
  or (select public.current_app_role()) in ('staff','admin')
);

drop policy if exists "Admins and staff manage partner accounts" on public.partner_accounts;
create policy "Admins and staff manage partner accounts" on public.partner_accounts
for all to authenticated
using ((select public.current_app_role()) in ('staff','admin'))
with check ((select public.current_app_role()) in ('staff','admin'));

drop policy if exists "Partner members read own membership" on public.partner_members;
create policy "Partner members read own membership" on public.partner_members
for select to authenticated
using (user_id=(select auth.uid()) or (select public.current_app_role()) in ('staff','admin'));

drop policy if exists "Admins and staff manage partner memberships" on public.partner_members;
create policy "Admins and staff manage partner memberships" on public.partner_members
for all to authenticated
using ((select public.current_app_role()) in ('staff','admin'))
with check ((select public.current_app_role()) in ('staff','admin'));

drop policy if exists "Partner members read own products" on public.products;
create policy "Partner members read own products" on public.products
for select to authenticated using (
  partner_id is not null and exists (
    select 1 from public.partner_members pm
    join public.partner_accounts pa on pa.id=pm.partner_id
    where pm.partner_id=products.partner_id and pm.user_id=(select auth.uid())
      and pm.is_active and pa.status='active'
  )
);

drop policy if exists "Partner members create own products" on public.products;
create policy "Partner members create own products" on public.products
for insert to authenticated with check (
  partner_id is not null and is_published=false and exists (
    select 1 from public.partner_members pm
    join public.partner_accounts pa on pa.id=pm.partner_id
    where pm.partner_id=products.partner_id and pm.user_id=(select auth.uid())
      and pm.is_active and pa.status='active'
      and ((pa.partner_type='hotel' and products.type='stay')
        or (pa.partner_type='service_provider' and products.type in ('tour','transfer','car_rental')))
  )
);

drop policy if exists "Partner members update own products" on public.products;
create policy "Partner members update own products" on public.products
for update to authenticated using (
  partner_id is not null and exists (
    select 1 from public.partner_members pm
    join public.partner_accounts pa on pa.id=pm.partner_id
    where pm.partner_id=products.partner_id and pm.user_id=(select auth.uid())
      and pm.is_active and pa.status='active'
      and ((pa.partner_type='hotel' and products.type='stay')
        or (pa.partner_type='service_provider' and products.type in ('tour','transfer','car_rental')))
  )
) with check (
  partner_id is not null and is_published=false and exists (
    select 1 from public.partner_members pm
    join public.partner_accounts pa on pa.id=pm.partner_id
    where pm.partner_id=products.partner_id and pm.user_id=(select auth.uid())
      and pm.is_active and pa.status='active'
      and ((pa.partner_type='hotel' and products.type='stay')
        or (pa.partner_type='service_provider' and products.type in ('tour','transfer','car_rental')))
  )
);

create or replace function public.partner_booking_requests()
returns table (
  booking_reference text, service_title text, service_type text, customer_name text,
  travel_start date, travel_end date, quantity integer, booking_status text, requested_at timestamptz
)
language sql stable security definer set search_path=''
as $$
  select b.booking_reference,bi.product_title_snapshot,bi.product_type::text,
         b.customer_name,b.travel_start,b.travel_end,bi.quantity,b.status::text,b.created_at
  from public.booking_items bi
  join public.bookings b on b.id=bi.booking_id
  join public.products p on p.id=bi.product_id
  join public.partner_members pm on pm.partner_id=p.partner_id
  join public.partner_accounts pa on pa.id=pm.partner_id
  where pm.user_id=(select auth.uid()) and pm.is_active=true
    and pa.status='active' and (select auth.uid()) is not null
  order by b.created_at desc;
$$;
revoke all on function public.partner_booking_requests() from public,anon;
grant execute on function public.partner_booking_requests() to authenticated;

create or replace function public.admin_assign_partner_member(p_partner_id uuid,p_email text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_user_id uuid; v_partner_type text; v_role text; v_existing_role text;
begin
  if (select public.current_app_role()) <> 'admin' then
    raise exception 'Only VAYGO admins can assign partner accounts';
  end if;
  select partner_type into v_partner_type from public.partner_accounts where id=p_partner_id;
  if v_partner_type is null then raise exception 'Partner account not found'; end if;
  select id into v_user_id from auth.users where lower(email)=lower(trim(p_email)) limit 1;
  if v_user_id is null then raise exception 'No registered VAYGO account found for this email'; end if;
  v_role:=case when v_partner_type='hotel' then 'hotel_partner' else 'service_provider' end;
  select ur.role into v_existing_role from public.user_roles as ur where ur.user_id=v_user_id;
  if v_existing_role in ('ceo','admin','staff') then
    raise exception 'CEO, admin and staff accounts cannot be converted to partner accounts';
  end if;
  if v_existing_role in ('hotel_partner','service_provider') and v_existing_role <> v_role then
    raise exception 'This account already belongs to a different partner portal type';
  end if;
  insert into public.user_roles(user_id,role) values(v_user_id,v_role)
  on conflict(user_id) do update set role=excluded.role;
  insert into public.partner_members(partner_id,user_id,member_role,is_active)
  values(p_partner_id,v_user_id,'owner',true)
  on conflict(partner_id,user_id) do update set is_active=true;
  return v_user_id;
end;
$$;
revoke all on function public.admin_assign_partner_member(uuid,text) from public,anon,authenticated;
grant execute on function public.admin_assign_partner_member(uuid,text) to authenticated;

grant select on public.partner_accounts,public.partner_members to authenticated;
grant select,insert,update on public.products to authenticated;

commit;
