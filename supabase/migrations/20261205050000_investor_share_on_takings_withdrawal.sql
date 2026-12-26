-- Investors are paid their share when takings are withdrawn (by the owner or at midnight), not every hour.
-- Settlement now collects the whole profit into takings; the payout splits it between investors and owner.

create or replace function public._settle_player_company_earnings(p_company_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  c public.player_companies%rowtype;
  b public.business_catalog%rowtype;
  w public.wallets%rowtype;
  svc record;
  hours numeric;
  sales numeric := 0;
  rent_due numeric;
  wages_due numeric;
  payout bigint;
  staff_factor numeric;
  service_factor numeric;
  sid text;
  unit_price numeric;
  visitors numeric;
  stock_units integer;
  sold integer;
  demand numeric;
  avail numeric;
  carry numeric;
  target integer;
  restock_units integer;
  unit_cost bigint;
  cost bigint;
  restock_total bigint := 0;
  new_stock jsonb;
  new_carry jsonb := '{}'::jsonb;
begin
  select * into c from public.player_companies where id = p_company_id for update;
  if not found then raise exception 'Company not found'; end if;
  select * into b from public.business_catalog where id = c.business_id;
  hours := greatest(0, extract(epoch from (now() - c.accrued_at)) / 3600);
  if hours <= 0 then
    return jsonb_build_object('ok', true, 'companyId', c.id, 'earned', 0);
  end if;

  staff_factor := 1 + 0.1 * c.staff_count;
  service_factor := 1 - 0.15 * jsonb_array_length(b.service_catalog);
  new_stock := c.stock;

  for svc in select elem from jsonb_array_elements(b.service_catalog) as t(elem) loop
    sid := svc.elem->>'id';
    unit_price := coalesce((c.service_prices->>sid)::numeric, (svc.elem->>'defaultPrice')::numeric);
    visitors := (svc.elem->>'visitorsPerDay')::numeric;
    stock_units := coalesce((c.stock->>sid)::integer, 0);
    demand := visitors / 24 * hours * staff_factor * service_factor;
    avail := coalesce((c.demand_carry->>sid)::numeric, 0) + demand;
    if stock_units >= floor(avail) then
      sold := floor(avail)::integer;
      carry := avail - floor(avail);
    else
      sold := stock_units;
      carry := 0;
    end if;
    sales := sales + sold * unit_price;
    new_stock := jsonb_set(new_stock, array[sid], to_jsonb(stock_units - sold));
    new_carry := jsonb_set(new_carry, array[sid], to_jsonb(carry));
  end loop;

  sales := greatest(0, sales) + c.visit_sales_pending;
  rent_due := b.weekly_rent / 168.0 * hours;
  wages_due := c.staff_count * b.staff_daily_wage / 24.0 * hours;
  payout := floor(greatest(0, sales - rent_due - wages_due))::bigint;

  if c.auto_restock then
    for svc in select elem from jsonb_array_elements(b.service_catalog) as t(elem) loop
      sid := svc.elem->>'id';
      target := least(1000, greatest(1, round((svc.elem->>'visitorsPerDay')::numeric)))::integer;
      stock_units := coalesce((new_stock->>sid)::integer, 0);
      if stock_units < greatest(1, floor(target / 2)) then
        restock_units := least(500, greatest(30, target - stock_units));
        if stock_units + restock_units > 1000 then restock_units := 1000 - stock_units; end if;
        unit_cost := (svc.elem->>'unitCost')::bigint;
        cost := restock_units * unit_cost;
        select * into w from public.wallets
          where character_id = c.owner_character_id and user_id = c.owner_user_id for update;
        if restock_units >= 30 and found and w.balance >= cost then
          update public.wallets set balance = balance - cost, total_expenses = total_expenses + cost
            where id = w.id returning * into w;
          insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
            transaction_type, account, source, destination, balance_after, metadata)
          values (c.owner_user_id, w.id, c.owner_character_id, cost, 'expense', 'company_stock',
            'Auto-restock: ' || (svc.elem->>'name') || ' x' || restock_units || ' for ' || b.name,
            'purchase', 'cash', 'wallet', 'business', w.balance,
            jsonb_build_object('company_id', c.id, 'service_id', sid, 'units', restock_units));
          new_stock := jsonb_set(new_stock, array[sid], to_jsonb(stock_units + restock_units));
          restock_total := restock_total + cost;
        end if;
      end if;
    end loop;
  end if;

  insert into public.business_settlements(company_id, owner_character_id, hours, sales, rent, wages, dividends, owner_net, visit_sales, stock_cost)
    values (c.id, c.owner_character_id, hours, floor(sales)::bigint, floor(rent_due)::bigint,
      floor(wages_due)::bigint, 0, payout, c.visit_sales_pending, restock_total);
  update public.player_companies
    set accrued_at = now(), visit_sales_pending = 0, stock = new_stock, demand_carry = new_carry,
        takings = takings + payout
    where id = c.id;
  return jsonb_build_object('ok', true, 'companyId', c.id, 'earned', payout,
    'totalEarnings', payout, 'stockCost', restock_total);
end
$function$;

-- Pays out takings: each investor gets their share of the amount, and the owner gets the rest.
create or replace function public._pay_out_company_takings(p_company_id uuid, p_description text)
returns bigint
language plpgsql
security definer
set search_path to ''
as $function$
declare
  c public.player_companies%rowtype;
  b public.business_catalog%rowtype;
  w public.wallets%rowtype;
  h record;
  amount bigint;
  dividend bigint;
  dividends_total bigint := 0;
begin
  perform public._settle_player_company_earnings(p_company_id);
  select * into c from public.player_companies where id = p_company_id for update;
  amount := c.takings;
  if amount < 1 then return 0; end if;
  select * into b from public.business_catalog where id = c.business_id;

  for h in
    select * from public.player_company_shares
    where company_id = c.id and character_id <> c.owner_character_id
    order by character_id for update
  loop
    dividend := floor(amount * h.shares / 10000.0)::bigint;
    if dividend > 0 then
      select * into w from public.wallets
        where character_id = h.character_id and user_id = h.user_id for update;
      if not found then raise exception 'Investor wallet not found'; end if;
      update public.wallets set balance = balance + dividend, total_income = total_income + dividend
        where id = w.id returning * into w;
      insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
        transaction_type, account, source, destination, balance_after, metadata)
      values (h.user_id, w.id, h.character_id, dividend, 'income', 'company_dividend',
        'Share of takings from ' || b.name, 'income', 'cash', 'company', 'wallet', w.balance,
        jsonb_build_object('company_id', c.id, 'shares', h.shares));
      dividends_total := dividends_total + dividend;
    end if;
  end loop;

  select * into w from public.wallets
    where character_id = c.owner_character_id and user_id = c.owner_user_id for update;
  if not found then raise exception 'Wallet not found'; end if;
  update public.wallets set balance = balance + (amount - dividends_total),
      total_income = total_income + (amount - dividends_total)
    where id = w.id returning * into w;
  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata)
  values (c.owner_user_id, w.id, c.owner_character_id, amount - dividends_total, 'income', 'company_income',
    p_description || ' ' || b.name, 'income', 'cash', 'business', 'wallet', w.balance,
    jsonb_build_object('company_id', c.id, 'investor_share', dividends_total));

  update public.player_companies set takings = 0 where id = c.id;
  return amount;
end
$function$;
