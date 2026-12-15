begin;
create schema if not exists nordlink_private;
revoke all on schema nordlink_private from public, anon, authenticated;
create table if not exists nordlink_private.reports (
  created timestamptz not null default clock_timestamp(),
  provider text not null, municipality text not null, issue text not null,
  browser text, network text, spike boolean not null
);
create index if not exists nl_report_time on nordlink_private.reports(created);
create table if not exists nordlink_private.totals (
  bucket timestamptz not null, provider text not null, n integer not null,
  primary key (bucket,provider)
);
alter table nordlink_private.reports enable row level security;
alter table nordlink_private.totals enable row level security;
revoke all on nordlink_private.reports, nordlink_private.totals from public, anon, authenticated;

create or replace function public.nordlink_reports(p_secret text, p_report jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t timestamptz;
  p text := p_report->>'provider';
  m text := p_report->>'municipality';
  b text := p_report->>'browser';
  net text := p_report->>'network';
  recent integer;
  normal numeric;
begin
  if not exists (select 1 from nordlink_private.config where
     secret_hash = encode(sha256(convert_to(p_secret,'UTF8')), 'hex')) then
    raise insufficient_privilege;
  end if;
  if p_report is not null then
    -- Serialize only writes. Lock before reading, so concurrent duplicates see the first commit.
    perform pg_advisory_xact_lock(4261671101);
    t := clock_timestamp();
    if exists (select from nordlink_private.reports where browser=b and provider=p
       and created > t - interval '30 minutes') then
      return '{"error":"duplicate"}'::jsonb;
    end if;
    if (select count(*) from nordlink_private.reports where browser=b
          and created > t - interval '30 minutes') >= 3
       or (select count(*) from nordlink_private.reports where network in (net, p_report->>'previous')
          and created > t - interval '15 minutes') >= 12 then
      return '{"error":"limit"}'::jsonb;
    end if;
    select count(*)+1 into recent from nordlink_private.reports
      where provider=p and municipality=m and created > t - interval '15 minutes';
    -- Compare to previous days at the same hour. Only provider totals survive seven days.
    select avg(coalesce(h.n,0))/4 into normal
      from generate_series(1,28) as d(i)
      left join nordlink_private.totals h on h.provider=p and
        h.bucket=date_trunc('hour',t,'UTC')-d.i * interval '24 hours';
    insert into nordlink_private.reports(created,provider,municipality,issue,browser,network,spike)
      values(t,p,m,p_report->>'issue',b,net,recent>=5 and recent>=3*normal);
    insert into nordlink_private.totals as h(bucket,provider,n)
      values(date_trunc('hour',t,'UTC'),p,1)
      on conflict (bucket,provider) do update set n=h.n+1;
  else
    t := clock_timestamp();
  end if;
  return (
    with day as (
      select provider, municipality, created, spike from nordlink_private.reports
        where created > t - interval '24 hours' and created <= t
    ), groups as (
      select provider, municipality, count(*) as count,
        bool_or(spike and created > t - interval '30 minutes') as possible
        from day group by provider,municipality
    ), hours as (
      select floor(extract(epoch from (t-created))/3600)::int as age,count(*) as n
        from day group by 1
    )
    select jsonb_build_object('available',true,
      'reports',coalesce((select jsonb_agg(g order by g.count desc,g.provider,g.municipality)
        from groups g),'[]'::jsonb),
      'hours',(select jsonb_agg(coalesce(n,0) order by i desc)
        from generate_series(0,23) s(i) left join hours on i=age))
  );
end;
$$;
revoke all on function public.nordlink_reports(text,jsonb) from public,authenticated;
grant execute on function public.nordlink_reports(text,jsonb) to anon;

-- Five-minute margin keeps the maximum lifetimes within each bound.
select cron.schedule('nordlink-retention','*/5 * * * *',$job$
  update nordlink_private.reports set browser=null, network=null
    where browser is not null and created <= now()-interval '23 hours 55 minutes';
  delete from nordlink_private.reports where created <= now()-interval '6 days 23 hours 55 minutes';
  delete from nordlink_private.totals where bucket <= now()-interval '89 days 23 hours 55 minutes';
$job$);
commit;
