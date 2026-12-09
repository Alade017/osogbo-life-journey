-- Depots now hold 100000 units of every good. The daily refill (04:00 UTC, 05:00 Lagos) tops each good
-- back up to its restock target, so every morning each stock returns to 100000.
alter table public.stall_supplier_goods
  alter column restock_target set default 100000;

update public.stall_supplier_goods
   set restock_target = 100000,
       stock = greatest(stock, 100000),
       updated_at = now()
 where restock_target <> 100000 or stock < 100000;
