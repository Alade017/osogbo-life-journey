-- Six short stall categories. Retire crafts (no stalls or suppliers use it) and add fish and household.
delete from public.stall_categories where id = 'crafts';

alter table public.stall_categories drop constraint stall_categories_id_check;
alter table public.stall_categories add constraint stall_categories_id_check
  check (id = any (array['fabrics','groceries','phones','hospitality','fish','household','general']::text[]));

-- Park existing sort orders on negative values so the unique sort_order can be reassigned safely.
update public.stall_categories set sort_order = -sort_order;

insert into public.stall_categories (id, label, is_public_filter, sort_order) values
  ('fish',      'Fresh Fish, Meat & Protein',           true, 2),
  ('household', 'Household Goods, Plastics & Hardware', true, 6);

update public.stall_categories as sc
set label = v.label, sort_order = v.sort_order
from (values
  ('groceries',   'Foodstuff & Agricultural Produce',         1::smallint),
  ('hospitality', 'Street Food & Quick-Bite Vendors',         3::smallint),
  ('fabrics',     'Fabrics, Fashion & Cultural Attire',       4::smallint),
  ('phones',      'Electronics, Phone Accessories & Repairs', 5::smallint),
  ('general',     'Other goods',                              7::smallint)
) as v(id, label, sort_order)
where sc.id = v.id;

create or replace function public._stall_category_id(p_value text)
returns text
language plpgsql
stable security definer
set search_path to ''
as $function$
declare value text := lower(btrim(coalesce(p_value,'')));
begin
  if value in ('fabrics','fabrics, fashion & cultural attire') then return 'fabrics'; end if;
  if value in ('groceries','foodstuff & agricultural produce') then return 'groceries'; end if;
  if value in ('phones','electronics, phone accessories & repairs') then return 'phones'; end if;
  if value in ('hospitality','street food & quick-bite vendors') then return 'hospitality'; end if;
  if value in ('fish','fresh fish, meat & protein') then return 'fish'; end if;
  if value in ('household','household goods, plastics & hardware') then return 'household'; end if;
  raise exception 'Choose a valid stall category';
end
$function$;
