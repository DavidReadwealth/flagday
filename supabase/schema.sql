-- Flagday — Supabase schema
-- Run once in Supabase SQL Editor (fresh project) or via `supabase db push`.
-- Requires the pgcrypto extension (gen_random_uuid) — available by default,
-- enabled explicitly here for safety.

create extension if not exists pgcrypto;

-- ─── system_config ──────────────────────────────────────────────────────────
create table if not exists public.system_config (
  key   text primary key,
  value text not null
);

insert into public.system_config (key, value) values
  ('founding_member_seats_sold', '0'),
  ('founding_member_seats_max',  '30'),
  ('founding_member_price_eur',  '69')
on conflict (key) do nothing;

-- ─── profiles ───────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  email              text not null,
  plan               text not null default 'free', -- 'free'|'founding'|'solo'|'team'|'agency'
  plan_expires_at    timestamptz,
  ls_customer_id     text,
  ls_subscription_id text,
  contracts_limit    int not null default 3,
  extractions_limit  int not null default 10,
  seats_limit        int not null default 1,
  created_at         timestamptz default now(),
  updated_at         timestamptz default now()
);
create index if not exists profiles_email_idx on public.profiles (email);

-- ─── organisations ──────────────────────────────────────────────────────────
create table if not exists public.organisations (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid references public.profiles(id) on delete cascade,
  name       text not null,
  created_at timestamptz default now()
);

