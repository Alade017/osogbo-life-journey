-- property_rent_ledger_archive was created without a primary key. Its ids are
-- unique and non-null (checked before this change), so id becomes the key.
-- Nothing else in the codebase reads or writes the table; the retire migration
-- is its only reference.

alter table public.property_rent_ledger_archive
  alter column id set not null,
  add constraint property_rent_ledger_archive_pkey primary key (id);
