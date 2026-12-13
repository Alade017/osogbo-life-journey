-- The three-seater sofa's id is now 'three-seater-sofa' and 'sofa-2' is removed from the game.
-- Moves the catalogue row (and its art key), the one owned copy in player_items, and the
-- server's sofa furniture rules. House placements and shop listings had no sofa-2 rows when
-- this was written.

do $$
declare
  row_count int;
begin
  select count(*) into row_count from public.content_items where id = 'sofa-2';
  if row_count <> 1 then
    raise exception 'Expected one sofa-2 catalogue row, found %', row_count;
  end if;
end
$$;

create temp table tmp_three_seater_row on commit drop as
  select * from public.content_items where id = 'sofa-2';
update tmp_three_seater_row set id = 'three-seater-sofa', art_key = 'three-seater-sofa';
insert into public.content_items select * from tmp_three_seater_row;
update public.player_items set item_id = 'three-seater-sofa' where item_id = 'sofa-2';
delete from public.content_items where id = 'sofa-2';

do $$
declare
  def text;
  old_rule text := 'furniture:=''sofa|sofa-2'';';
  new_rule text := 'furniture:=''sofa|three-seater-sofa'';';
  found int;
begin
  select pg_get_functiondef(
    'public.personal_simulation_command(uuid, bigint, text, text, text, boolean, numeric, jsonb)'::regprocedure
  ) into def;
  found := (length(def) - length(replace(def, old_rule, ''))) / length(old_rule);
  if found <> 2 then
    raise exception 'Expected 2 sofa furniture rules in personal_simulation_command, found %', found;
  end if;
  execute replace(def, old_rule, new_rule);
end
$$;
