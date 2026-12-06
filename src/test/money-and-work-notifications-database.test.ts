// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const moneyMigration = "supabase/migrations/20261205080000_money_movement_notifications.sql";
const workMigration = "supabase/migrations/20261205090000_work_reminders.sql";
const userId = "11111111-1111-4111-8111-111111111111";
const characterId = "22222222-2222-4222-8222-222222222222";
const jobId = "33333333-3333-4333-8333-333333333333";
const wallet = "44444444-4444-4444-8444-444444444444";

let db: PGlite;

describe("money movement and work reminder notifications", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create table public.notifications(
        id uuid primary key default gen_random_uuid(),
        user_id uuid not null, character_id uuid, title text not null, body text not null,
        kind text not null default 'info', created_at timestamptz not null default now()
      );
      create table public.transactions(
        id uuid primary key default gen_random_uuid(), user_id uuid not null, wallet_id uuid,
        character_id uuid, amount bigint not null, kind text not null, category text not null,
        description text, transaction_type text, account text, source text, destination text,
        balance_after bigint, metadata jsonb, created_at timestamptz not null default now()
      );
      create table public.jobs(
        id uuid primary key, name text not null, cooldown_minutes integer not null
      );
      create table public.character_jobs(
        id uuid primary key default gen_random_uuid(), user_id uuid not null,
        character_id uuid not null, job_id uuid not null, is_current boolean not null default false,
        last_performed_at timestamptz
      );
      create schema cron;
      create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ select 1::bigint $$;
    `);
    await db.exec(readFileSync(moneyMigration, "utf8"));
    await db.exec(readFileSync(workMigration, "utf8").replace(/^select cron\.schedule.*$/m, ""));
  }, 60_000);

  afterAll(async () => {
    await db?.close();
  });

  async function insertTx(
    category: string,
    kind: "income" | "expense",
    amount: number,
    description: string,
  ) {
    await db.query(
      `insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      [userId, wallet, characterId, amount, kind, category, description],
    );
  }

  it("notifies a credit or debit only for the listed categories", async () => {
    await insertTx("food", "expense", 1500, "Meal at Canopy Cup Cafe");
    await insertTx("company_dividend", "income", 8000, "Share of earnings from Oja-Oba Grocery");
    await insertTx("purchase", "expense", 3000, "Bought Basic Outfit x1");
    await insertTx("job", "income", 2000, "Completed Delivery Rider");
    const { rows } = await db.query<{ title: string; body: string; kind: string }>(
      "select title, body, kind from public.notifications order by created_at, ctid",
    );
    expect(rows).toEqual([
      { title: "Money debited", body: "₦1,500 out: Meal at Canopy Cup Cafe", kind: "money_debit" },
      {
        title: "Money credited",
        body: "₦8,000 in: Share of earnings from Oja-Oba Grocery",
        kind: "money_credit",
      },
    ]);
  });

  it("notifies a transfer on each side and a bank fee", async () => {
    await insertTx("transfer", "expense", 60000, "Transfer to Tope (2000000002)");
    await insertTx("bank_fee", "expense", 1200, "Transfer fee (2%)");
    await insertTx("transfer", "income", 5000, "Transfer received from Tope");
    const { rows } = await db.query<{ kind: string }>(
      "select kind from public.notifications where kind like 'money_%' order by created_at, ctid",
    );
    expect(rows.map((row) => row.kind)).toEqual([
      "money_debit",
      "money_credit",
      "money_debit",
      "money_debit",
      "money_credit",
    ]);
  });

  it("sends one work reminder when a job's cooldown has passed, and not again until it is worked", async () => {
    await db.query(
      "insert into public.jobs(id,name,cooldown_minutes) values ($1,'Delivery Rider',30)",
      [jobId],
    );
    await db.query(
      `insert into public.character_jobs(user_id,character_id,job_id,is_current,last_performed_at)
       values ($1,$2,$3,true, now() - interval '2 hours')`,
      [userId, characterId, jobId],
    );
    const first = await db.query<{ n: number }>("select public._send_work_reminders() as n");
    expect(first.rows[0]?.n).toBe(1);
    const again = await db.query<{ n: number }>("select public._send_work_reminders() as n");
    expect(again.rows[0]?.n).toBe(0);

    // The player works the job again after the earlier reminder, so a new reminder is due once the cooldown passes.
    await db.query(
      "update public.notifications set created_at = now() - interval '3 hours' where kind = 'work_reminder'",
    );
    await db.query(
      "update public.character_jobs set last_performed_at = now() - interval '1 hour'",
    );
    const after = await db.query<{ n: number }>("select public._send_work_reminders() as n");
    expect(after.rows[0]?.n).toBe(1);
    const { rows } = await db.query<{ body: string }>(
      "select body from public.notifications where kind = 'work_reminder' order by created_at",
    );
    expect(rows.map((row) => row.body)).toEqual([
      "Delivery Rider is ready for your next shift.",
      "Delivery Rider is ready for your next shift.",
    ]);
  });
});