create table if not exists public.organisation_members (
  org_id     uuid references public.organisations(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  role       text not null default 'member', -- 'owner' | 'member'
  joined_at  timestamptz default now(),
  primary key (org_id, profile_id)
);

-- ─── contracts ──────────────────────────────────────────────────────────────
create table if not exists public.contracts (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid references public.profiles(id) on delete cascade,
  org_id              uuid references public.organisations(id) on delete set null,
  name                text not null,
  vendor              text,
  contract_value      numeric(12,2),
  currency            text default 'EUR',
  renewal_date        date,
  notice_deadline     date,
  notice_period_days  int,
  auto_renewal        boolean default false,
  auto_renewal_clause text,
  raw_text            text,
  file_url            text,
  file_scheduled_delete_at timestamptz, -- set to now() + 90 days on upload
  status              text default 'active', -- 'active'|'expiring_soon'|'expired'|'cancelled'
  created_at          timestamptz default now(),
  updated_at          timestamptz default now()
);
create index if not exists contracts_owner_idx on public.contracts (owner_id, notice_deadline);
create index if not exists contracts_notice_deadline_idx on public.contracts (notice_deadline);
create index if not exists contracts_status_idx on public.contracts (status);

-- ─── monthly_extraction_usage ───────────────────────────────────────────────
create table if not exists public.monthly_extraction_usage (
  profile_id uuid references public.profiles(id) on delete cascade,
  month_key  text not null, -- 'YYYY-MM'
  count      int not null default 0,
  primary key (profile_id, month_key)
);

-- ─── contract_alerts ────────────────────────────────────────────────────────
create table if not exists public.contract_alerts (
  id          uuid primary key default gen_random_uuid(),
  contract_id uuid references public.contracts(id) on delete cascade,
  alert_type  text not null, -- '90_days'|'60_days'|'30_days'|'14_days'|'7_days'|'weekly_digest'
  sent_at     timestamptz default now(),
  recipient   text not null,
  status      text default 'sent' -- 'sent' | 'failed'
);
create index if not exists contract_alerts_contract_idx on public.contract_alerts (contract_id, alert_type);

-- ─── public_analyses (free /analyse tool) ───────────────────────────────────
-- GDPR: stores ONLY the extracted JSON result. Raw PDFs and raw contract
-- text for anonymous users are processed in memory and never persisted.
create table if not exists public.public_analyses (
  id         uuid primary key default gen_random_uuid(),
  session_id text not null,
  ip_hash    text not null,
  result     jsonb,
  created_at timestamptz default now()
);
create index if not exists public_analyses_ip_created_idx on public.public_analyses (ip_hash, created_at);

-- ─── Trigger 1: handle_new_user on auth.users ───────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── Trigger 2: sync_contract_status on contracts ───────────────────────────
create or replace function public.sync_contract_status()
returns trigger
language plpgsql
as $$
begin
  -- Never resurrect a manually cancelled contract.
  if new.status = 'cancelled' then
    return new;
  end if;

  if new.notice_deadline is null then
    new.status := 'active';
  elsif new.notice_deadline < current_date then
    new.status := 'expired';
  elsif new.notice_deadline <= current_date + interval '30 days' then
    new.status := 'expiring_soon';
  else
    new.status := 'active';
  end if;
  return new;
end;
$$;

drop trigger if exists contract_status_sync on public.contracts;
create trigger contract_status_sync
  before update on public.contracts
  for each row execute function public.sync_contract_status();

-- ─── Helper: updated_at ─────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists contracts_set_updated_at on public.contracts;
create trigger contracts_set_updated_at
  before update on public.contracts
  for each row execute function public.set_updated_at();

-- ─── Guard: clients may never escalate their own plan ───────────────────────
-- Webhook updates come through the service-role key (auth.uid() is null
-- there), so they are unaffected. Any authenticated client-side UPDATE that
-- tries to change plan/limits is rejected outright.
create or replace function public.guard_profile_plan()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    if new.plan is distinct from old.plan
       or new.contracts_limit is distinct from old.contracts_limit
       or new.extractions_limit is distinct from old.extractions_limit
       or new.seats_limit is distinct from old.seats_limit
       or new.ls_customer_id is distinct from old.ls_customer_id
       or new.ls_subscription_id is distinct from old.ls_subscription_id then
      raise exception 'Plan changes are managed by billing webhooks only';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_plan on public.profiles;
create trigger profiles_guard_plan
  before update on public.profiles
  for each row execute function public.guard_profile_plan();

-- ─── Atomic Founding Member seat claim (called by the LS webhook) ───────────
create or replace function public.increment_founding_seats()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_rows int;
begin
  update public.system_config
     set value = (value::int + 1)::text
   where key = 'founding_member_seats_sold'
     and value::int < (select value::int from public.system_config
                        where key = 'founding_member_seats_max');
  get diagnostics updated_rows = row_count;
  return updated_rows > 0;
end;
$$;

-- ─── Row Level Security ─────────────────────────────────────────────────────
alter table public.system_config          enable row level security;
alter table public.profiles               enable row level security;
alter table public.organisations          enable row level security;
alter table public.organisation_members   enable row level security;
alter table public.contracts              enable row level security;
alter table public.monthly_extraction_usage enable row level security;
alter table public.contract_alerts        enable row level security;
alter table public.public_analyses        enable row level security;

-- system_config: readable by authenticated users only; writable only via
-- the service role / security-definer functions (no client write policies).
-- The public pricing page reads the seat counter server-side with the
-- service-role key and passes it to PricingTable as a prop.
drop policy if exists "system_config_select" on public.system_config;
create policy "system_config_select" on public.system_config
  for select to authenticated using (true);

-- profiles: own row only
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using (id = auth.uid());

-- organisations: owner only
drop policy if exists "organisations_select_owner" on public.organisations;
create policy "organisations_select_owner" on public.organisations
  for select to authenticated using (owner_id = auth.uid());

drop policy if exists "organisations_insert_owner" on public.organisations;
create policy "organisations_insert_owner" on public.organisations
  for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists "organisations_update_owner" on public.organisations;
create policy "organisations_update_owner" on public.organisations
  for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "organisations_delete_owner" on public.organisations;
create policy "organisations_delete_owner" on public.organisations
  for delete to authenticated using (owner_id = auth.uid());

-- organisation_members: own membership, or org owner manages members
drop policy if exists "org_members_select" on public.organisation_members;
create policy "org_members_select" on public.organisation_members
  for select to authenticated using (
    profile_id = auth.uid()
    or exists (select 1 from public.organisations o
                where o.id = org_id and o.owner_id = auth.uid())
  );

drop policy if exists "org_members_insert_owner" on public.organisation_members;
create policy "org_members_insert_owner" on public.organisation_members
  for insert to authenticated with check (
    exists (select 1 from public.organisations o
             where o.id = org_id and o.owner_id = auth.uid())
  );

drop policy if exists "org_members_update" on public.organisation_members;
create policy "org_members_update" on public.organisation_members
  for update to authenticated
  using (
    profile_id = auth.uid()
    or exists (select 1 from public.organisations o
                where o.id = org_id and o.owner_id = auth.uid())
  )
  with check (
    profile_id = auth.uid()
    or exists (select 1 from public.organisations o
                where o.id = org_id and o.owner_id = auth.uid())
  );

drop policy if exists "org_members_delete" on public.organisation_members;
create policy "org_members_delete" on public.organisation_members
  for delete to authenticated using (
    profile_id = auth.uid()
    or exists (select 1 from public.organisations o
                where o.id = org_id and o.owner_id = auth.uid())
  );

-- contracts: owner only (org_id is ownership metadata for future Team sharing)
drop policy if exists "contracts_select_own" on public.contracts;
create policy "contracts_select_own" on public.contracts
  for select to authenticated using (owner_id = auth.uid());

drop policy if exists "contracts_insert_own" on public.contracts;
create policy "contracts_insert_own" on public.contracts
  for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists "contracts_update_own" on public.contracts;
create policy "contracts_update_own" on public.contracts
  for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "contracts_delete_own" on public.contracts;
create policy "contracts_delete_own" on public.contracts
  for delete to authenticated using (owner_id = auth.uid());

-- monthly_extraction_usage: own rows
drop policy if exists "usage_select_own" on public.monthly_extraction_usage;
create policy "usage_select_own" on public.monthly_extraction_usage
  for select to authenticated using (profile_id = auth.uid());

drop policy if exists "usage_insert_own" on public.monthly_extraction_usage;
create policy "usage_insert_own" on public.monthly_extraction_usage
  for insert to authenticated with check (profile_id = auth.uid());

drop policy if exists "usage_update_own" on public.monthly_extraction_usage;
create policy "usage_update_own" on public.monthly_extraction_usage
  for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- contract_alerts: readable by the contract owner; written by cron/service role
drop policy if exists "alerts_select_contract_owner" on public.contract_alerts;
create policy "alerts_select_contract_owner" on public.contract_alerts
  for select to authenticated using (
    exists (select 1 from public.contracts c
             where c.id = contract_id and c.owner_id = auth.uid())
  );

-- public_analyses: anyone may INSERT (anon free tool), nobody may SELECT via
-- the API (service role only). No SELECT policy = denied.
drop policy if exists "public_analyses_insert_anon" on public.public_analyses;
create policy "public_analyses_insert_anon" on public.public_analyses
  for insert to anon, authenticated with check (true);

-- ─── Storage: private contracts bucket (per-user folders: <uid>/file.pdf) ───
insert into storage.buckets (id, name, public)
values ('contracts', 'contracts', false)
on conflict (id) do nothing;

drop policy if exists "contracts_storage_select_own" on storage.objects;
create policy "contracts_storage_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'contracts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "contracts_storage_insert_own" on storage.objects;
create policy "contracts_storage_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'contracts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "contracts_storage_update_own" on storage.objects;
create policy "contracts_storage_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'contracts' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'contracts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "contracts_storage_delete_own" on storage.objects;
create policy "contracts_storage_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'contracts' and (storage.foldername(name))[1] = auth.uid()::text);
