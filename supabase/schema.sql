-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run

create table if not exists public.contracts (
  id         bigint generated always as identity primary key,
  name       text not null,
  score      integer not null check (score between 0 and 100),
  created_at timestamptz not null default now()
);

create table if not exists public.red_flags (
  id          bigint generated always as identity primary key,
  contract_id bigint not null references public.contracts(id) on delete cascade,
  sev         text not null check (sev in ('high','med','low')),
  title       text not null,
  why         text
);

create table if not exists public.obligations (
  id          bigint generated always as identity primary key,
  contract_id bigint not null references public.contracts(id) on delete cascade,
  date        date not null,
  kind        text not null,
  text        text
);

create index if not exists idx_flags_contract on public.red_flags(contract_id);
create index if not exists idx_obl_contract   on public.obligations(contract_id);

-- Lock the tables. Only the backend (service key) can read or write them.
-- Without policies, the public anon key gets no access at all.
alter table public.contracts   enable row level security;
alter table public.red_flags   enable row level security;
alter table public.obligations enable row level security;
