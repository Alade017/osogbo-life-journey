// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const bankAccountsMigration = "supabase/migrations/20261105020855_bank_accounts.sql";
const transfersMigration =
  "supabase/migrations/20261205060000_bank_transfers_and_branch_services.sql";

const adeUser = "11111111-1111-4111-8111-111111111111";
const topeUser = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const miaUser = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const adeChar = "22222222-2222-4222-8222-222222222222";
const topeChar = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const miaChar = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const meridianBank = "33333333-3333-4333-8333-333333333333";
const cedarBank = "44444444-4444-4444-8444-444444444444";
const street = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const adeWallet = "55555555-5555-4555-8555-555555555555";
const topeWallet = "66666666-6666-4666-8666-666666666666";
const miaWallet = "77777777-7777-4777-8777-777777777777";

let db: PGlite;

async function asUser(userId: string) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
}

async function moveTo(characterId: string, locationId: string) {
  await db.query("update public.characters set current_location_id = $1 where id = $2", [
    locationId,
    characterId,
  ]);
}

async function balances(characterId: string) {
  const { rows } = await db.query<{ balance: string; bank_balance: string }>(
    "select balance, bank_balance from public.wallets where character_id = $1",
    [characterId],
  );
  return { cash: Number(rows[0]?.balance), bank: Number(rows[0]?.bank_balance) };
}

