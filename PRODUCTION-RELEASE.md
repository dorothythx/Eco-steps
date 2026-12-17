# ECO-STEPS Production Release Checklist

Prepared on `feature/email-password-auth`. Production is not live until the owner completes the external dashboard steps and explicitly approves merging.

## 1. Netlify environment variables

In Netlify → Site configuration → Environment variables, create these two variables with context-specific values:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (public anon/publishable key only; never use a service_role key)

Set the **Deploy Preview** context to the existing Staging Supabase project so previews keep using test data. Set the **Production** context to the existing Production Supabase project named `eco-steps`. Netlify resolves the correct values for each deploy context through `/.netlify/functions/app-config` (no `.js` suffix). Verify the settings on the `eco-steps-th` Netlify site that serves the production domain.

If Production variables are missing, the frontend intentionally refuses to fall back to Staging. This prevents real visitors from accidentally writing into the test database.

## 2. Production Supabase project

Use the existing separate Production Supabase project named `eco-steps`; do not create a replacement project and do not use Staging. Before applying SQL, verify the project URL/ref in the Supabase dashboard and take a backup. This Production project already contains test profile, mission, and submission records created by the project owner. Preserve those records; do not reset the project, truncate tables, or copy Staging user records into it.

These scripts are incremental migrations, not a complete database bootstrap. First confirm the core schema, auth triggers, roles, RPCs, and `public.is_admin()` already exist and match the app. Apply migrations in this order, only after the same sequence has been tested successfully on Staging:

1. `supabase/storage-setup.sql` — private mission evidence bucket and Storage RLS.
2. `supabase/admin-dashboard-setup.sql` — review timestamps and admin evidence-path cleanup RPCs.
3. `supabase/contact-form-setup.sql` — contact form table and RLS.
4. `supabase/team-missions-setup.sql` — teams, activities, submissions, participant decisions, and team RPCs.
5. `supabase/team-account-rules-setup.sql` — one active leader-created team per account, repeat-join protection, and safe team deletion.
6. `supabase/team-directory-visibility-setup.sql` — lets signed-in students view active members of any active team; returns only directory fields and excludes pending/rejected requests.
7. `supabase/admin-assisted-submissions-setup.sql` — admin-assisted individual submissions and prevention of self-approval.

The team migrations expect the existing `profiles` table and `public.is_admin()`. The admin-assisted migration expects the existing `missions` and `submissions` tables. The Storage migration must run before team/admin-assisted workflows because they reuse the private `mission-evidence` bucket.

Run each script only in the verified `eco-steps` Production project's SQL Editor, after the exact sequence has passed on Staging. Do not run these against a project missing the core schema/functions. The `admin-dashboard-setup.sql` migration backfills `reviewed_at` for existing approved/rejected submissions using `created_at`; this changes metadata on existing test records but does not delete the records or alter their points. Create/verify the intended admin account/role in Production using the existing secure admin setup procedure; do not copy Staging user records.

## 3. Supabase Auth URLs

In the Production project's Authentication URL Configuration:
- Site URL: `https://eco-steps-th.netlify.app`
- Add the exact production redirect URLs used by the app.

Keep Deploy Preview redirect URLs in the Staging project's allow-list.

## 4. Final smoke test

- Sign up, sign in, sign out, and password recovery/redirects.
- Submit an individual mission with both evidence images; confirm Storage paths, admin review, points, and signed-image display.
- Test admin-assisted submission: verify the selected student's existing mission points are awarded only after a different admin approves.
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

Production Supabase project creation/settings and SQL execution, Netlify environment variables, Auth URL configuration, admin-role setup, and real-device/browser smoke tests require an authorized owner in those dashboards. No changes to `main`, no merge, and no Production deploy are made by this checklist.
