-- VAYGO production security hardening applied on 2026-12-30.
-- Safe to re-run. Keep this file aligned with the live Supabase project.

begin;

-- Pin SECURITY DEFINER helpers and trigger functions to an empty search_path.
-- Their definitions use schema-qualified object names.
alter function public.current_app_role() set search_path = '';
alter function public.handle_new_user() set search_path = '';
alter function public.log_booking_status_change() set search_path = '';
alter function public.mark_manual_payment_pending() set search_path = '';
alter function public.sync_manual_payment_status() set search_path = '';
alter function public.validate_manual_payment_submission() set search_path = '';

-- Customers create booking requests only through the validated create_booking RPC.
-- Staff/admin continue to manage booking rows through their existing RLS policy.
drop policy if exists "Customers create own bookings" on public.bookings;

-- Anonymous visitors need public catalogue/site reads, not write access to the
-- exposed public schema. Signed-in application workflows retain their RLS-guarded
-- DML privileges. Remove non-application privileges from both API roles.
revoke insert, update, delete, truncate, trigger, references
on all tables in schema public from anon;

revoke truncate, trigger, references
on all tables in schema public from authenticated;


-- Private operational/customer records are not part of the anonymous catalogue.
-- Remove even SELECT privilege; RLS remains an additional layer for signed-in users.
revoke select on table
  public.audit_logs,
  public.booking_items,
  public.bookings,
  public.partner_accounts,
  public.partner_members,
  public.payment_submissions,
  public.payment_transactions,
  public.profiles,
  public.user_roles
from anon;



-- CEO uses the same executive admin capability for VAYGO media uploads.
-- Use the role helper so the CEO role (mapped to admin) is authorized too.
drop policy if exists "VAYGO media authenticated upload" on storage.objects;
create policy "VAYGO media authenticated upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'vaygo-media'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.current_app_role()) = 'admin'
  )
);

drop policy if exists "VAYGO media owner or admin delete" on storage.objects;
create policy "VAYGO media owner or admin delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'vaygo-media'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.current_app_role()) = 'admin'
  )
);

drop policy if exists "VAYGO media owner or admin update" on storage.objects;
create policy "VAYGO media owner or admin update"
on storage.objects for update to authenticated
using (
  bucket_id = 'vaygo-media'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.current_app_role()) = 'admin'
  )
)
with check (
  bucket_id = 'vaygo-media'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.current_app_role()) = 'admin'
  )
);

commit;