describe("bank transfers, phone withdrawals and branch complaints", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create table public.locations(
        id uuid primary key, name text not null, slug text not null,
        type text not null, is_active boolean not null default true
      );
      create table public.characters(
        id uuid primary key, user_id uuid not null, name text not null, current_location_id uuid,
        created_at timestamptz not null default now()
      );
      create table public.game_places(id uuid primary key, location_id uuid not null, category text not null);
      create table public.wallets(
        id uuid primary key, user_id uuid not null, character_id uuid not null unique,
        balance bigint not null default 0, bank_balance bigint not null default 0
      );
      create table public.transactions(
        id uuid primary key default gen_random_uuid(), user_id uuid, wallet_id uuid,
        character_id uuid, amount bigint, kind text, category text, description text,
        transaction_type text, account text, source text, destination text,
        balance_after bigint, metadata jsonb
      );
      create table public.economy_request_results(
        character_id uuid not null, request_id uuid not null, operation text not null,
        result jsonb not null, created_at timestamptz not null default now(),
        primary key (character_id, request_id)
      );
      create function public._my_character_id() returns uuid language sql security definer
        as $$ select id from public.characters where user_id = auth.uid()
          order by created_at desc limit 1 $$;
      create function public._advance_character_game_time(p_character_id uuid, p_hours integer)
        returns jsonb language sql as $$ select '{}'::jsonb $$;
      create function public.deposit_cash(p_amount bigint) returns jsonb language sql
        as $$ select '{}'::jsonb $$;
      create function public.withdraw_cash(p_amount bigint) returns jsonb language sql
        as $$ select '{}'::jsonb $$;
    `);
    await db.exec(readFileSync(bankAccountsMigration, "utf8"));

    await db.query(
      `insert into public.locations(id,name,slug,type) values
       ($1,'Meridian Bank','meridian-bank','bank'),
       ($2,'Cedar Bank','cedar-bank','bank'),
       ($3,'Town Street','town-street','district')`,
      [meridianBank, cedarBank, street],
    );
    await db.query(
      `insert into public.characters(id,user_id,name,current_location_id) values
       ($1,$2,'Ade',$3),($4,$5,'Tope',$3),($6,$7,'Mia',$3)`,
      [adeChar, adeUser, street, topeChar, topeUser, miaChar, miaUser],
    );
    await db.query(
      `insert into public.wallets(id,user_id,character_id,balance,bank_balance) values
       ($1,$2,$3,0,100000),($4,$5,$6,0,0),($7,$8,$9,0,0)`,
      [adeWallet, adeUser, adeChar, topeWallet, topeUser, topeChar, miaWallet, miaUser, miaChar],
    );
    // Accounts opened before this migration: Ade at Meridian, Tope at Cedar (still on the old 1-prefix).
    await db.query(
      `insert into public.bank_accounts(character_id,branch_location_id,account_number) values
       ($1,$2,'1000000001'),($3,$4,'1000000002')`,
      [adeChar, meridianBank, topeChar, cedarBank],
    );

    await db.exec(readFileSync(transfersMigration, "utf8"));
  }, 60_000);

  afterAll(async () => {
    await db?.close();
  });

  it("keeps existing Meridian numbers and moves existing Cedar numbers to a 2 prefix", async () => {
    const { rows } = await db.query<{ character_id: string; account_number: string }>(
      "select character_id, account_number from public.bank_accounts order by account_number",
    );
    expect(rows).toEqual([
      { character_id: adeChar, account_number: "1000000001" },
      { character_id: topeChar, account_number: "2000000002" },
    ]);
  });

  it("gives new accounts a 1 prefix at Meridian and a 2 prefix at Cedar", async () => {
    // Legacy numbers came from this sequence in production, so move it past them before new accounts open.
    await db.query("select setval('public.bank_account_number_seq', 1000000100)");
    await asUser(miaUser);
    await moveTo(miaChar, cedarBank);
    const cedar = await db.query<{ account: { account_number: string; branch_name: string } }>(
      "select public.open_bank_account() as account",
    );
    expect(cedar.rows[0]?.account).toMatchObject({ branch_name: "Cedar Bank" });
    expect(cedar.rows[0]?.account.account_number).toMatch(/^2\d{9}$/);

    await moveTo(miaChar, meridianBank);
    await db.query("delete from public.bank_accounts where character_id = $1", [miaChar]);
    const meridian = await db.query<{ account: { account_number: string } }>(
      "select public.open_bank_account() as account",
    );
    expect(meridian.rows[0]?.account.account_number).toMatch(/^1\d{9}$/);
    await moveTo(miaChar, street);
  });

  it("charges 2% only on transfers above 50,000", async () => {
    const { rows } = await db.query<{ amount: string; fee: string }>(
      `select amount::text, public._bank_transfer_fee(amount)::text as fee from (values
        (50000::bigint),(50001::bigint),(60000::bigint),(100000::bigint)) v(amount)`,
    );
    expect(rows).toEqual([
      { amount: "50000", fee: "0" },
      { amount: "50001", fee: "1000" },
      { amount: "60000", fee: "1200" },
      { amount: "100000", fee: "2000" },
    ]);
  });

  it("looks up an account before sending and refuses to send to yourself", async () => {
    await asUser(adeUser);
    const lookup = await db.query<{ result: Record<string, string> }>(
      "select public.bank_lookup_account('2000000002') as result",
    );
    expect(lookup.rows[0]?.result).toEqual({
      account_number: "2000000002",
      bank_name: "Cedar Bank",
      holder_name: "Tope",
    });
    await expect(db.query("select public.bank_lookup_account('1000000001')")).rejects.toThrow(
      "That is your own account",
    );
  });

  it("sends from bank savings with the fee, and a repeated request never sends twice", async () => {
    await asUser(adeUser);
    const requestId = "99999999-9999-4999-8999-999999999999";
    const first = await db.query<{ result: Record<string, unknown> }>(
      "select public.bank_transfer_to_account('2000000002', 60000, $1) as result",
      [requestId],
    );
    expect(first.rows[0]?.result).toMatchObject({
      ok: true,
      duplicate: false,
      amount: 60000,
      fee: 1200,
      bank: 38800,
      to_name: "Tope",
    });
    expect(await balances(adeChar)).toEqual({ cash: 0, bank: 38800 });
    expect(await balances(topeChar)).toEqual({ cash: 0, bank: 60000 });

    const retry = await db.query<{ result: Record<string, unknown> }>(
      "select public.bank_transfer_to_account('2000000002', 60000, $1) as result",
      [requestId],
    );
    expect(retry.rows[0]?.result).toMatchObject({ duplicate: true, amount: 60000 });
    expect(await balances(adeChar)).toEqual({ cash: 0, bank: 38800 });
    expect(await balances(topeChar)).toEqual({ cash: 0, bank: 60000 });

    const ledger = await db.query<{ category: string; amount: string }>(
      "select category, amount::text from public.transactions where character_id = $1 order by category",
      [adeChar],
    );
    expect(ledger.rows).toEqual([
      { category: "bank_fee", amount: "1200" },
      { category: "transfer", amount: "60000" },
    ]);
  });

  it("refuses a transfer that cannot cover the amount plus the fee", async () => {
    await asUser(adeUser);
    await expect(
      db.query(
        // 50,001 carries a 1,000 fee, so 51,001 is needed; Ade has 38,800 in savings.
        "select public.bank_transfer_to_account('2000000002', 50001, '88888888-8888-4888-8888-888888888888')",
      ),
    ).rejects.toThrow("Insufficient bank balance for this transfer and its fee");
    expect(await balances(adeChar)).toEqual({ cash: 0, bank: 38800 });
  });

  it("lets a player withdraw from the phone away from any bank", async () => {
    await asUser(adeUser);
    await moveTo(adeChar, street);
    const withdrawal = await db.query<{ result: { cash: number; bank: number } }>(
      "select public.bank_withdraw_cash(1000) as result",
    );
    expect(withdrawal.rows[0]?.result).toMatchObject({ cash: 1000, bank: 37800 });
    expect(await balances(adeChar)).toEqual({ cash: 1000, bank: 37800 });
  });

  it("files complaints only at a bank branch, with an idempotent request ID", async () => {
    await asUser(adeUser);
    await expect(
      db.query(
        "select public.bank_file_complaint('Missing transfer', 'My transfer did not arrive.', '10000000-0000-4000-8000-000000000001')",
      ),
    ).rejects.toThrow("Complaints are filed at a bank branch");

    await moveTo(adeChar, meridianBank);
    const requestId = "10000000-0000-4000-8000-000000000002";
    const filed = await db.query<{ result: Record<string, unknown> }>(
      "select public.bank_file_complaint('Missing transfer', 'My transfer did not arrive.', $1) as result",
      [requestId],
    );
    expect(filed.rows[0]?.result).toMatchObject({ ok: true, duplicate: false });
    const retry = await db.query<{ result: Record<string, unknown> }>(
      "select public.bank_file_complaint('Missing transfer', 'My transfer did not arrive.', $1) as result",
      [requestId],
    );
    expect(retry.rows[0]?.result).toMatchObject({ duplicate: true });

    for (let i = 3; i <= 6; i += 1) {
      await db.query(
        "select public.bank_file_complaint('Fee question', 'Why was a fee charged on my transfer?', $1)",
        [`10000000-0000-4000-8000-00000000000${i}`],
      );
    }
    await expect(
      db.query(
        "select public.bank_file_complaint('One too many', 'This should be refused by the cap.', '10000000-0000-4000-8000-000000000009')",
      ),
    ).rejects.toThrow("You already have 5 open complaints");
    await moveTo(adeChar, street);
  });

  it("shows each player only their own complaints and keeps the table private", async () => {
    await asUser(adeUser);
    const mine = await db.query<{ complaints: Array<{ branch_name: string; status: string }> }>(
      "select public.my_bank_complaints() as complaints",
    );
    expect(mine.rows[0]?.complaints).toHaveLength(5);
    expect(mine.rows[0]?.complaints[0]).toMatchObject({
      branch_name: "Meridian Bank",
      status: "open",
    });

    await asUser(topeUser);
    const theirs = await db.query<{ complaints: unknown[] }>(
      "select public.my_bank_complaints() as complaints",
    );
    expect(theirs.rows[0]?.complaints).toEqual([]);

    const privileges = await db.query<{ can_select: boolean; can_call_transfer: boolean }>(`
      select
        has_table_privilege('authenticated','public.bank_complaints','select') as can_select,
        has_function_privilege('anon','public.bank_transfer_to_account(text,bigint,uuid)','execute') as can_call_transfer
    `);
    expect(privileges.rows[0]).toEqual({ can_select: false, can_call_transfer: false });
  });
});
