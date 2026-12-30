# VAYGO backend setup

The public GitHub Pages site is a static frontend connected to Supabase Auth and PostgreSQL. This repository includes row-level security, customer booking history, a secure booking-request RPC, manual bank-transfer review and an Admin operations console.

## What is ready
- Core data model: profiles, roles, destinations, products, bookings, booking items, payment transactions and audit logs.
- Row-level security policies for public catalog reads, customer-owned bookings and staff/admin operations.
- New-user trigger that creates a customer profile and role.
- Connected Admin operations at `/admin.html` for catalog, destinations, booking statuses and customer profiles (after frontend configuration).

## Activate the database
1. Create a Supabase project at https://supabase.com/dashboard.
2. Open SQL Editor and run the full contents of `supabase/schema.sql`.
3. Register your own account through Supabase Auth.
4. In SQL Editor, find your account UUID in Authentication > Users, then run:
   `update public.user_roles set role='admin' where user_id='YOUR_AUTH_USER_UUID';`
5. Keep the Supabase service-role key private. Never add it to HTML, JavaScript, GitHub Pages, or public environment variables.

## What still requires owner setup / third parties
- Supabase project URL and anon key to be configured in a client integration.
- Email delivery provider and templates.
- Payment gateway account approved for the business's country and currency.
- Local provider agreements and operational confirmation for stays, tours, transfers, car rentals and packages. VAYGO does not sell flights.
- Legal business details, terms, privacy and cancellation policies.

VAYGO currently accepts booking requests for manual review. Local providers must confirm availability before a booking is confirmed. Manual bank transfers are reviewed by an administrator against the actual bank account; no automatic payment gateway or instant supplier inventory is connected.


## Booking request function
Run `supabase/booking_rpc.sql` once in the Supabase SQL Editor. It creates a secure database function that derives prices from published products and creates pending, unpaid booking requests. The browser cannot mark bookings paid or confirmed through this function.


## Production hardening

After applying the CEO/staff, partner-management and partner-booking-response SQL, run `supabase/production_hardening.sql` last. It is safe to re-run and keeps the live RPC definitions aligned with this repository. It fixes CEO team-list ambiguity, prevents executive/staff accounts from being assigned to partner portals, deactivates partner memberships when company roles are changed or removed, and verifies partner portal roles inside partner booking RPCs.

This hardening script has been applied to the connected VAYGO production database and its CEO team-list function has been verified.


## Additional production security hardening

After the existing production hardening script, run `supabase/security_privilege_hardening.sql` in the Supabase SQL Editor. This script pins the current role helper and auth/payment trigger functions to an empty search path, removes the obsolete direct customer booking INSERT policy (customer requests use the validated `create_booking` RPC), removes anonymous write privileges from public tables, and removes TRUNCATE/TRIGGER/REFERENCES privileges from the authenticated API role. These changes were applied to the connected production database on 2026-12-30 and verified against the effective role privileges. The script is safe to re-run.

The script also removes anonymous SELECT access to private customer, booking, payment, partner, role and audit records while retaining anonymous reads for the public catalogue, destinations, site content and public payment instructions. Effective privileges were verified against the live database on 2026-12-30. The script aligns the `vaygo-media` Storage upload/update/delete policies with `public.current_app_role()`, so the CEO role (which maps to admin for operational permissions) can upload and manage homepage images in the CEO content editor while ordinary users remain restricted to their own media.
