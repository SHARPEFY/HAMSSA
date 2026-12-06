-- همسة لذاتي — مخطط قاعدة البيانات (Supabase / PostgreSQL)
-- Run once in Supabase → SQL Editor. Idempotent where possible.
--
-- Principles
--  * Every row belongs to exactly one user (user_id = auth.uid()), enforced by RLS.
--  * Stable client-generated UUIDs → retries never create duplicates.
--  * version is bumped by trigger on every update → optimistic concurrency, no silent overwrite.
--  * last_mutation lets a client recognise its own already-applied write after a lost response.
--  * deleted_at = soft delete (trash + restore). Nothing is hard-deleted by the app.
--  * Typed relational columns for what is queried/linked; extra fields in data jsonb.
--  * The calendar is a VIEW over items (agenda_view), never a table of copies.

-- gen_random_uuid() is built into PostgreSQL 13+ (Supabase ships 15+).

-- ───────────────────────── helper: common columns via a function ─────────────────────────
create or replace function public.hamsa_touch() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := coalesce(new.user_id, auth.uid());
    new.version := 1;
    new.created_at := coalesce(new.created_at, clock_timestamp());
    new.updated_at := clock_timestamp();
  else
    if new.user_id <> old.user_id then
      raise exception 'user_id is immutable';
    end if;
    new.version := old.version + 1;
    new.created_at := old.created_at;
    new.updated_at := clock_timestamp();
  end if;
  return new;
end $$;

-- ───────────────────────── tables ─────────────────────────
-- Macro-like: each table starts with the same common columns.

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  language text not null default 'ar' check (language in ('ar','fr')),
  timezone text not null default 'Africa/Algiers',
  theme text not null default 'auto',
  data jsonb not null default '{}'::jsonb,   -- prayer settings, cycle↔worship link flag, notification prefs, household size…
  unique (user_id)
);

create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  name text not null,
  relation text,                 -- child | parent | partner | sibling | other
  icon text,
  data jsonb not null default '{}'::jsonb      -- school, notes, needs…
);

-- Paths before items (items reference paths)
create table if not exists public.paths (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  title text not null,
  icon text,
  domain text,
  status text not null default 'idea' check (status in
    ('idea','exploring','planning','executing','paused','stumbled','rescue','resumed','achieved','partial','closed')),
  progress_method text not null default 'steps' check (progress_method in ('steps','quantity','milestones')),
  data jsonb not null default '{}'::jsonb      -- why, vision, start point, criteria, obstacles, resources, rescue plan, smallest step, target/current quantity…
);

create table if not exists public.path_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  path_id uuid not null references public.paths(id) on delete cascade,
  label text not null default 'A',           -- A | B | C
  is_active boolean not null default false,
  archived boolean not null default false,   -- old attempts are kept, never erased
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.path_events (      -- append-only history (status changes, attempts, lessons)
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  path_id uuid not null references public.paths(id) on delete cascade,
  event text not null,
  at_date date not null,
  data jsonb not null default '{}'::jsonb
);

-- Unified schedulable source: tasks, appointments, habits, routines, steps, study, bills' due dates, Quran sessions…
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  kind text not null check (kind in ('task','appointment','habit','routine','step','study','project','note')),
  domain text not null default 'general',
  title text not null,
  icon text,
  person_id uuid references public.people(id) on delete set null,
  path_id uuid references public.paths(id) on delete set null,
  parent_id uuid references public.items(id) on delete set null,   -- project → tasks
  original_date date,            -- first due date, never changed by postponing
  current_date_ date,            -- current scheduled date (after postponing)
  start_time time, end_time time,
  priority text not null default 'normal' check (priority in ('critical','important','normal','low')),
  postponable boolean not null default true,
  flexible boolean not null default true,     -- flexible task may carry over; fixed appointment never does
  recurrence jsonb,              -- {freq:'daily'|'weekly'|'monthly', interval, byweekday:[0..6], until}
  status text not null default 'open',        -- open | done | cancelled (single items); habits use item_events per date
  postpone_count int not null default 0,
  data jsonb not null default '{}'::jsonb     -- location, link, notes, reminder, attachments ids…
);
create index if not exists items_user_date on public.items(user_id, current_date_);
create index if not exists items_person on public.items(person_id);
create index if not exists items_path on public.items(path_id);

