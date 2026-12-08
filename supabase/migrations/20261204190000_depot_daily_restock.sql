-- Depots never refilled after bulk orders, so a sold-out depot stayed empty. Each good now has a stock target,
-- and every morning (05:00 Lagos) the depots top back up to that target.
alter table public.stall_supplier_goods
  add column if not exists restock_target integer not null default 200 check (restock_target >= 0);

-- Phones are expensive, so the electronics depot keeps a smaller stock of them.
update public.stall_supplier_goods g
   set restock_target = 120
  from public.stall_suppliers s, public.inventory_items i
 where s.id = g.supplier_id and i.id = g.item_id
   and s.slug = 'oja-oba-electronics-depot' and i.slug = 'phone';

-- Fill depots that are already empty.
update public.stall_supplier_goods
   set stock = restock_target, updated_at = now()
 where stock < restock_target;

do $$ begin
  perform cron.unschedule('replenish-stall-depots');
exception when others then null;
end $$;

select cron.schedule('replenish-stall-depots', '0 4 * * *',
  $$update public.stall_supplier_goods set stock = restock_target, updated_at = now() where stock < restock_target$$);
