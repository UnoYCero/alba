begin;

alter table orbita.channels add column if not exists preview_only boolean not null default false;
alter table orbita.channels drop constraint if exists orbita_preview_cannot_send;
alter table orbita.channels add constraint orbita_preview_cannot_send
  check (not preview_only or (mode = 'production' and not enabled));

alter table orbita.messages drop constraint if exists messages_delivery_check;
alter table orbita.messages add constraint messages_delivery_check
  check (delivery in ('pending','sending','accepted','sent','delivered','read','rejected','unknown','expired','preview'));

create or replace function public.orbita_prepare_sankalpa_preview(p_channel uuid,p_credentials text)
returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
  update orbita.channels
  set preview_only=true,credentials_ready=true,credentials=p_credentials,
      credential_revision=credential_revision+1,last_error=null
  where id=p_channel and tenant_id='53eefea1-ce35-4449-8d93-3ba510577b15'
    and waba_id='104960159087838' and phone_number_id='108422955403864'
    and mode='production' and not enabled and lease_owner is null;
  if not found then raise exception 'PREVIEW_CHANNEL_INVALID'; end if;
  return jsonb_build_object('id',p_channel,'enabled',false,'previewOnly',true);
end $$;

create or replace function public.orbita_ingest_preview(p_app_id text,p_events jsonb)
returns jsonb
language plpgsql security invoker set search_path='' as $$
declare event jsonb; channel orbita.channels; inserted integer; added integer:=0;
begin
  if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events)>1000 then
    raise exception 'INVALID_EVENTS';
  end if;
  for event in select value from jsonb_array_elements(p_events) loop
    select * into channel from orbita.channels
    where app_id=p_app_id and waba_id=event->>'wabaId' and phone_number_id=event->>'phoneNumberId'
      and preview_only and credentials_ready and not enabled
    for share;
    if not found then continue; end if;
    if event->>'kind'='inbound' then
      insert into orbita.messages(tenant_id,channel_id,provider_id,sender,customer_name,body,message_type,received_at,delivery)
      values(channel.tenant_id,channel.id,event->>'id',event->>'from','',event->>'body',
        event->>'type',(event->>'receivedAt')::timestamptz,'preview')
      on conflict(channel_id,provider_id) do nothing;
    elsif event->>'kind'='manual' then
      insert into orbita.manual_messages(channel_id,provider_id,sender,body,message_type,received_at)
      values(channel.id,event->>'id',event->>'from',event->>'body',event->>'type',(event->>'receivedAt')::timestamptz)
      on conflict(channel_id,provider_id) do nothing;
    else
      continue;
    end if;
    get diagnostics inserted=row_count;
    added:=added+inserted;
  end loop;
  return jsonb_build_object('added',added);
end $$;

revoke execute on function public.orbita_prepare_sankalpa_preview(uuid,text) from public,anon,authenticated;
revoke execute on function public.orbita_ingest_preview(text,jsonb) from public,anon,authenticated;
grant execute on function public.orbita_prepare_sankalpa_preview(uuid,text) to service_role;
grant execute on function public.orbita_ingest_preview(text,jsonb) to service_role;

create or replace function public.orbita_preview_channel_id(p_tenant_id uuid) returns uuid
language sql security invoker set search_path='' as $$
  select id from orbita.channels where tenant_id=p_tenant_id and preview_only
    and waba_id='104960159087838' and phone_number_id='108422955403864'
  limit 1;
$$;
revoke execute on function public.orbita_preview_channel_id(uuid) from public,anon,authenticated;
grant execute on function public.orbita_preview_channel_id(uuid) to service_role;

create or replace function public.orbita_commerce_inbox(p_tenant_id uuid) returns jsonb
language sql security invoker set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(r)),'[]') from (
    select latest.*,coalesce(v.held,false) held,
      not coalesce(v.held,false) and latest.delivery in ('preview','expired','pending','rejected') and not exists (
        select 1 from orbita.manual_messages m where m.channel_id=latest.channel_id
          and m.sender=latest.sender and m.received_at>=latest.received_at
      ) awaiting_reply
    from (
      select distinct on(m.channel_id,m.sender) m.id,m.channel_id,m.sender,m.provider_id,
        m.body,m.needs_human,m.delivery,m.received_at,ch.phone_number_id
      from orbita.messages m join orbita.channels ch on ch.id=m.channel_id
      where m.tenant_id=p_tenant_id
      order by m.channel_id,m.sender,m.received_at desc,m.id desc
    ) latest left join orbita.conversations v on v.channel_id=latest.channel_id and v.sender=latest.sender
    order by latest.needs_human desc,latest.received_at desc limit 100
  ) r;
$$;

commit;
