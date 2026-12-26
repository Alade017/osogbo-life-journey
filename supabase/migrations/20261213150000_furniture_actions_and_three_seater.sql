-- Furniture actions for pieces that had none, and sofa-2 as a three-seater.
-- Patches personal_simulation_command in place. Each replacement must match exactly once
-- in the live definition, otherwise the migration stops without changing anything.
--
-- furniture may now list several art keys separated by '|'; the placed piece must match one.
--   lift_weights  : dumbbells | multi-gym-machine   (fitness, energy/fun/hygiene)
--   stretch_yoga  : yoga-mat                        (fitness)
--   rest_ottoman  : ottoman                         (fun, energy)
--   read_lamp     : lamp | light                    (learning)
-- sofa-2 now matches the sofa actions (relax_sofa, stretch_sofa) by using 'sofa|sofa-2'.

do $$
declare
  def text;
  pair record;
begin
  select pg_get_functiondef(
    'public.personal_simulation_command(uuid, bigint, text, text, text, boolean, numeric, jsonb)'::regprocedure
  ) into def;

  for pair in
    select * from (values
      (
        $old$'stretch_sofa','educational_tv')) then raise exception 'Unknown queued activity'$old$,
        $new$'stretch_sofa','educational_tv','lift_weights','stretch_yoga','rest_ottoman','read_lamp')) then raise exception 'Unknown queued activity'$new$
      ),
      (
        $old$and ci.art_key=furniture)$old$,
        $new$and ci.art_key = any(string_to_array(furniture,'|')))$new$
      ),
      (
        $old$when 'relax_sofa' then duration:=20; changes:='{"fun":5}'; furniture:='sofa';$old$,
        $new$when 'relax_sofa' then duration:=20; changes:='{"fun":5}'; furniture:='sofa|sofa-2';$new$
      ),
      (
        $old$when 'stretch_sofa' then duration:=10; changes:='{"energy":-3,"fun":6}'; furniture:='sofa';$old$,
        $new$when 'stretch_sofa' then duration:=10; changes:='{"energy":-3,"fun":6}'; furniture:='sofa|sofa-2';$new$
      ),
      (
        $old$when 'tend_plant' then duration:=5; changes:='{"fun":2}'; furniture:='plant';$old$,
        $new$when 'tend_plant' then duration:=5; changes:='{"fun":2}'; furniture:='plant';
        when 'lift_weights' then duration:=20; changes:='{"energy":-10,"fun":4,"hygiene":-6}'; furniture:='dumbbells|multi-gym-machine'; skill:='fitness'; skill_gain:=4;
        when 'stretch_yoga' then duration:=10; changes:='{"energy":4,"fun":4,"hygiene":-2}'; furniture:='yoga-mat'; skill:='fitness'; skill_gain:=2;
        when 'rest_ottoman' then duration:=10; changes:='{"energy":3,"fun":4}'; furniture:='ottoman';
        when 'read_lamp' then duration:=30; changes:='{"fun":5}'; furniture:='lamp|light'; skill:='learning'; skill_gain:=4;$new$
      )
    ) as v(old_text, new_text)
  loop
    if (length(def) - length(replace(def, pair.old_text, ''))) / length(pair.old_text) <> 1 then
      raise exception 'Live personal_simulation_command differs from the expected definition: %', left(pair.old_text, 60);
    end if;
    def := replace(def, pair.old_text, pair.new_text);
  end loop;

  execute def;
end
$$;
