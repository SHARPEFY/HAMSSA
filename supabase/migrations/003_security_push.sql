-- همسة لذاتي — 003: two-step verification enforcement + notifications when the app is closed
-- Run once in Supabase → SQL Editor (after 001 and 002). Safe to run twice.

-- ───────── 1) Two-step verification enforced by the database ─────────
-- If a user has turned on two-step verification, their data can only be read/written with a session
-- that passed the second step (aal2). Users without it keep normal access.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','people','paths','path_plans','path_events','items','item_events','captures','attachments',
    'period_notes','prayer_logs','dhikr_items','dhikr_counts','quran_plans','quran_progress','quran_positions',
    'tadabbur_notes','sadaqat','moods','journal_entries','health_logs','medications','med_doses','cycle_days',
    'recipes','meal_plans','shopping_items','pantry_items','transactions','bills','debts','savings_goals','user_keys']
  loop
    execute format('drop policy if exists mfa_required on public.%I', t);
    execute format($p$create policy mfa_required on public.%I as restrictive to authenticated using (
      array[(select auth.jwt()->>'aal')] <@ (
        select case when count(id) > 0 then array['aal2'] else array['aal1','aal2'] end
        from auth.mfa_factors where (select auth.uid()) = user_id and status = 'verified'))$p$, t);
  end loop;
end $$;

-- ───────── 2) Push notifications (payloads are end-to-end encrypted by the app) ─────────
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.push_jobs (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fire_at timestamptz not null,
  payload text not null,          -- sealed on the device; the server cannot read it
  tag text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists push_jobs_due on public.push_jobs (fire_at) where sent_at is null;
alter table public.push_subscriptions enable row level security;
alter table public.push_jobs enable row level security;
drop policy if exists own_subs on public.push_subscriptions;
create policy own_subs on public.push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists own_jobs on public.push_jobs;
create policy own_jobs on public.push_jobs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.push_subscriptions, public.push_jobs to authenticated;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.push_config (id int primary key default 1, secret text not null);
alter table private.push_config enable row level security;  -- no policies: only the owner (security definer functions) can read it
insert into private.push_config (id, secret) values (1, '__PUSH_SECRET__')
  on conflict (id) do update set secret = excluded.secret;

-- Called every minute by the dispatcher with the shared secret: hands over due jobs once (marks them sent).
create or replace function public.claim_due_push_jobs(p_secret text)
returns table (job_id uuid, user_id uuid, payload text, tag text, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = public, private
as $$
begin
  if p_secret is distinct from (select secret from private.push_config where id = 1) then
    raise exception 'forbidden';
  end if;
  -- too late (missed by > 30 min): drop silently instead of notifying at a wrong time
  update public.push_jobs set sent_at = now() where sent_at is null and fire_at < now() - interval '30 minutes';
  return query
  with due as (
    update public.push_jobs j set sent_at = now()
    where j.id in (select id from public.push_jobs where sent_at is null and fire_at <= now() order by fire_at limit 500 for update skip locked)
    returning j.id, j.user_id, j.payload, j.tag
  )
  select due.id, due.user_id, due.payload, due.tag, s.endpoint, s.p256dh, s.auth
  from due join public.push_subscriptions s on s.user_id = due.user_id;
end $$;

create or replace function public.drop_push_subscription(p_secret text, p_endpoint text)
returns void language plpgsql security definer set search_path = public, private
as $$
begin
  if p_secret is distinct from (select secret from private.push_config where id = 1) then raise exception 'forbidden'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
end $$;
revoke all on function public.claim_due_push_jobs(text), public.drop_push_subscription(text, text) from public;
grant execute on function public.claim_due_push_jobs(text), public.drop_push_subscription(text, text) to anon, authenticated;

-- Every minute: wake the dispatcher on Vercel (it signs and sends the Web Push messages).
select cron.unschedule(jobid) from cron.job where jobname = 'hamsa-push-dispatch';
select cron.schedule('hamsa-push-dispatch', '* * * * *', $c$
  select net.http_post(
    url := 'https://hamssa-navy.vercel.app/api/push-dispatch',
    headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', '__PUSH_SECRET__'),
    body := '{}'::jsonb)
$c$);
