import { describe, it, expect } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { planPushes, toInstant } from '../src/lib/push'
import { createKeys, seal } from '../src/lib/vault'

const STUB = `
create role anon; create role authenticated;
create schema auth; create schema storage; create schema extensions;
create table auth.users(id uuid primary key);
create table auth.mfa_factors(id uuid primary key default gen_random_uuid(), user_id uuid, status text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.uid', true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('aal', coalesce(nullif(current_setting('request.jwt.aal', true),''),'aal1')) $$;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name,'/') $$;
grant usage on schema public, auth, storage to authenticated, anon;
grant execute on function auth.uid(), auth.jwt() to authenticated, anon;
`
const U1 = '11111111-1111-1111-1111-111111111111'
function strip003(sql: string) {
  return sql.replace(/create extension[^;]+;/g, '').replace(/select cron\.unschedule[\s\S]*$/m, '').replace(/__PUSH_SECRET__/g, 's3cret')
}
async function setup() {
  const db = new PGlite()
  await db.exec(STUB)
  for (const f of ['001_schema.sql', '002_privacy.sql']) await db.exec(readFileSync('supabase/migrations/' + f, 'utf8'))
  await db.exec(strip003(readFileSync('supabase/migrations/003_security_push.sql', 'utf8')))
  if (!process.env.SKIP004) await db.exec(readFileSync('supabase/migrations/004_fix_mfa_policy.sql', 'utf8'))
  await db.exec(`grant select, insert, update on all tables in schema public to authenticated; insert into auth.users values ('${U1}')`)
  return db
}
async function as(db: PGlite, aal: string, sql: string) {
  await db.exec(`set role authenticated; select set_config('request.jwt.uid','${U1}',false); select set_config('request.jwt.aal','${aal}',false);`)
  try { return await db.query(sql) } finally { await db.exec('reset role') }
}

describe('two-step verification enforced by the database', () => {
  it('without 2FA: normal access; with 2FA: only aal2 sessions see data', async () => {
    const db = await setup()
    await as(db, 'aal1', `insert into public.captures(body) values ('x')`)
    expect((await as(db, 'aal1', 'select * from public.captures')).rows.length).toBe(1)
    await db.exec(`insert into auth.mfa_factors(user_id, status) values ('${U1}', 'verified')`)
    expect((await as(db, 'aal1', 'select * from public.captures')).rows.length).toBe(0)
    expect((await as(db, 'aal2', 'select * from public.captures')).rows.length).toBe(1)
  })
  it('push dispatcher needs the secret and hands each due job out once', async () => {
    const db = await setup()
    await as(db, 'aal1', `insert into public.push_subscriptions(endpoint,p256dh,auth) values ('https://push.example/1','k','a')`)
    await as(db, 'aal1', `insert into public.push_jobs(id,fire_at,payload) values (gen_random_uuid(), now() - interval '1 minute', 'v1.x.y'), (gen_random_uuid(), now() + interval '1 hour', 'v1.x.y'), (gen_random_uuid(), now() - interval '2 hours', 'v1.x.y')`)
    await expect(db.query(`select * from public.claim_due_push_jobs('wrong')`)).rejects.toThrow()
    expect((await db.query(`select * from public.claim_due_push_jobs('s3cret')`)).rows.length).toBe(1)   // only the due one (stale dropped, future kept)
    expect((await db.query(`select * from public.claim_due_push_jobs('s3cret')`)).rows.length).toBe(0)   // never twice
  })
})

describe('push planning (encrypted reminders)', () => {
  it('converts local times to UTC across DST', () => {
    expect(toInstant('2026-07-01', '09:00', 'Europe/Paris')).toBe('2026-07-01T07:00:00.000Z')
    expect(toInstant('2026-12-01', '09:00', 'Europe/Paris')).toBe('2026-12-01T08:00:00.000Z')
  })
  it('plans item reminders and an unfinished-wird reminder, skipping done days and the past', () => {
    const idFor = (...p: string[]) => p.join('|')
    const items = [{ id: 'a', kind: 'appointment', title: 'طبيبة', current_date_: '2026-12-07', original_date: '2026-12-07', start_time: '10:00', reminder: 60, status: 'open' }]
    const plans = [{ id: 'p', status: 'active', track: 'wird' }]
    const progress = [{ plan_id: 'p', log_date: '2026-12-06', from_index: 0, to_index: 5, day_complete: true }]
    const out = planPushes({ items, events: [], plans, progress, profile: { timezone: 'Africa/Algiers' }, today: '2026-12-06', now: new Date('2026-12-06T10:00:00Z'), days: 2, idFor, t: k => k })
    expect(out.find(p => p.id.startsWith('push|a'))!.fire_at).toBe('2026-12-07T08:00:00.000Z')
    expect(out.filter(p => p.id.startsWith('push-wird')).map(p => p.id)).toEqual(['push-wird|2026-12-07'])   // today done → no reminder
  })
  it('the service worker can open what the app sealed', async () => {
    const { dek } = await createKeys('pw-push-test')
    const sealed = await seal(dek, { title: 'سري', body: '10:00' }, 'push:j1')
    const [, iv, ct] = sealed.split('.')
    const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv), additionalData: new TextEncoder().encode('push:j1') }, dek, unb64(ct))
    expect(JSON.parse(new TextDecoder().decode(pt)).title).toBe('سري')
  })
})
