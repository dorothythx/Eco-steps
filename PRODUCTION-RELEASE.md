# ECO-STEPS Production Release Checklist

Prepared on `feature/email-password-auth`. Production is not live until the owner completes the external dashboard steps and explicitly approves merging.

## 1. Netlify environment variables

In Netlify → Site configuration → Environment variables, create these two variables with context-specific values:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (public anon/publishable key only; never use a service_role key)

Set the **Deploy Preview** context to the existing Staging Supabase project so previews keep using test data. Set the **Production** context to a separate Production Supabase project. Netlify resolves the correct values for each deploy context through `/.netlify/functions/app-config.js`.

If Production variables are missing, the frontend intentionally refuses to fall back to Staging. This prevents real visitors from accidentally writing into the test database.

## 2. Production Supabase project

Create/select a separate Production project in Supabase. Do not use the Staging project. Before applying SQL, verify the project name and URL in the Supabase dashboard and take a backup.

The following scripts are incremental migrations, not a complete database bootstrap:
1. Confirm the core schema, auth triggers, roles, RPCs, and `is_admin()` already exist and match the app.
2. `supabase/storage-setup.sql` — private mission evidence bucket and Storage RLS.
3. `supabase/admin-dashboard-setup.sql` — review timestamps and admin evidence-path cleanup RPCs.
4. `supabase/contact-form-setup.sql` — contact form table and RLS.

Run each script only in the verified Production project's SQL Editor. Do not run these against a project missing the core schema/functions. Create the intended admin account/role in Production using the existing secure admin setup procedure; do not copy Staging user records.

## 3. Supabase Auth URLs

In the Production project's Authentication URL Configuration:
- Site URL: `https://eco-steps-th.netlify.app`
- Add the exact production redirect URLs used by the app.

Keep Deploy Preview redirect URLs in the Staging project's allow-list.

## 4. Final smoke test

- Sign up, sign in, sign out, and password recovery/redirects.
- Submit a mission with both evidence images; confirm Storage paths, admin review, points, and signed-image display.
- Test 90-day retention/manual cleanup only on test records.
- Verify pending-only admin queue, daily/monthly/yearly totals, and admin popup.
- Load Green Knowledge RSS, submit the contact form, and confirm admins can view messages.
- Check Marketplace, profile/avatar selection, mobile layout, and Footer logos/links.
- Confirm no service-role secret is delivered to browser code.

## External actions still required

Production Supabase project creation/settings and SQL execution, Netlify environment variables, and real-device/browser smoke tests require an authorized owner in those dashboards. No changes to `main`, no merge, and no Production deploy are made by this checklist.
