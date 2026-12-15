# One-time setup: contact form, admin dashboard and resume access

About 20 minutes. You'll create three free accounts' worth of settings, then send Claude **three public values** (listed at the end). Secret values go straight into Supabase and are never pasted into chat or into the site's code.

> Dashboard menu names change from time to time. If a label below doesn't match exactly, look for the closest one.

## 1. Supabase project

1. Sign up at [supabase.com](https://supabase.com) and click **New project**.
   - Free plan. Pick the region closest to you.
   - Save the database password somewhere safe (a password manager). You won't need to share it.
2. When the project is ready, open **Project Settings → API** (or **API Keys**) and note:
   - **Project URL**, such as `https://abcdxyz.supabase.co`. *Public.*
   - **Publishable key** (`sb_publishable_…`), or the legacy **anon** key. *Public*: the access rules decide what it can do.
   - Never copy the **secret** or **service_role** key anywhere. The Edge Functions get it automatically.

## 2. Create the tables and access rules

1. Open **SQL Editor → New query**.
2. Paste in each file from `supabase/migrations/`, **in this order**, and click **Run** after each one:
   1. `20261215120000_admin_role.sql`
   2. `20261215120100_contact_requests.sql`
   3. `20261215120200_resume_access.sql`
3. Check **Table Editor**: it should show `admins`, `contact_requests`, `resume_requests` and `resume_views`.
4. Check **Storage**: it should show a private bucket called `resume`.

## 3. Your admin account

1. **Authentication → Users → Add user → Create new user.** Enter your email and a strong password, and tick **Auto Confirm User**.
2. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up". After this, nobody else can create an account.
3. **Authentication → URL Configuration**:
   - Site URL: `https://shreya-t004.github.io/Portfolio/`
   - Redirect URLs: add the same address.
4. Mark yourself as the admin. In **SQL Editor**, run the following with your login email in place of the placeholder:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'YOUR_LOGIN_EMAIL';
   ```

   It should report `1 row` inserted.

## 4. Upload your resume

In **Storage → resume**, upload your resume as a PDF (10 MB at most). Name it `resume.pdf`. To update it later, upload a new file with the same name, or use the admin dashboard once it's built.

## 5. Cloudflare Turnstile (spam protection)

1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com). The free plan is enough, and you don't need a domain.
2. Open **Turnstile → Add widget**:
   - Hostnames: `shreya-t004.github.io` and `localhost` (for testing).
   - Widget mode: **Managed**.
3. Note the two keys it gives you:
   - **Site key**: *public*, goes into the site.
   - **Secret key**: *secret*, goes into Supabase in step 7.

## 6. Gmail app password (for sending emails)

1. Turn on **2-Step Verification** in your Google account if it isn't on yet: [myaccount.google.com/security](https://myaccount.google.com/security).
2. Open [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) and create an app password named `Portfolio`.
3. Copy the 16-character password. It's shown only once, and it's a *secret*.

Emails are sent from this Gmail address over port 465, because Supabase blocks the usual mail ports. Gmail allows roughly 500 emails a day, far more than a portfolio needs.

## 7. Edge Function secrets

In Supabase, open **Edge Functions → Secrets** (or **Project Settings → Edge Functions**) and add:

| Name | Value |
|---|---|
| `TURNSTILE_SECRET_KEY` | Turnstile secret key from step 5 |
| `GMAIL_USER` | the Gmail address that sends the emails |
| `GMAIL_APP_PASSWORD` | the 16-character app password from step 6 |
| `ADMIN_EMAIL` | where new-request alerts should go (usually the same Gmail address) |
| `SITE_URL` | `https://shreya-t004.github.io/Portfolio` |

## 8. Send Claude these three public values

1. Supabase **Project URL**
2. Supabase **publishable key** (or legacy anon key)
3. Turnstile **site key**

**Never send** the database password, the Supabase secret or service_role key, the Turnstile secret key or the Gmail app password. If one of them is ever exposed, rotate it in its dashboard.

## Good to know

- **Free-tier pause:** a Supabase free project pauses after about a week with no activity. While it's paused, the contact form can't save messages. Opening the dashboard wakes it. A small scheduled ping (for example a GitHub Action) can keep it awake; we can add one later.
