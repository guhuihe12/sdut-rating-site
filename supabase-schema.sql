create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default '老师',
  place text,
  tags text[] not null default '{}',
  description text,
  image_url text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.teacher_submissions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default '老师',
  place text,
  tags text[] not null default '{}',
  description text,
  image_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_by uuid references auth.users(id) on delete set null,
  reviewer_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  score int not null check (score between 1 and 5),
  content text not null,
  status text not null default 'published' check (status in ('published', 'hidden')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'user')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.teachers enable row level security;
alter table public.teacher_submissions enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "profiles_read_own" on public.profiles;
create policy "profiles_read_own"
on public.profiles
for select
using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles
for insert
with check (auth.uid() = id);

drop policy if exists "teachers_read_public" on public.teachers;
create policy "teachers_read_public"
on public.teachers
for select
using (true);

drop policy if exists "teachers_write_admin" on public.teachers;
create policy "teachers_write_admin"
on public.teachers
for insert
with check (public.is_admin());

drop policy if exists "teachers_update_admin" on public.teachers;
create policy "teachers_update_admin"
on public.teachers
for update
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "teachers_delete_admin" on public.teachers;
create policy "teachers_delete_admin"
on public.teachers
for delete
using (public.is_admin());

drop policy if exists "submissions_insert_auth" on public.teacher_submissions;
create policy "submissions_insert_public"
on public.teacher_submissions
for insert
with check (status = 'pending');

drop policy if exists "submissions_read_owner_or_admin" on public.teacher_submissions;
create policy "submissions_read_admin"
on public.teacher_submissions
for select
using (public.is_admin());

drop policy if exists "submissions_update_admin" on public.teacher_submissions;
create policy "submissions_update_admin"
on public.teacher_submissions
for update
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "reviews_read_public" on public.reviews;
create policy "reviews_read_public"
on public.reviews
for select
using (status = 'published' or public.is_admin());

drop policy if exists "reviews_insert_auth" on public.reviews;
create policy "reviews_insert_public"
on public.reviews
for insert
with check (status = 'published');

drop policy if exists "reviews_update_admin" on public.reviews;
create policy "reviews_update_admin"
on public.reviews
for update
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "reviews_delete_admin" on public.reviews;
create policy "reviews_delete_admin"
on public.reviews
for delete
using (public.is_admin());
