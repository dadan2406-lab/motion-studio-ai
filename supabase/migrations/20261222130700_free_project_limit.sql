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
