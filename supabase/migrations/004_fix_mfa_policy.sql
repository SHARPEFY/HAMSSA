-- همسة لذاتي — 004: fix "permission denied for table mfa_factors"
-- The 2-step-verification rule must read auth.mfa_factors, which normal users cannot read directly.
-- A small SECURITY DEFINER function answers only "which assurance levels are allowed for ME".
-- Run once in Supabase → SQL Editor. Safe to run twice.

create or replace function public.allowed_aal()
returns text[]
language sql stable security definer
set search_path = ''
as $$
  select case when exists (
    select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'
  ) then array['aal2'] else array['aal1', 'aal2'] end
$$;
revoke all on function public.allowed_aal() from public, anon;
grant execute on function public.allowed_aal() to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','people','paths','path_plans','path_events','items','item_events','captures','attachments',
    'period_notes','prayer_logs','dhikr_items','dhikr_counts','quran_plans','quran_progress','quran_positions',
    'tadabbur_notes','sadaqat','moods','journal_entries','health_logs','medications','med_doses','cycle_days',
    'recipes','meal_plans','shopping_items','pantry_items','transactions','bills','debts','savings_goals','user_keys',
    'push_subscriptions','push_jobs']
  loop
    execute format('drop policy if exists mfa_required on public.%I', t);
    execute format($p$create policy mfa_required on public.%I as restrictive to authenticated
      using (array[(select auth.jwt()->>'aal')] <@ (select public.allowed_aal()))$p$, t);
  end loop;
end $$;
