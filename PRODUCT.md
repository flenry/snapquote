# Snapquote

A solo tradesperson's photo-first booking page: the customer picks a common domestic job with its typical price range, answers 1 to 3 guided photo prompts, and pays the minimum call-out fee by card at booking. The trades owner signs in at `/owner` to review each booking with its photos and mark it accepted, declined or done.

## Goals

- G1: A visitor sees common domestic jobs with their typical price range and call-out fee on the home page and starts a booking for one, on desktop or phone.
- G2: The booking page asks 1 to 3 guided photo prompts per job; required photos must be provided; JPEG, PNG or WebP up to 8 MB each (verified by magic bytes); a photo can be replaced or removed before paying; a refused photo explains why next to it.
- G3: The booking collects contact details (name, phone, email), street address, preferred days and an optional note; invalid fields show a top error summary plus a message under each field.
- G4: Call-out fee payment runs through the test payment provider; "Test mode: no money is taken." appears on every booking page; submitting one booking twice (even concurrently) creates one booking and one charge.
- G5: Confirmation lives at an unguessable private address showing the job, price range, fee paid, photos and status; the customer can cancel until the owner accepts (status becomes cancelled, noting the fee would be refunded in test mode).
- G6: The trades owner signs in at `/owner` with a password set on the server via `pnpm owner:password` (no sign-up page), sees bookings newest first with photos and contact details, and marks each accepted, declined or done; declined bookings note that the fee would be refunded. Photos are served only to the signed-in owner and to the booking's own confirmation address.
- G7: The core journey and accessibility gate pass in CI and against the live site on desktop and phone.

## Acceptance checks

- G1: `/` lists all jobs from `src/content/jobs.ts` with name, price range, call-out fee and a link to `/book?job=<id>`. At 390px wide nothing scrolls sideways.
- G2: `/book?job=<id>` displays each photo prompt with its guidance and Required/Optional badge, accepts camera/image uploads (`accept="image/*"`), rejects non-JPEG/PNG/WebP or > 8 MB files with an inline message next to the prompt, and supports replacing or removing a selected photo before paying (`tests/unit/photos.test.ts` and `tests/e2e/core-journey.spec.ts`).
- G3: Submitting invalid contact, address or card fields shows a top alert linking to each field, marks each invalid field with `aria-invalid="true"` and its message, and never echoes the card number back.
- G4: `tests/integration/bookings.test.ts` verifies concurrent submissions with the same checkout key create one booking and charge once; `TestModeBanner` renders on `/`, `/book`, `/bookings/[token]` and `/owner`.
- G5: Paying with `4242 4242 4242 4242` redirects to `/bookings/<43-char-token>` with all details and photos; clicking Cancel booking while pending sets status to `cancelled` and hides the cancel button; once accepted by the owner, cancelling is refused.
- G6: `tests/integration/owner-auth.test.ts` verifies scrypt hashing, session cookies, session invalidation on password rotation, and rate limits; `/api/photos/[id]` returns 404 without a valid booking token or owner session and `Cache-Control: private, no-store` when authorized.
- G7: `tests/e2e/core-journey.spec.ts` runs `expectAccessible` (light and dark, at rest and focused, 44px targets, 4.5:1 contrast) and `expectHouseTypeface` across every screen.

## Core journey

Home → pick a job → refused photo → valid photo upload, remove and re-upload → invalid fields → declined card → pay call-out fee → confirmation page with photos → private photo access check → idempotent double-submit → customer cancel → owner sign-in, accept, decline and mark done → phone viewport → missing routes and `/api/health`. (`tests/e2e/core-journey.spec.ts`)

## First-release scope

Included: 5 domestic trade jobs in USD, guided photo uploads stored in PostgreSQL `bytea`, test-mode call-out fee payment, private confirmation page with customer cancel-before-accept, single-owner dashboard at `/owner` with CLI password setup (`pnpm owner:password`).

Not included in first release: real card payments (Stripe or another live provider), email/SMS notifications, multiple trades owners or accounts, booking calendars, editing a booking after payment.

## Reuse decisions

- Reused the Soft theme UI kit (`src/factory/ui/`), payment provider interface and test provider (`src/lib/payments/`), test-mode banner (`src/app/test-mode.tsx`), per-visitor IP resolution (`src/lib/visitor.ts`), idempotent checkout locking pattern (`src/lib/bookings.ts`), and the hosted accessibility gate (`tests/e2e/a11y.ts`).
- Reused the scrypt password hashing, attempt-limit, and PostgreSQL session cookie architecture (`src/lib/auth/`) adapted for a single trades owner.
- New: magic-byte photo validation (`src/lib/photos.ts`), PostgreSQL `bytea` photo storage (`booking_photos`) so photos back up with the single database with no extra object storage service, authenticated photo route (`src/app/api/photos/[id]/route.ts`), and the `pnpm owner:password` stdin CLI (`scripts/owner-password.mjs`).

## Optional booking demo

The server can disable new bookings while preserving existing private confirmations and owner workflows. Each job must lead to a read-only sample and simulated confirmation with no form, upload, charge, token or database write. A stale submission must fail even with a previously successful checkout key. The demo reuses the job catalog, Soft components, test banner and seed fixtures. It shows one photo even when a normal booking requires two. See README for activation and rollback.
