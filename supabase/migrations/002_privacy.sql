-- همسة لذاتي — 002: end-to-end encryption keys + account deletion
-- Run once in Supabase → SQL Editor (after 001). Safe to run twice.

-- Wrapped (encrypted) data keys. The server never sees the password, the recovery key, or the data key itself.
create table if not exists public.user_keys (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  kdf jsonb not null,
  salt_pw text not null, iv_pw text not null, wrapped_pw text not null,
  salt_rk text not null, iv_rk text not null, wrapped_rk text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.user_keys enable row level security;
drop policy if exists own_keys on public.user_keys;
create policy own_keys on public.user_keys for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke delete on public.user_keys from anon, authenticated;
grant select, insert, update on public.user_keys to authenticated;

-- "Delete my account": removes the auth user; every table cascades (on delete cascade).
-- Files are removed by the app through the Storage API just before calling this.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Allow users to delete their own files (needed for account deletion).
drop policy if exists "own files delete" on storage.objects;
create policy "own files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
