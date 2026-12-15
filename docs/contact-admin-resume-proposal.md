# Proposal: contact requests, admin dashboard and resume access

Status: **decided, in progress.** This document compares the ways to build the second batch of features. The choices made are in [Decisions](#decisions) below, and the setup steps are in [`setup.md`](setup.md).

## What you asked for

1. **Contact request form:** visitors leave their name, email, phone (optional) and a message.
2. **Admin login:** a private page where only you can sign in and see every request.
3. **Resume access:**
   - A visitor clicks *Resume* and requests access.
   - You approve or deny, and the visitor is notified either way.
   - Once approved, the resume opens **inside the website**, not on Google Drive.

## Constraint that shapes everything

The portfolio is a static site (plain HTML/CSS/JS, presumably on GitHub Pages). It has no server of its own, so anything that stores data, signs you in or sends email has to run on a hosted service. The site calls that service from the browser.

---

## Part 1: contact form and admin dashboard

### Option A: Supabase (recommended)
Supabase is a free hosted Postgres database that comes with sign-in, file storage and small server functions.

- **`contact_requests` table:** holds `name`, `email`, `phone`, `message`, `created_at` and `status` (new/read/archived).
- **Row Level Security:**
  - Anyone can **insert** a request.
  - Only your signed-in admin account can **read, update or delete**.
  - The public key in the page can only submit, so other visitors can't read anything.
- **`admin.html`:**
  - Supabase Auth sign-in with email and password, or a magic link.
  - Lists requests with search, mark-as-read and archive.
  - Sign-ups are disabled, so you are the only account.
- **Spam protection:** Cloudflare Turnstile (a free, privacy-friendly CAPTCHA), a hidden honeypot field and a basic rate limit.
- **Email alert to you on each new request:** a database webhook triggers a Supabase Edge Function, which sends the email.
- **Free tier:** ample for a portfolio. **Caveat:** free projects pause after about a week without traffic. Opening the dashboard wakes them, but a paused project rejects form submissions until it's woken. A free scheduled ping can keep it awake.

### Option B: Firebase (Firestore + Auth)
Equivalent features to A, with security rules instead of Row Level Security. Free projects don't pause. Its document database is less natural for a simple table of requests, and sending email needs Cloud Functions, which require the pay-as-you-go plan (usually still $0 at this volume).

### Option C: form service only (Formspree, Web3Forms)
Fastest to set up: each message is just emailed to you. There's **no admin dashboard and no database you control**, so it doesn't meet the admin-login requirement. Listed only as a fallback.

---

## Part 2: resume access

### How Google Drive's own "Request access" works, and where it falls short
- **Request and notify:** when someone opens a restricted Drive link, Drive offers *Request access*. Drive emails you, and you approve or deny. Drive only emails the visitor when you approve; it doesn't tell them about a denial. This part covers most of what you described.
- **Signed-in Google account required:** the visitor needs one. Many recruiters open links on work accounts or not signed in at all.
- **Embedding in the website is unreliable:**
  - A restricted file shown in an embedded frame (`/preview`) only renders if the visitor is signed in to Google **in that browser** *and* the browser allows third-party cookies. Safari, Firefox and many Chrome users block them, so most visitors would see a Google sign-in box or an error instead of the resume.
  - The website can't tell whether a visitor has already been approved unless they sign in with Google. Requesting Drive permissions also needs Google's app-verification process.

### Option A: Drive-native (simplest, partial)
The *Resume* button links to the Drive file and Drive handles requests, approval and the approval email. **Not shown inside the site.** No code needed beyond a button.

### Option B: our own approval flow with in-site viewer (recommended)
1. The visitor clicks *Resume* and gives their name, email and reason. This creates a `resume_requests` row.
2. You see pending requests in the **same admin dashboard** and click **Approve** or **Deny**.
3. An Edge Function emails the visitor:
   - **Approved:** a personal link (`resume.html?token=…`) that expires after, say, 7 days.
   - **Denied:** a polite note.
4. `resume.html` checks the token with the Edge Function, gets a short-lived signed URL for the PDF and shows it **inside the website** using a PDF viewer.
5. You can revoke access any time, and every view is logged, so you can see who opened your resume and when.

Where the PDF lives:
- **Recommended:** a private Supabase Storage bucket. You replace the file from the dashboard whenever you update your resume.
- **If you want to keep Drive as the source:** the Edge Function can read the file through a Google service account the file is shared with. It works, but it's more moving parts.

### Option C: Google Sign-In plus Drive permissions check
Visitors sign in with Google, and the site checks their Drive access. It needs Google's verification for Drive scopes and still runs into the third-party-cookie problem. **Not recommended.**

---

## Recommended setup

| Piece | Choice |
|---|---|
| Database, admin login, file storage, server functions | Supabase (free) |
| Spam protection | Cloudflare Turnstile + honeypot |
| Emails | Resend (free tier) from an Edge Function |
| Pages | `contact` section/modal, `admin.html`, `resume.html` |
| Resume file | Private Supabase Storage bucket |

All of this fits on free tiers at portfolio traffic.

## Decisions

Made on 15 December 2026:

| Question | Decision |
|---|---|
| Hosting | GitHub Pages (`shreya-t004.github.io/Portfolio`) |
| Backend | Supabase (free tier) |
| Resume file | Private Supabase Storage bucket |
| Emails | No custom domain, so **Gmail with an app password**, sent from an Edge Function (in place of Resend). It's free, allows about 500 emails a day and keeps the password server-side. Switching to Resend later only means changing that one function. |
| Contact form fields | Name, email and message required. Phone, company and role optional. |

**Change from the original plan:** visitors don't write to the database directly. A `submit-request` Edge Function checks the Turnstile CAPTCHA and the honeypot first, then saves the request. If the public key could insert rows directly, a bot could skip the CAPTCHA by calling the database API. The tables and access rules are in `supabase/migrations/`.

## Questions asked
1. **Hosting:** is the site on GitHub Pages, or somewhere else (Netlify, Vercel)?
2. **Supabase:** is it fine, or do you prefer Firebase?
3. **Resume storage:** move the resume into private Supabase storage (recommended), or keep it on Google Drive?
4. **Email domain:** do you own a domain (for example `shreyatripathi.dev`)?
   - Resend can email visitors only from a verified domain. Without one, it can email only you.
   - So without a domain, approval and denial emails to visitors need another route, such as Gmail with an app password or EmailJS.
5. **Contact form fields:** is phone optional or required? Any other fields, such as company or role?

## Your one-time setup (about 15 minutes, guided)
- Create a free Supabase project and give me its project URL and public key. The public key is safe to publish because the access rules protect the data.
- Create your admin user in Supabase, then turn off public sign-ups.
- Create a Turnstile site key in Cloudflare, and a Resend API key if we use Resend.
- Secret keys go into Supabase's Edge Function secrets, never into the website code.
