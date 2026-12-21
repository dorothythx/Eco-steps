# ECO-STEPS Admin Account Bootstrap (Owner-only)

This guide is for the project owner after the admin security migration has been tested on Staging. It is not part of the app and contains no credentials.

## Important

- Do not promote an account from the browser or from a student session.
- Do not guess an email or UUID.
- First create/confirm the intended administrator through Supabase Auth using the normal signup process.
- Use the SQL Editor while connected to the correct project. Verify the project name/ref before running any UPDATE.
- Never promote an account in Production until a current backup exists and the Staging flow has passed.

## 1. Find the exact Auth account

Replace the placeholder with the exact email address of the intended administrator:

```sql
select id, email, created_at
from auth.users
where lower(email) = lower('ADMIN_EMAIL_HERE');
```

The query must return exactly one row. If it returns zero or multiple rows, stop and resolve the account identity first.

## 2. Promote only that verified account

After confirming the exact email and UUID, replace the placeholder and run:

```sql
update public.profiles as p
set role = 'admin'
from auth.users as u
where u.id = p.id
  and lower(u.email) = lower('ADMIN_EMAIL_HERE')
returning p.id, u.email, p.role;
```

Confirm the result contains exactly one row with role = 'admin'. If it does not, stop. Do not broaden the WHERE clause.

## 3. Verify the role

```sql
select p.id, u.email, p.role
from public.profiles as p
join auth.users as u on u.id = p.id
where lower(u.email) = lower('ADMIN_EMAIL_HERE');
```

Then sign in through `/admin.html` with that Auth account and verify the dashboard. A visible page alone is not proof of authorization; the admin queries and RPCs must succeed.

## 4. Do not expose or share credentials

Never paste passwords, access tokens, service_role keys, or private environment values into GitHub, chat, screenshots, or SQL files. Only the public anon/publishable key belongs in browser configuration.
