import { describe, it, expect } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'

const STUB = `
create role anon; create role authenticated;
create schema auth; create schema storage;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.uid', true),'')::uuid $$;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name,'/') $$;
grant usage on schema public, auth, storage to authenticated;
grant execute on function auth.uid() to authenticated;
`
const U1 = '11111111-1111-1111-1111-111111111111'
const U2 = '22222222-2222-2222-2222-222222222222'

async function setup() {
  const db = new PGlite()
  await db.exec(STUB)
  await db.exec(readFileSync('supabase/migrations/001_schema.sql', 'utf8'))
  await db.exec(`grant select, insert, update on all tables in schema public to authenticated;`)
  await db.exec(`insert into auth.users values ('${U1}'),('${U2}')`)
  return db
}
async function as(db: PGlite, uid: string, sql: string, params: unknown[] = []) {
  await db.exec(`set role authenticated; select set_config('request.jwt.uid','${uid}',false);`)
  try { return await db.query(sql, params) } finally { await db.exec('reset role') }
}

describe('database schema', () => {
  it('applies cleanly twice (idempotent)', async () => {
    const db = await setup()
    await db.exec(readFileSync('supabase/migrations/001_schema.sql', 'utf8'))
  })
  it('isolates users with RLS and fills user_id/version', async () => {
    const db = await setup()
    await as(db, U1, `insert into public.people(id,name) values ('aaaaaaaa-0000-0000-0000-000000000001','بنتي')`)
    const mine = await as(db, U1, `select * from public.people`)
    expect(mine.rows.length).toBe(1)
    expect((mine.rows[0] as any).user_id).toBe(U1)
    expect((mine.rows[0] as any).version).toBe(1)
    const theirs = await as(db, U2, `select * from public.people`)
    expect(theirs.rows.length).toBe(0)
    const upd = await as(db, U2, `update public.people set name='x' returning id`)
    expect(upd.rows.length).toBe(0)
    await expect(as(db, U2, `insert into public.people(name,user_id) values ('x','${U1}')`)).rejects.toThrow()
  })
  it('bumps version on update and supports optimistic concurrency', async () => {
    const db = await setup()
    const id = 'aaaaaaaa-0000-0000-0000-000000000002'
    await as(db, U1, `insert into public.items(id,kind,title,original_date,current_date_) values ($1,'appointment','طبيبة','2026-12-10','2026-12-10')`, [id])
    const a = await as(db, U1, `update public.items set title='طبيبة الأسنان' where id=$1 and version=1 returning version`, [id])
    expect((a.rows[0] as any).version).toBe(2)
    const stale = await as(db, U1, `update public.items set title='قديم' where id=$1 and version=1 returning version`, [id])
    expect(stale.rows.length).toBe(0)
    const dup = await as(db, U1, `insert into public.items(id,kind,title) values ($1,'task','dup') on conflict (id) do nothing returning id`, [id])
    expect(dup.rows.length).toBe(0)
  })
  it('agenda_view shows one row per item (no copies) and respects RLS', async () => {
    const db = await setup()
    await as(db, U1, `insert into public.items(kind,title,current_date_) values ('appointment','موعد','2026-12-10')`)
    await as(db, U1, `insert into public.bills(title,due_date) values ('كهرباء','2026-12-15')`)
    expect((await as(db, U1, `select * from public.agenda_view`)).rows.length).toBe(2)
    expect((await as(db, U2, `select * from public.agenda_view`)).rows.length).toBe(0)
  })
  it('computes debt remaining from actual payments', async () => {
    const db = await setup()
    const d = 'aaaaaaaa-0000-0000-0000-000000000003'
    await as(db, U1, `insert into public.debts(id,direction,counterparty,principal) values ($1,'i_owe','أخي',10000)`, [d])
    await as(db, U1, `insert into public.transactions(tx_date,direction,amount,debt_id) values ('2026-12-01','out',3000,$1),('2026-12-05','out',2000,$1)`, [d])
    const r = await as(db, U1, `select remaining from public.debt_balances where id=$1`, [d])
    expect(Number((r.rows[0] as any).remaining)).toBe(5000)
  })
  it('forbids hard delete from clients', async () => {
    const db = await setup()
    await as(db, U1, `insert into public.captures(body) values ('فكرة')`)
    await expect(as(db, U1, `delete from public.captures`)).rejects.toThrow()
  })
})