-- Status history: one row per event, on the day it happened. Never overwritten.
create table if not exists public.item_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  item_id uuid not null references public.items(id) on delete cascade,
  occurrence_date date not null,  -- which occurrence (habit day / task due day)
  event text not null check (event in ('done','postponed','missed','help','excused','rest','cancelled','reopened','carried')),
  at_date date not null,          -- the day the event was recorded for
  data jsonb not null default '{}'::jsonb      -- from_date, to_date, reason, suggestion…
);
create index if not exists item_events_item on public.item_events(item_id, occurrence_date);

create table if not exists public.captures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  kind text not null default 'note',
  body text,
  processed_to text,             -- table:id once moved, data kept
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  owner_table text not null, owner_id uuid not null,
  storage_path text not null,    -- <user_id>/<uuid>-<name> in bucket "attachments"
  mime text, size_bytes bigint,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.period_notes (     -- priorities + reviews per month/week/day
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  period_type text not null check (period_type in ('month','week','day')),
  period_key text not null,      -- 2026-12 | 2026-W49 | 2026-12-06
  data jsonb not null default '{}'::jsonb,     -- priorities[], review{progressed, stumbled, adjust, next_step}
  unique (user_id, period_type, period_key)
);

-- Worship
create table if not exists public.prayer_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  log_date date not null,
  prayer_key text not null,      -- fajr | dhuhr | … | sunnah_fajr_before | witr | duha …
  status text not null check (status in ('done','late','missed','excused')),
  data jsonb not null default '{}'::jsonb,
  unique (user_id, log_date, prayer_key)
);

create table if not exists public.dhikr_items (       -- personal adhkar/duas (built-in content ships with the app)
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  category text not null default 'personal',
  text_ar text not null,
  target int,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.dhikr_counts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  dhikr_key text not null,       -- builtin:<id> | custom:<uuid>
  log_date date not null,
  count int not null default 0 check (count >= 0),
  target int,
  closed boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  unique (user_id, dhikr_key, log_date)
);

create table if not exists public.quran_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  riwaya text not null check (riwaya in ('hafs','warsh')),
  track text not null check (track in ('wird','hifz','review','tadabbur')),
  title text not null,
  status text not null default 'active',
  data jsonb not null default '{}'::jsonb      -- direction, range, practice days, segments[{from_date, base_index, unit, n | target_date}]
);

create table if not exists public.quran_progress (    -- confirmed completions (not mere page opens)
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  plan_id uuid not null references public.quran_plans(id) on delete cascade,
  log_date date not null,
  from_index int not null, to_index int not null,   -- positions in the plan sequence [from, to)
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.quran_positions (   -- "where I stopped" per plan (or free reading per riwaya)
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  scope_key text not null,       -- plan:<uuid> | free:hafs | free:warsh
  riwaya text not null check (riwaya in ('hafs','warsh')),
  surah int not null, ayah int not null, page int not null,
  data jsonb not null default '{}'::jsonb,
  unique (user_id, scope_key)
);

create table if not exists public.tadabbur_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  riwaya text not null, surah int not null, ayah int not null,
  body text not null,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.sadaqat (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  log_date date not null,
  data jsonb not null default '{}'::jsonb
);

-- Hamasat (private by default)
create table if not exists public.moods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  log_date date not null,
  feelings text[] not null default '{}',
  energy int check (energy between 1 and 5),
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  entry_at timestamptz not null default now(),
  kind text not null default 'journal',      -- journal | gratitude | whisper | reflection | free
  body text,
  tags text[] not null default '{}',
  data jsonb not null default '{}'::jsonb
);

-- Health
create table if not exists public.health_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  log_date date not null,
  kind text not null,            -- water | sleep | symptom | drink | workout | weight | care
  value numeric,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.medications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  name text not null,
  dose_as_prescribed text,       -- free text exactly as the professional prescribed; app never suggests doses
  times text[] not null default '{}',
  active boolean not null default true,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.med_doses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  medication_id uuid not null references public.medications(id) on delete cascade,
  log_date date not null, slot text not null,
  taken boolean not null default true,
  data jsonb not null default '{}'::jsonb,
  unique (user_id, medication_id, log_date, slot)
);

