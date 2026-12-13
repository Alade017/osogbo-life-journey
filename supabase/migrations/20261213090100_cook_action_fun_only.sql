-- The cook action now gives only fun. Its hunger comes from the dish eaten at the end of
-- the cook (see 20261213090000_cook_auto_eat.sql). Otherwise identical to 20261207120000.
-- Blocks electric home appliances (stove, computer, television and their variants)
-- while the player's home district is in its daily power cut.
-- Cut schedule matches src/lib/world-simulation.ts: 17:00-22:00 Lagos time, 30-minute slots,
-- slot = ((sort_order - 1) * 7 + day * 3) mod 10. Only the start of an activity is refused.

create or replace function public.personal_simulation_command(p_session uuid, p_revision bigint, p_command text, p_action text DEFAULT NULL::text, p_request text DEFAULT NULL::text, p_paused boolean DEFAULT NULL::boolean, p_speed numeric DEFAULT NULL::numeric, p_queue jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  cid uuid:=public._my_character_id(); c public.characters%rowtype;
  s public.character_simulations%rowtype; source jsonb; source_time jsonb; n jsonb; k text; server_minutes int:=0;
  elapsed numeric:=0; minutes int:=0; total int; duration int; changes jsonb:='{}'; sleep_fraction numeric:=0;
  task_seconds numeric:=0;
  furniture text; home_required boolean:=false; skill text; skill_gain int:=0;
  rates jsonb:='{"hunger":0.035,"energy":0.025,"hygiene":0.018,"bladder":0.03,"fun":0.02,"social":0.012}';
begin
  if cid is null or auth.uid() is null or p_session is null then raise exception 'Sign in and create a character first'; end if;
  if p_command is null or p_command not in ('open','tick','settings','start','complete','interrupt','queue') then raise exception 'Unknown simulation command'; end if;
  if p_speed is not null and p_speed not in (0.5,1,2) then raise exception 'Invalid simulation speed'; end if;
  -- Lock the character first, consistently with economy RPCs.
  select * into c from public.characters where id=cid and user_id=auth.uid() for update;
  source:=jsonb_build_object('energy',c.energy,'hunger',100-c.hunger,'fun',c.happiness,'social',c.social);
  source_time:=jsonb_build_object('minute',c.game_time_minute,'hour',c.game_time_hour,'day',c.game_day,'weekday',c.game_weekday);
  insert into public.character_simulations(character_id,user_id,personal_time,needs,character_snapshot,character_time)
    values(cid,auth.uid(),source_time,source||'{"hygiene":80,"bladder":72}'::jsonb,source,source_time)
    on conflict(character_id) do nothing;
  select * into s from public.character_simulations where character_id=cid for update;
  if p_command='open' then
    if s.session_id is distinct from p_session and s.heartbeat_at>now()-interval '15 seconds' and s.session_id is not null then
      raise exception 'Simulation is active on another tab or device. Close it and retry after 15 seconds.';
    end if;
    s.session_id:=p_session;
  elsif s.session_id is distinct from p_session or s.revision is distinct from p_revision then
    raise exception 'Simulation changed on another device. Reconnect before continuing.';
  end if;
  n:=s.needs;
  server_minutes:=greatest(0,c.game_day*1440+c.game_time_hour*60+c.game_time_minute-
    ((s.character_time->>'day')::int*1440+(s.character_time->>'hour')::int*60+(s.character_time->>'minute')::int));
  if c.personality='easygoing' then rates:=jsonb_set(rates,'{fun}','0.016'); end if;
  if c.personality='social' then rates:=jsonb_set(rates,'{social}','0.0108'); end if;
  if c.personality='studious' and exists(select 1 from public.locations where id=c.current_location_id and type in ('residential','home')) then rates:=jsonb_set(rates,'{hygiene}','0.0162'); end if;
  foreach k in array array['energy','hunger','fun','social'] loop
    if source->k is distinct from s.character_snapshot->k then n:=jsonb_set(n,array[k],source->k); end if;
  end loop;
  -- Never catch up after disconnect/backgrounding; client heartbeats every six seconds.
  if p_command<>'open' and not s.paused and s.active_action is null
    and now()-s.heartbeat_at<=interval '15 seconds' then
    elapsed:=greatest(0,extract(epoch from now()-s.heartbeat_at));
    s.minute_remainder:=s.minute_remainder+elapsed*s.speed/60;
    minutes:=floor(s.minute_remainder); s.minute_remainder:=s.minute_remainder-minutes;
  end if;
  -- Sleep counts only while this tab keeps a live server heartbeat.
  -- Open after backgrounding refreshes the heartbeat without adding offline time.
  if s.active_action='sleep' and p_command<>'open' and not s.paused
    and now()-s.heartbeat_at<=interval '15 seconds' then
    s.sleep_elapsed_seconds:=least(120,s.sleep_elapsed_seconds+
      greatest(0,extract(epoch from now()-s.heartbeat_at)));
  end if;
  if s.home_action_duration_seconds>0 and s.active_action is not null and p_command<>'open'
 and not s.paused and now()-s.heartbeat_at<=interval '15 seconds' then
 s.home_action_elapsed_seconds:=least(s.home_action_duration_seconds,
 s.home_action_elapsed_seconds+greatest(0,extract(epoch from now()-s.heartbeat_at)));
 end if;
  if p_command='settings' then
    s.paused:=coalesce(p_paused,s.paused); s.speed:=coalesce(p_speed,s.speed);
  elsif p_command='queue' then
    if p_queue is null or jsonb_typeof(p_queue)<>'array' then raise exception 'Invalid activity queue'; end if;
    if jsonb_array_length(s.queued_actions)+jsonb_array_length(p_queue)>20 then raise exception 'Queue is limited to 20 activities'; end if;
    if exists(select 1 from jsonb_array_elements(p_queue) a where jsonb_typeof(a)<>'string' or a#>>'{}' not in ('eat','cook','shower','toilet','sleep','watch_tv','relax_sofa','study_computer','tend_plant','study','exercise','socialize','nap','read_bed','wash_hands','clean_toilet','browse_computer','prune_plant','stretch_sofa','educational_tv')) then raise exception 'Unknown queued activity'; end if;
    s.queued_actions:=s.queued_actions||p_queue;
  elsif p_command in ('start','complete') then
    if s.paused then raise exception 'Resume your personal simulation first'; end if;
    if p_request is null or length(p_request) not between 1 and 120 then raise exception 'Invalid activity request'; end if;
    if exists(select 1 from public.simulation_action_receipts where character_id=cid and request_id=p_request) then
      if not exists(select 1 from public.simulation_action_receipts where character_id=cid and request_id=p_request and action_id=p_action) then raise exception 'Request belongs to a different activity'; end if;
      -- A retry returns the current authoritative snapshot without applying effects again.
      p_command:='tick';
    else
      case p_action
        when 'nap' then duration:=60; changes:='{"energy":20}'; furniture:='bed';
        when 'read_bed' then duration:=30; changes:='{"fun":5}'; furniture:='bed'; skill:='learning'; skill_gain:=4;
        when 'wash_hands' then duration:=3; changes:='{"hygiene":12}'; furniture:='shower';
        when 'clean_toilet' then duration:=10; changes:='{"hygiene":-3,"fun":2}'; furniture:='toilet';
        when 'browse_computer' then duration:=15; changes:='{"fun":12}'; furniture:='computer';
        when 'prune_plant' then duration:=10; changes:='{"fun":4}'; furniture:='plant';
        when 'stretch_sofa' then duration:=10; changes:='{"energy":-3,"fun":6}'; furniture:='sofa'; skill:='fitness'; skill_gain:=2;
        when 'educational_tv' then duration:=30; changes:='{"fun":10}'; furniture:='television'; skill:='learning'; skill_gain:=5;
        when 'eat' then duration:=20; changes:='{"hunger":35,"fun":3}';
        when 'cook' then duration:=35; changes:='{"fun":5}'; furniture:='stove'; skill:='cooking'; skill_gain:=8;
        when 'shower' then duration:=15; changes:='{"hygiene":45,"fun":2}'; furniture:='shower';
        when 'toilet' then duration:=5; changes:='{"bladder":65}'; furniture:='toilet';
        when 'sleep' then duration:=480; changes:='{"energy":80}'; furniture:='bed';
        when 'watch_tv' then duration:=45; changes:='{"fun":32}'; furniture:='television';
        when 'relax_sofa' then duration:=20; changes:='{"fun":5}'; furniture:='sofa';
        when 'study_computer' then duration:=30; changes:='{"energy":-4,"fun":-2}'; furniture:='computer'; skill:='learning'; skill_gain:=8;
        when 'tend_plant' then duration:=5; changes:='{"fun":2}'; furniture:='plant';
        when 'study' then duration:=60; changes:='{"energy":-8,"fun":-4}'; skill:='learning'; skill_gain:=12;
        when 'exercise' then duration:=35; changes:='{"energy":-15,"fun":6,"hygiene":-8}'; skill:='fitness'; skill_gain:=10;
        when 'socialize' then duration:=30; changes:='{"social":28,"fun":10}'; skill:='charisma'; skill_gain:=5;
        else raise exception 'Use the travel interface for travel';
      end case;
      home_required:=furniture is not null;
 task_seconds:=case when p_action='sleep' then 0 when home_required or (p_action='eat' and c.inside_home_property_id is not null) then greatest(3,least(30,ceil(duration::numeric/2))) else 0 end;
      if home_required and not exists(select 1 from public.player_properties tenancy join public.game_properties listing on listing.id=tenancy.property_id join public.player_houses room on room.player_property_id=tenancy.id where tenancy.id=c.inside_home_property_id and tenancy.character_id=cid and tenancy.user_id=auth.uid() and tenancy.is_active and tenancy.is_home and listing.house_type_id is not null and listing.location_id=c.current_location_id and room.player_id=auth.uid() and room.status in ('active','overdue')) then raise exception 'Travel home before this activity'; end if;
      if furniture is not null
        and not exists(select 1 from public.house_placements hp
          join public.player_houses room on room.id=hp.player_house_id
          join public.content_items ci on ci.id=hp.item_id
          where room.player_property_id=c.inside_home_property_id
            and room.player_id=auth.uid() and room.status in ('active','overdue')
            and ci.art_key=furniture)
        then raise exception 'Place a % in your home first',furniture; end if;
      -- District power cut: electric appliances (stove, computer, television) cannot start.
      if p_command='start' and furniture in ('stove','computer','television') then
        declare w jsonb; my_sort int; now_day int; now_min int; slot int; win_start int;
        begin
          w:=public.world_clock();
          now_day:=(w->>'day')::int;
          now_min:=(w->>'hour')::int*60+(w->>'minute')::int;
          select hd.sort_order into my_sort
            from public.character_home_districts chd
            join public.home_districts hd on hd.slug=chd.district_slug
            where chd.character_id=cid;
          if my_sort is not null then
            slot:=((((my_sort-1)*7+now_day*3)%10)+10)%10;
            win_start:=17*60+slot*30;
            if now_min>=win_start and now_min<win_start+30 then
              raise exception 'Power is out in your district right now. Electric appliances are unavailable until it returns.';
            end if;
          end if;
        end;
      end if;
      if p_command='start' and furniture is not null then
        declare cooldown_seconds int; remaining_seconds int;
        begin
          cooldown_seconds:=case p_action when 'sleep' then 30 when 'cook' then 20 when 'study_computer' then 20
            when 'shower' then 12 when 'watch_tv' then 15 when 'relax_sofa' then 10 when 'toilet' then 5
            when 'tend_plant' then 5 else 5 end;
          select ceil(cooldown_seconds-extract(epoch from now()-max(completed_at)))::int
            into remaining_seconds from public.simulation_action_receipts
            where character_id=cid and action_id=p_action;
          if coalesce(remaining_seconds,0)>0 then
            raise exception 'That home activity is cooling down; try again in % seconds',remaining_seconds;
          end if;
        end;
      end if;
      if p_command='start' then
        if s.active_request is not null and s.active_request<>p_request then raise exception 'Finish or interrupt your current activity'; end if;
        if s.active_request=p_request and s.active_action is distinct from p_action then raise exception 'Request belongs to a different activity'; end if;
        if s.active_request is null and s.queued_actions->>0=p_action then s.queued_actions:=s.queued_actions-0; end if;
        if s.active_request is null and p_action='sleep' then s.sleep_elapsed_seconds:=0; end if;
        if s.active_request is null then
 s.home_action_elapsed_seconds:=0; s.home_action_duration_seconds:=task_seconds;
 end if;
 s.active_action:=p_action; s.active_request:=p_request; s.action_location:=c.current_location_id;
      else
        if s.active_request is distinct from p_request or s.active_action is distinct from p_action then raise exception 'Activity does not match your active request'; end if;
        if s.action_location is distinct from c.current_location_id then raise exception 'Your location changed. Interrupt and restart this activity.'; end if;
        if s.home_action_elapsed_seconds<s.home_action_duration_seconds then
 raise exception 'This home task is still in progress'; end if;
 if p_action='sleep' then
          sleep_fraction:=least(1,greatest(0,s.sleep_elapsed_seconds)/120);
          duration:=floor(480*sleep_fraction)::int;
          changes:=jsonb_build_object('energy',(100-(n->>'energy')::numeric)*sleep_fraction);
        end if;
        minutes:=minutes+duration;
        if skill is not null then
          skill_gain:=skill_gain+case when c.personality in ('ambitious','studious') then 1 else 0 end;
          s.skills:=jsonb_set(s.skills,array[skill],to_jsonb(coalesce((s.skills->>skill)::int,0)+skill_gain));
        end if;
        if c.personality='social' and p_action='socialize' then changes:=jsonb_set(changes,'{social}','33'); end if;
        if c.personality='creative' and p_action in ('cook','watch_tv') then changes:=jsonb_set(changes,'{fun}',to_jsonb((changes->>'fun')::int+4)); end if;
        insert into public.simulation_action_receipts(character_id,request_id,action_id) values(cid,p_request,p_action);
        s.active_action:=null; s.active_request:=null; s.action_location:=null; s.sleep_elapsed_seconds:=0; s.home_action_elapsed_seconds:=0; s.home_action_duration_seconds:=0;
      end if;
    end if;
  elsif p_command='interrupt' then
    if p_request is not null and s.active_request is distinct from p_request then raise exception 'Activity does not match your active request'; end if;
    s.home_action_elapsed_seconds:=0; s.home_action_duration_seconds:=0;
    s.active_action:=null; s.active_request:=null; s.action_location:=null; s.sleep_elapsed_seconds:=0;
  end if;
  foreach k in array array['hunger','energy','hygiene','bladder','fun','social'] loop
    n:=jsonb_set(n,array[k],to_jsonb(greatest(0,least(100,(n->>k)::numeric-
      (case when p_command='complete' and p_action='sleep' and k='energy' then 0 else (rates->>k)::numeric end)*
      (minutes+case when k in ('hygiene','bladder') then server_minutes else 0 end)*
      (case when p_command='complete' and p_action='socialize' and k='social' then 0.35 else 1 end)
      +case when p_command='complete' then coalesce((changes->>k)::numeric,0) else 0 end))));
  end loop;
  total:=(s.personal_time->>'hour')::int*60+(s.personal_time->>'minute')::int+minutes+server_minutes;
  s.personal_time:=jsonb_build_object('minute',mod(total,60),'hour',mod(total/60,24),
    'day',(s.personal_time->>'day')::int+total/1440,'weekday',mod((s.personal_time->>'weekday')::int+total/1440,7));
  -- Publish confirmed personal needs to the existing authoritative character stats.
  update public.characters set energy=round((n->>'energy')::numeric),hunger=100-round((n->>'hunger')::numeric),
    happiness=round((n->>'fun')::numeric),social=round((n->>'social')::numeric) where id=cid;
  s.character_snapshot:=jsonb_build_object('energy',round((n->>'energy')::numeric),'hunger',round((n->>'hunger')::numeric),
    'fun',round((n->>'fun')::numeric),'social',round((n->>'social')::numeric));
  update public.character_simulations set revision=s.revision+1,session_id=s.session_id,heartbeat_at=now(),
    paused=s.paused,speed=s.speed,minute_remainder=s.minute_remainder,personal_time=s.personal_time,character_time=source_time,
    needs=n,character_snapshot=s.character_snapshot,active_action=s.active_action,active_request=s.active_request,
    home_action_elapsed_seconds=s.home_action_elapsed_seconds,home_action_duration_seconds=s.home_action_duration_seconds,
 action_location=s.action_location,sleep_elapsed_seconds=s.sleep_elapsed_seconds,skills=s.skills,queued_actions=s.queued_actions where character_id=cid;
  return jsonb_build_object('revision',s.revision+1,'needs',n,'game_time',s.personal_time,'paused',s.paused,
    'speed',s.speed,'action',s.active_action,'request_id',s.active_request,'sleep_elapsed_seconds',s.sleep_elapsed_seconds,'home_action_elapsed_seconds',s.home_action_elapsed_seconds,'home_action_duration_seconds',s.home_action_duration_seconds,'skills',s.skills,'queued_actions',s.queued_actions);
end $function$;
