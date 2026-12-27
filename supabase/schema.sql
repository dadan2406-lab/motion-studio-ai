create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.motions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  prompt text not null check (char_length(btrim(prompt)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  prompt text not null,
  storyboard jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  order_id text not null unique,
  amount integer not null check (amount > 0),
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  status text not null default 'inactive' check (status in ('active', 'inactive'))
);

create index if not exists motions_user_created_at_idx
  on public.motions (user_id, created_at desc);
create index if not exists projects_user_created_at_idx
  on public.projects (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.motions enable row level security;
alter table public.projects enable row level security;
alter table public.payment_logs enable row level security;
alter table public.subscriptions enable row level security;

grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.motions to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant insert on public.payment_logs to authenticated;
grant select on public.subscriptions to authenticated;
grant select, update on public.payment_logs to service_role;
grant select, insert, update on public.subscriptions to service_role;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can view their own motions" on public.motions;
create policy "Users can view their own motions"
  on public.motions for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own motions" on public.motions;
create policy "Users can create their own motions"
  on public.motions for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own motions" on public.motions;
create policy "Users can delete their own motions"
  on public.motions for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can view their own projects" on public.projects;
create policy "Users can view their own projects"
  on public.projects for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own projects" on public.projects;
create policy "Users can create their own projects"
  on public.projects for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own payment logs" on public.payment_logs;
create policy "Users can create their own payment logs"
  on public.payment_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can view their own subscription" on public.subscriptions;
create policy "Users can view their own subscription"
  on public.subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own projects" on public.projects;
create policy "Users can update their own projects"
  on public.projects for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own projects" on public.projects;
create policy "Users can delete their own projects"
  on public.projects for delete to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.enforce_project_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  has_active_pro boolean;
  project_count integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.user_id::text, 0)
  );

  select exists (
    select 1
    from public.subscriptions
    where user_id = new.user_id
      and plan = 'pro'
      and status = 'active'
  )
  into has_active_pro;

  if has_active_pro then
    return new;
  end if;

  select count(*)
  into project_count
  from public.projects
  where user_id = new.user_id;

  if project_count >= 3 then
    raise exception using
      errcode = 'P0001',
      message = 'FREE_PROJECT_LIMIT_REACHED';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_project_limit() from public, anon, authenticated;

drop trigger if exists enforce_project_limit_before_insert on public.projects;
create trigger enforce_project_limit_before_insert
  before insert on public.projects
  for each row execute function public.enforce_project_limit();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do update
  set email = excluded.email;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.prevent_free_visual_prompt_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  has_active_pro boolean;
  old_storyboard jsonb;
  new_storyboard jsonb;
  scene_index integer;
begin
  select exists (
    select 1
    from public.subscriptions
    where user_id = new.user_id
      and plan = 'pro'
      and status = 'active'
  )
  into has_active_pro;

  if has_active_pro then
    return new;
  end if;

  old_storyboard := case
    when pg_catalog.jsonb_typeof(old.storyboard) = 'array' then old.storyboard
    else '[]'::jsonb
  end;
  new_storyboard := case
    when pg_catalog.jsonb_typeof(new.storyboard) = 'array' then new.storyboard
    else '[]'::jsonb
  end;

  for scene_index in 0..(
    greatest(
      pg_catalog.jsonb_array_length(old_storyboard),
      pg_catalog.jsonb_array_length(new_storyboard)
    ) - 1
  ) loop
    if
      (old_storyboard -> scene_index -> 'visual_prompt')
      is distinct from
      (new_storyboard -> scene_index -> 'visual_prompt')
    then
      raise exception using
        errcode = '42501',
        message = 'PRO_FEATURE_VISUAL_PROMPT_REQUIRED';
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.prevent_free_visual_prompt_changes()
  from public, anon, authenticated;

drop trigger if exists prevent_free_visual_prompt_changes_on_projects
  on public.projects;
create trigger prevent_free_visual_prompt_changes_on_projects
  before update of storyboard on public.projects
  for each row
  execute function public.prevent_free_visual_prompt_changes();
