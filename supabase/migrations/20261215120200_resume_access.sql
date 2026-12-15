-- Resume access: requests, approvals, personal links and a view log.
--
-- As with contact requests, visitors never touch these tables directly.
-- Edge Functions (using the service-role key) create requests, approve or
-- deny them and send the emails, check personal links and log each view.

create table public.resume_requests (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 100),
  email       text not null check (
                char_length(email) <= 254
                and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
              ),
  company     text check (char_length(company) <= 120),
  reason      text check (char_length(reason) <= 1000),
  status      text not null default 'pending'
              check (status in ('pending', 'approved', 'denied', 'revoked')),
  decided_at  timestamptz,
  -- SHA-256 of the personal link's token. The token itself is only ever in
  -- the visitor's email, so a database leak can't be used to open the resume.
  token_hash  text unique,
  expires_at  timestamptz,
  -- An approved request must have a link and an expiry date.
  constraint approved_has_link check (
    status <> 'approved' or (token_hash is not null and expires_at is not null)
  )
);

create index resume_requests_status_created_idx
  on public.resume_requests (status, created_at desc);

-- One row each time an approved link is opened.
create table public.resume_views (
  id         bigint generated always as identity primary key,
  request_id uuid not null references public.resume_requests (id) on delete cascade,
  viewed_at  timestamptz not null default now(),
  user_agent text check (char_length(user_agent) <= 500)
);

create index resume_views_request_viewed_idx
  on public.resume_views (request_id, viewed_at desc);

alter table public.resume_requests enable row level security;
alter table public.resume_views enable row level security;

revoke all on public.resume_requests, public.resume_views from anon;

-- The admin can read requests, delete them and change their status
-- (for example to 'revoked'). Approving goes through an Edge Function,
-- because it has to create the link and send the email.
revoke insert, update on public.resume_requests from authenticated;
grant update (status) on public.resume_requests to authenticated;

create policy "Admin reads resume requests"
  on public.resume_requests for select to authenticated
  using ((select public.is_admin()));

create policy "Admin updates resume request status"
  on public.resume_requests for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Admin deletes resume requests"
  on public.resume_requests for delete to authenticated
  using ((select public.is_admin()));

-- The view log is read-only for the admin.
revoke insert, update, delete on public.resume_views from authenticated;

create policy "Admin reads resume views"
  on public.resume_views for select to authenticated
  using ((select public.is_admin()));

-- Private bucket for the resume PDF (10 MB limit, PDFs only).
-- Visitors only ever get short-lived signed URLs from an Edge Function.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resume', 'resume', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

-- Only the admin can upload, replace or delete the file from the dashboard.
create policy "Admin manages resume file"
  on storage.objects for all to authenticated
  using (bucket_id = 'resume' and (select public.is_admin()))
  with check (bucket_id = 'resume' and (select public.is_admin()));
