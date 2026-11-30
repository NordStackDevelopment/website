-- NordStack business cards (/cards): run this once in the Supabase SQL editor.

-- 1. Who may manage cards (add your team's emails below)
create table if not exists public.team_members (
  email text primary key
);
alter table public.team_members enable row level security;
-- No policies: only the security-definer function below can read this table.

create or replace function public.is_team_member()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.team_members
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
grant execute on function public.is_team_member() to authenticated;

-- 2. Cards
create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9-]{4,40}$')
    check (slug not in ('admin','api','login','logout','static','_next','favicon','robots','sitemap')),
  full_name text not null,
  job_title text,
  company text default 'NordStack',
  bio text check (char_length(bio) <= 300),
  address text,
  email text,
  work_email text,
  phone text,
  work_phone text,
  website text,
  linkedin text,
  photo_url text,
  accent text not null default '#2563eb' check (accent ~ '^#[0-9a-fA-F]{6}$'),
  banner text check (banner ~ '^#[0-9a-fA-F]{6}$'),
  banner_url text,
  links jsonb not null default '[]'::jsonb,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists cards_touch on public.cards;
create trigger cards_touch before update on public.cards
  for each row execute function public.touch_updated_at();

alter table public.cards enable row level security;

drop policy if exists "public can read published cards" on public.cards;
create policy "public can read published cards" on public.cards
  for select to anon, authenticated
  using (published = true or public.is_team_member());

drop policy if exists "team can insert cards" on public.cards;
create policy "team can insert cards" on public.cards
  for insert to authenticated with check (public.is_team_member());

drop policy if exists "team can update cards" on public.cards;
create policy "team can update cards" on public.cards
  for update to authenticated
  using (public.is_team_member()) with check (public.is_team_member());

drop policy if exists "team can delete cards" on public.cards;
create policy "team can delete cards" on public.cards
  for delete to authenticated using (public.is_team_member());

-- 3. Photo storage (public read, team write)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-photos', 'card-photos', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "team can upload photos" on storage.objects;
create policy "team can upload photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'card-photos' and public.is_team_member());

drop policy if exists "team can update photos" on storage.objects;
create policy "team can update photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'card-photos' and public.is_team_member());

drop policy if exists "team can delete photos" on storage.objects;
create policy "team can delete photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'card-photos' and public.is_team_member());

-- 4. Add your team (replace with real emails, then run)
-- insert into public.team_members (email) values
--   ('you@nordstack.ch'),
--   ('colleague@nordstack.ch')
-- on conflict do nothing;
