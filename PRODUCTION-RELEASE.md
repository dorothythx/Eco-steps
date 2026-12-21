# ECO-STEPS Production Release Checklist

Prepared on `feature/email-password-auth`. Production is not live until the owner completes the external dashboard steps and explicitly approves merging.

## 1. Netlify environment variables

In Netlify → Site configuration → Environment variables, create these two variables with context-specific values:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (public anon/publishable key only; never use a service_role key)

Set the **Deploy Preview** context to the existing Staging Supabase project so previews keep using test data. Set the **Production** context to the existing Production Supabase project named `eco-steps`. Netlify resolves the correct values for each deploy context through `/.netlify/functions/app-config` (no `.js` suffix). Verify the settings on the `eco-steps-th` Netlify site that serves the production domain.

If the Netlify config function fails or reports `configured: false`, all Supabase clients now stop instead of falling back to Staging. This fail-closed behavior prevents a Production outage or missing setting from silently routing visitors to the test database. Deploy Previews must receive their Staging values from their own Netlify context.

## 2. Production Supabase project

Use the existing separate Production Supabase project named `eco-steps`; do not create a replacement project and do not use Staging. Before applying SQL, verify the project URL/ref in the Supabase dashboard and take a backup. This Production project already contains test profile, mission, and submission records created by the project owner. Preserve those records; do not reset the project, truncate tables, or copy Staging user records into it.

These scripts are incremental migrations, not a complete database bootstrap. First confirm the core schema, auth triggers, and existing review RPCs. The first migration in this sequence creates `public.is_admin()`. Apply migrations in this order, only after the same sequence has been tested successfully on Staging:

1. `supabase/admin-security-hardening-setup.sql` — defines `public.is_admin()`, adds Admin read policies, and restricts direct table/column privileges. Requires the existing core `profiles`, `submissions`, and `eco_missions` tables/columns listed in the SQL file.
2. `supabase/storage-setup.sql` — private mission evidence bucket and Storage RLS; depends on `public.is_admin()`.
3. `supabase/admin-dashboard-setup.sql` — review timestamps and admin evidence-path cleanup RPCs.
4. `supabase/contact-form-setup.sql` — contact form table and RLS.
5. `supabase/team-missions-setup.sql` — teams, activities, submissions, participant decisions, and team RPCs.
6. `supabase/team-account-rules-setup.sql` — one active leader-created team per account, repeat-join protection, and safe team deletion.
7. `supabase/team-directory-visibility-setup.sql` — lets signed-in students view active members of any active team; pending join requests are visible only to that team's active leader, and rejected requests remain private.
8. `supabase/team-table-privilege-hardening.sql` — removes unnecessary `anon` table privileges and authenticated `REFERENCES`, `TRIGGER`, and `TRUNCATE` privileges from the three team tables; preserves existing CRUD grants so RLS continues to govern application operations.
9. `supabase/admin-assisted-submissions-setup.sql` — admin-assisted individual submissions and prevention of self-approval.

After the migrations are tested on Staging, follow `supabase/ADMIN-BOOTSTRAP-GUIDE.md` to promote the exact intended Auth account to Admin using the SQL Editor. The security migration does not automatically promote anyone.

Preflight requirements before any Production migration: verify `profiles.id` is UUID and has `points`, `role`, `full_name`, `class_name`, and `avatar`; verify `missions.id` is BIGINT (the admin-assisted RPC signature uses `bigint`); verify `submissions.id` is UUID and includes `user_id`, `mission_id`, `before_image`, `after_image`, `description`, `status`, and `created_at`; verify `eco_missions` exists before running the hardening migration; verify the existing Auth/profile trigger; and run the read-only `supabase/admin-rpc-preflight.sql` query to inspect the definitions and execute grants of `approve_submission` and `reject_submission` before relying on them. Both must exist, be SECURITY DEFINER, and explicitly enforce `public.is_admin()` before changing status or points; if either is missing or fails these checks, stop and fix it on Staging first. The first migration creates `public.is_admin()`; do not assume it exists before that migration. The owner-only admin promotion procedure is documented separately in `supabase/ADMIN-BOOTSTRAP-GUIDE.md`. Confirm the current definitions of any existing team tables/functions before applying the team foundation migration. For Storage, inspect the existing `mission-evidence` bucket privacy, object count, MIME types, and existing `submissions.before_image`/`after_image` values. The migration forces the bucket to private and permits only WebP files up to 1 MB; any previously stored public URLs or non-WebP objects must be assessed before changing the bucket, because existing public links may stop working. The Storage migration depends on `public.is_admin()` and must run before team/admin-assisted workflows because they reuse the private `mission-evidence` bucket.

Migration execution protocol: take a Supabase backup first; run one file at a time in the listed order; save the SQL Editor success/error result; inspect the affected schema/policies after each file; stop immediately on any unexpected result and do not continue to later files. Do not run these against a project missing the core schema/functions. The `admin-dashboard-setup.sql` migration backfills `reviewed_at` for existing approved/rejected submissions using `created_at`; this changes metadata on existing test records but does not delete the records or alter their points. The team migration creates new team tables and does not modify individual mission/submission rows, but it adds policies/functions and grants for authenticated users. The admin-assisted migration adds two columns and a check constraint to `submissions`, and adds a trigger; it does not delete existing submissions or change points. Create/verify the intended admin account/role in Production using the existing secure admin setup procedure; do not copy Staging user records.

## 3. Supabase Auth URLs

In the Production project's Authentication URL Configuration:
- Site URL: `https://eco-steps-th.netlify.app`
- Add the exact production redirect URLs used by the app.

Keep Deploy Preview redirect URLs in the Staging project's allow-list.

## 4. Final smoke test

- Sign up, sign in, sign out, and password recovery/redirects.
- Submit an individual mission with both evidence images; confirm Storage paths, admin review, points, and signed-image display.
- Test admin-assisted submission: verify the selected student's existing mission points are awarded only after a different admin approves. The database trigger must block the submitting admin from approving that submission even if its status was changed to rejected first.
- Test team creation, one-leader-team restriction, join requests, cross-team active-member directory, evidence previews, and account switching.
- Test team submission participant snapshots and per-participant approval/rejection; verify points are awarded once to approved participants only.
- Close a team activity and verify new submissions are rejected by the database while existing submission history and awarded points remain unchanged.
- Test safe team/activity deletion only for records with no submission history.
- Test 90-day retention/manual cleanup only on test records.
- Verify pending-only admin queue, daily/monthly/yearly totals, and admin popup.
- Load Green Knowledge RSS, submit the contact form, and confirm admins can view messages.
- Check Marketplace, profile/avatar selection, mobile layout, and Footer logos/links.
- Confirm no service-role secret is delivered to browser code.

## External actions still required

Production Supabase settings and SQL migration execution, Netlify environment variables, Auth URL configuration, admin-role verification, and real-device/browser smoke tests require an authorized owner in those dashboards. No changes to `main`, no merge, and no Production deploy are made by this checklist.
