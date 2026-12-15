-- Who counts as an admin.
--
-- Public sign-ups are turned off in the dashboard, so Shreya's account is
-- the only one. This table is a second lock: being signed in is not enough,
-- the user's id must also be listed here (added once during setup).

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- No policies: nobody can read or change this table from the browser.
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- True when the signed-in user is listed in public.admins.
-- security definer lets it read public.admins despite the lock above.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins where user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
