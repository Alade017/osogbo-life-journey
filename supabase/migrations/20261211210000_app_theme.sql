-- Light or dark styling for venue scenes, saved on the account so it follows the player to any device.
-- 'light' is the default and matches the home screen. 'dark' is the neighbourhood dark look.
alter table public.profiles
  add column if not exists app_theme text not null default 'light'
  check (app_theme in ('light', 'dark'));

create or replace function public.set_my_app_theme(p_theme text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  result jsonb;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_theme not in ('light', 'dark') then
    raise exception 'Theme must be light or dark';
  end if;
  update public.profiles
    set app_theme = p_theme, updated_at = now()
    where id = uid
    returning jsonb_build_object('app_theme', app_theme) into result;
  if result is null then raise exception 'Profile not found'; end if;
  return result;
end;
$$;

revoke all on function public.set_my_app_theme(text) from public, anon;
grant execute on function public.set_my_app_theme(text) to authenticated;
notify pgrst, 'reload schema';