create table if not exists public.cycle_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  log_date date not null,
  flow text,                     -- period | spotting | none
  data jsonb not null default '{}'::jsonb,     -- symptoms
  unique (user_id, log_date)
);

-- Home
create table if not exists public.recipes (           -- personal recipes (built-in library ships with the app)
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  name text not null, origin text,
  data jsonb not null default '{}'::jsonb      -- ingredients[{name, qty, unit}], servings, minutes, steps, tags
);

create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  plan_date date not null, slot text not null,  -- breakfast | lunch | dinner | snack
  recipe_ref text,               -- builtin:<id> | custom:<uuid>
  servings int,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  name text not null, qty numeric, unit text,
  checked boolean not null default false,
  source text,                   -- manual | meal:<week>
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  name text not null, qty numeric, unit text,
  data jsonb not null default '{}'::jsonb
);

-- Budget
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  tx_date date not null,
  direction text not null check (direction in ('in','out')),
  amount numeric(14,2) not null check (amount >= 0),
  category text, currency text not null default 'DZD',
  bill_id uuid, debt_id uuid,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.bills (             -- planned → due → paid (paid only when confirmed)
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  title text not null,
  kind text not null default 'bill',          -- bill | subscription | installment
  planned_amount numeric(14,2), due_amount numeric(14,2),
  due_date date,
  recurrence jsonb,
  status text not null default 'planned' check (status in ('planned','due','paid')),
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  direction text not null check (direction in ('i_owe','owed_to_me')),
  counterparty text not null,
  principal numeric(14,2) not null,
  due_date date,
  data jsonb not null default '{}'::jsonb      -- remaining is COMPUTED from transactions with debt_id
);

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version int not null default 1, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, last_mutation uuid,
  title text not null, target numeric(14,2) not null,
  data jsonb not null default '{}'::jsonb
);

-- ───────────────────────── triggers, RLS, realtime for every table ─────────────────────────
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','people','paths','path_plans','path_events','items','item_events','captures','attachments',
    'period_notes','prayer_logs','dhikr_items','dhikr_counts','quran_plans','quran_progress','quran_positions',
    'tadabbur_notes','sadaqat','moods','journal_entries','health_logs','medications','med_doses','cycle_days',
    'recipes','meal_plans','shopping_items','pantry_items','transactions','bills','debts','savings_goals']
  loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before insert or update on public.%I for each row execute function public.hamsa_touch()', t, t);
    execute format('create index if not exists %I_sync on public.%I(user_id, updated_at)', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    -- No hard deletes from clients: soft delete only.
    execute format('revoke delete on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ───────────────────────── calendar = view, not copies ─────────────────────────
create or replace view public.agenda_view with (security_invoker = true) as
  select i.id, i.kind, i.domain, i.title, i.person_id, i.path_id, i.current_date_ as date,
         i.start_time, i.end_time, i.priority, i.status, i.recurrence, 'items'::text as source
    from public.items i where i.deleted_at is null
  union all
  select b.id, 'bill', 'budget', b.title, null, null, b.due_date, null, null, 'important', b.status, b.recurrence, 'bills'
    from public.bills b where b.deleted_at is null
  union all
  select d.id, 'debt', 'budget', d.counterparty, null, null, d.due_date, null, null, 'important', 'open', null, 'debts'
    from public.debts d where d.deleted_at is null and d.due_date is not null;

-- Debt remaining computed from actual payments
create or replace view public.debt_balances with (security_invoker = true) as
  select d.id, d.direction, d.counterparty, d.principal,
         d.principal - coalesce(sum(t.amount) filter (where t.deleted_at is null), 0) as remaining
    from public.debts d left join public.transactions t on t.debt_id = d.id
   where d.deleted_at is null
   group by d.id;

-- ───────────────────────── storage bucket for attachments ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "own files read" on storage.objects;
drop policy if exists "own files write" on storage.objects;
drop policy if exists "own files update" on storage.objects;
create policy "own files read" on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files write" on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files update" on storage.objects for update to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
