-- Messages sent through the contact form.
--
-- Visitors never write to this table directly. The submit-request Edge
-- Function checks the Turnstile CAPTCHA and the honeypot first, then inserts
-- with the service-role key, which bypasses row-level security. That way the
-- CAPTCHA can't be skipped by calling the database API directly.

create table public.contact_requests (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name       text not null check (char_length(name) between 1 and 100),
  email      text not null check (
               char_length(email) <= 254
               and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
             ),
  phone      text check (char_length(phone) <= 30),
  company    text check (char_length(company) <= 120),
  role       text check (char_length(role) <= 120),
  message    text not null check (char_length(message) between 1 and 5000),
  status     text not null default 'new'
             check (status in ('new', 'read', 'archived'))
);

create index contact_requests_status_created_idx
  on public.contact_requests (status, created_at desc);

alter table public.contact_requests enable row level security;

-- Visitors (anon) get no access at all.
revoke all on public.contact_requests from anon;

-- The admin can read and delete requests, and change only their status.
revoke insert, update on public.contact_requests from authenticated;
grant update (status) on public.contact_requests to authenticated;

create policy "Admin reads contact requests"
  on public.contact_requests for select to authenticated
  using ((select public.is_admin()));

create policy "Admin updates contact request status"
  on public.contact_requests for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Admin deletes contact requests"
  on public.contact_requests for delete to authenticated
  using ((select public.is_admin()));
