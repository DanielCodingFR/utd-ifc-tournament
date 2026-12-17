begin;
create table public.ifc_tournament (
 id int primary key check (id=1),
 version bigint not null default 0,
 data jsonb not null default '{"event":{"teams":[],"rounds":[],"open":true,"rev":0},"sessions":{},"attempts":{}}'
);
alter table public.ifc_tournament enable row level security;
revoke all on public.ifc_tournament from public,anon,authenticated;
grant select,update on public.ifc_tournament to service_role;
insert into public.ifc_tournament (id) values (1);
commit;
