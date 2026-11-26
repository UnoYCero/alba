-- Additive change for the Orbita platform project only.
begin;

create table orbita.sales_learning_evidence (
 tenant_id uuid not null references orbita.tenants(id),
 channel_id uuid not null references orbita.channels(id),
 sender text not null check(sender ~ '^h1_[a-f0-9]{64}$'),
 strategy text not null check(strategy in ('registration_start','registration_field','quantity')),
 observed_at timestamptz not null,
 recovered_at timestamptz,
 primary key(channel_id,sender,strategy)
);
create index orbita_sales_learning_recent on orbita.sales_learning_evidence(tenant_id,observed_at);
alter table orbita.sales_learning_evidence enable row level security;
revoke all on orbita.sales_learning_evidence from public,anon,authenticated;
grant select,insert,update,delete on orbita.sales_learning_evidence to service_role;

create function public.orbita_sales_learning_signal(p_message_id uuid,p_owner uuid,p_strategy text,p_recovered boolean) returns void
language plpgsql security invoker set search_path='' as $$
declare m orbita.messages;
begin
 perform public.orbita_require_lease(p_message_id,p_owner);
 if p_strategy is null or p_strategy not in ('registration_start','registration_field','quantity') or p_recovered is null then
  raise exception 'INVALID_LEARNING_SIGNAL';
 end if;
 select * into m from orbita.messages where id=p_message_id;
 if p_recovered then
  update orbita.sales_learning_evidence set recovered_at=m.created_at
   where channel_id=m.channel_id and sender=m.sender and strategy=p_strategy
   and recovered_at is null and observed_at<=m.created_at and observed_at>=now()-interval '30 days';
 else
  insert into orbita.sales_learning_evidence(tenant_id,channel_id,sender,strategy,observed_at)
   values(m.tenant_id,m.channel_id,m.sender,p_strategy,m.created_at)
  on conflict(channel_id,sender,strategy) do update
   set observed_at=excluded.observed_at,recovered_at=null
   where sales_learning_evidence.observed_at<excluded.observed_at;
  delete from orbita.sales_learning_evidence
   where tenant_id=m.tenant_id and observed_at<now()-interval '30 days';
 end if;
end $$;

create function public.orbita_sales_learning_hints(p_message_id uuid,p_owner uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare current_tenant uuid;
begin
 perform public.orbita_require_lease(p_message_id,p_owner);
 select tenant_id into current_tenant from orbita.messages where id=p_message_id;
 return coalesce((
  select jsonb_agg(strategy order by strategy) from (
   select strategy from orbita.sales_learning_evidence
    where tenant_id=current_tenant and observed_at>=now()-interval '30 days'
    group by strategy
    having count(distinct sender) filter(where recovered_at is not null)>=3
       and count(distinct sender) filter(where recovered_at is not null)*4>=count(distinct sender)*3
   ) proven
 ),'[]'::jsonb);
end $$;

revoke all on function public.orbita_sales_learning_signal(uuid,uuid,text,boolean),public.orbita_sales_learning_hints(uuid,uuid) from public,anon,authenticated;
grant execute on function public.orbita_sales_learning_signal(uuid,uuid,text,boolean),public.orbita_sales_learning_hints(uuid,uuid) to service_role;
commit;
