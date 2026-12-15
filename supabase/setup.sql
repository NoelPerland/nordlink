create extension if not exists pg_cron;
create schema if not exists nordlink_private;
revoke all on schema nordlink_private from public, anon, authenticated;
create table if not exists nordlink_private.config(secret_hash text primary key);
alter table nordlink_private.config enable row level security;
revoke all on nordlink_private.config from public,anon,authenticated;
