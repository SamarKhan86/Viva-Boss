create table if not exists public.viva_workspaces (
  owner text primary key check (owner ~ '^[a-f0-9]{64}$'),
  revision uuid not null,
  data jsonb not null
);

alter table public.viva_workspaces enable row level security;
revoke all on table public.viva_workspaces from anon, authenticated;
grant select, insert, update, delete on table public.viva_workspaces to service_role;
