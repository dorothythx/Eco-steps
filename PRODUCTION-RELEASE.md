# ECO-STEPS Production Release Checklist

Prepared on `feature/email-password-auth`. Do not merge this branch or publish Production until the owner explicitly approves the final release.

## Critical configuration finding

The current frontend files (`script.js`, `green-knowledge.js`, and `admin.html`) still contain the Staging Supabase project URL and publishable key. Production must not be published until these references are changed to a dedicated Production Supabase project, or replaced with a deploy-context configuration mechanism. Do not use the Staging project for public Production data.

## Netlify

Set separate deploy-context environment variables for Deploy Previews and Production:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (publishable/anon key only)

The current frontend does not yet consume these variables automatically. A code change is required before they will take effect. Never expose a service-role key to browser code.

## Production Supabase preparation

Create/select the intended Production project and take a backup before applying schema changes. The following scripts are incremental migrations, not a complete database bootstrap:
1. Confirm the core schema, auth triggers, roles, RPCs, and `is_admin()` already exist and match the application.
2. `supabase/storage-setup.sql` — private mission evidence bucket and Storage RLS.
3. `supabase/admin-dashboard-setup.sql` — review timestamps and admin evidence-path cleanup RPCs.
4. `supabase/contact-form-setup.sql` — contact form table and RLS.

Run only after confirming the SQL Editor is connected to the Production project. Do not run these scripts against a project missing the core schema/functions.

## Supabase Auth URLs

Production Site URL should be `https://eco-steps-th.netlify.app`, with the production redirect URL(s) explicitly allow-listed. Keep Deploy Preview URLs in the Staging project's allow-list.

## Final smoke test

- Sign up, sign in, sign out, and password recovery/redirects.
- Submit a mission with both evidence images; confirm Storage paths, admin review, points, and signed-image display.
- Test 90-day retention/manual cleanup only on test records.
- Verify pending-only admin queue, daily/monthly/yearly totals, and admin popup.
- Load Green Knowledge RSS, submit the contact form, and confirm admins can view messages.
- Check Marketplace, profile/avatar selection, mobile layout, and Footer logos/links.
- Confirm no service-role secret is delivered to the browser.

## External dashboard actions still required

Production Supabase project configuration and SQL execution, Netlify environment variables, and real-device/browser smoke tests require an authorized project owner in the respective dashboards. No Production or `main` changes have been made as part of this checklist.
