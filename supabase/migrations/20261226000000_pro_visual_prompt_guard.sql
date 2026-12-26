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
