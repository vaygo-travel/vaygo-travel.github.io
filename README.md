# VAYGO — Your World. Your Journey.

VAYGO is an independent, company-operated travel booking-request platform focused on travel services in Laos. Customers worldwide can discover VAYGO-managed services and submit booking requests. The VAYGO team controls the catalog, prices, availability checks and booking fulfilment.

## Brand
- Deep Navy: `#101F3A`
- Travel Cyan: `#35D5CF`
- Sky Blue: `#438BFF`
- Cloud White: `#F5F8FC`

## Public website
https://vaygo-travel.github.io/

## Customer features
- Responsive mobile and desktop experience
- English, Thai, Lao and Simplified Chinese interface
- Laos destinations and service catalog
- Stays and accommodation
- Tours and activities
- Transfers and local transport
- Car rental
- Laos travel packages
- Supabase email/password sign-up and sign-in
- Booking requests and customer booking history
- Manual bank transfer payment instructions
- Upload payment proof images (PNG/JPG/WEBP, maximum 5 MB) or provide a shareable image URL
- Optional transfer reference / transaction ID

**VAYGO does not sell or book flight tickets.** VAYGO checks availability and final booking confirmation internally; catalog listings must not be represented as live inventory or instant confirmation.

## Admin features
- Manage destinations and travel products
- Configure bank accounts and QR payment images
- Review customer payment submissions and proof images; approved/rejected decisions are locked to prevent accidental reversal
- Update booking and payment statuses after manual verification
- View booking, payment and operational reports
- Review booking status history and estimated product margin

## Backend setup
The frontend uses the Supabase project configured in `supabase-config.js`. Only the public publishable/anon key may be placed in browser code. Never commit a service-role key, database password, SMTP password or other secret.

Database setup scripts:
- `supabase/schema.sql` — initial schema, roles and row-level security policies
- `supabase/booking_rpc.sql` — secure pending booking-request RPC
- `supabase/operations_upgrade.sql` — operational cost snapshots and booking audit history
- `supabase/manual_bank_payments.sql` — bank accounts, manual payment submissions, QR storage and private payment-proof storage policies
- `supabase/ceo_staff_cms.sql` — CEO and staff access, team management and website content management
- `supabase/production_hardening.sql` — production access hardening

Partner-management SQL and tables are retained for possible future development but are not part of the current VAYGO website or company workflows.

Run the SQL scripts in Supabase SQL Editor in the order required by the project setup and apply the latest versions when they are updated. The first administrator must be promoted deliberately using their own verified Supabase Auth user UUID. Do not guess or reuse another person's UUID.

## Payment and booking operations
- A booking request is pending until the VAYGO team reviews it and confirms arrangements with the local provider.
- Bank transfers are reviewed manually. An admin must verify the actual bank deposit before marking a payment as paid.
- Uploading a receipt or submitting a transaction reference does not itself verify payment.
- Payment proof images are stored in the private `payment-proofs` bucket; customers can upload under their own user folder and admins can access proofs for review.
- Bank QR images are stored in the `bank-qr` bucket.

## Production readiness
Before broad public launch, complete end-to-end testing of customer sign-up, booking requests, bank transfer submissions, proof uploads, admin review, status updates and mobile layouts. Also configure transactional email delivery and recovery-email SMTP, review RLS permissions, backups and monitoring, and confirm applicable business, tax, privacy and consumer-protection requirements for operating markets.

## Deployment
GitHub Actions deploys the static site to GitHub Pages when commits are pushed to the configured branch. The current project-site URL contains the GitHub account and repository names; a custom domain can be connected later.
