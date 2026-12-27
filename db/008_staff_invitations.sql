-- Queue staff invitations atomically with user creation. No setup secret is
-- stored in the queue or returned to the admin once the sender is upgraded. Captain handoffs stay private.
begin;
set local search_path=pg_catalog,court3,extensions;
alter table reset_mail add column is_setup boolean not null default false;
alter table mail_sender add column supports_setup boolean not null default false;

-- Issuing a queued email changes only the hash, not the editable account.
-- Keep an open admin form valid across this background update.
create or replace function court3.advance_revision() returns trigger language plpgsql
set search_path=pg_catalog as $$
begin
 if tg_table_name='accounts' then
   if old.setup_hash is distinct from new.setup_hash and
       (to_jsonb(old)-'setup_hash')=(to_jsonb(new)-'setup_hash') then return new;end if;
 end if;
 new.revision:=old.revision+1;
 return new;
end $$;

create or replace function court3.mail_worker(p jsonb) returns jsonb language plpgsql
set search_path=pg_catalog,court3,extensions as $$
declare
 job record;
 batch jsonb:='[]';
 secret text;
 ticket_id uuid;
 quota int;
 can_setup boolean:=coalesce(p->'setup'='true'::jsonb,false);
begin
 if not exists(select 1 from mail_sender where key_hash=hash(p->>'key')) then raise exception 'denied';end if;
 if p?'sent' then
   update reset_mail set sent=true where ticket=(p->>'sent')::uuid;
   return '{}';
 end if;
 quota:=greatest(0,least(10,(p->>'quota')::int));
 update mail_sender set heartbeat=now(),remaining=quota,supports_setup=supports_setup or can_setup where singleton;
 delete from reset_mail where requested<=now()-case when is_setup then interval '48 hours' else interval '30 minutes' end;
 for job in
   select m.account_id,m.address,m.lang,a.team,m.is_setup,a.expires
   from accounts a join reset_mail m on m.account_id=a.user_id
   left join teams t on t.ref=a.team
   where not m.sent and m.attempts<3 and (m.claimed is null or m.claimed<now()-interval '3 minutes')
    and a.enabled and m.address=lower(trim(coalesce(t.details->>'p1email',a.login)))
    and case when m.is_setup then can_setup and a.team is null and a.password_hash is null
            and a.setup_hash is not null and a.expires>now()
        else m.requested>now()-interval '12 minutes' and a.password_hash is not null end
   order by m.is_setup,m.requested limit quota for update of a,m skip locked
 loop
   secret:=encode(gen_random_bytes(32),'hex');ticket_id:=gen_random_uuid();
   if job.is_setup then
     update accounts set setup_hash=hash(secret) where user_id=job.account_id;
   end if;
   update reset_mail set token_hash=case when not job.is_setup then hash(secret) end,
     claimed=now(),ticket=ticket_id,attempts=attempts+1 where account_id=job.account_id;
   batch:=batch||jsonb_build_object('ticket',ticket_id,'token',secret,'address',job.address,
     'team',job.team,'lang',job.lang,'setup',job.is_setup,'expires',job.expires);
 end loop;
 return jsonb_build_object('jobs',batch);
end $$;

create or replace function public.court3_action(op text,p jsonb,session_id text,client_id text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,court3 as $$
declare
 result jsonb;
 recipient accounts;
 delivery jsonb;
begin
 if op='requestReset' then return request_mail(p);end if;
 if op='resetByEmail' then return use_mail_link(p);end if;
 if op='deliverResets' then return mail_worker(p);end if;
 -- The existing action authenticates the admin, validates role changes and
 -- invalidates the previous link before we enqueue its replacement.
 result:=court3.court3_action(op,p,session_id,client_id);
 if op in ('invite','editUser') and result->>'invite' is not null then
   select * into strict recipient from accounts where setup_hash=hash(result->>'invite');
   -- Resending must update the same pending account the admin reviewed.
   -- A stale address would otherwise create a new user through the upsert.
   if op='invite' and p?'userId' and (recipient.user_id is distinct from (p->>'userId')::uuid
     or recipient.revision is distinct from (p->>'revision')::integer+1) then
     raise exception 'conflict';
   end if;
   -- Keep the private handoff available until the paired script has
   -- advertised support for setup messages once.
   if recipient.team is not null or not exists(select from mail_sender where supports_setup) then
     return result;
   end if;
   if recipient.login !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z0-9-]+$' then raise exception 'invalid';end if;
   insert into reset_mail(account_id,address,lang,is_setup) values(recipient.user_id,recipient.login,
      case when p->>'lang'='ar' then 'ar' else 'en' end,true)
     on conflict(account_id) do update set requested=now(),lang=excluded.lang,address=excluded.address,
       is_setup=true,attempts=0,claimed=null,sent=false,ticket=null,token_hash=null;
   return jsonb_build_object('setupEmail',recipient.login);
 elsif op='dashboard' and result->>'role'='admin' then
   select jsonb_object_agg(a.user_id,case
     when a.expires<=now() then 'setupExpired'
     when m.sent then 'setupSent'
     when m.attempts>=3 and m.claimed<=now()-interval '3 minutes' then 'setupFailed'
     when not exists(select from mail_sender where supports_setup and remaining>0
       and heartbeat>now()-interval '8 minutes') then 'setupDelayed'
     else 'setupQueued' end)
   into delivery from accounts a left join reset_mail m on a.user_id=m.account_id and m.is_setup
   where a.enabled and a.team is null and a.password_hash is null and
     (m.account_id is not null or a.expires<=now());
   return result||jsonb_build_object('setupDelivery',coalesce(delivery,'{}'),
     'setupReady',exists(select from mail_sender where supports_setup));
 end if;
 return result;
end $$;
revoke all on function court3.mail_worker(jsonb),court3.advance_revision() from public,anon,authenticated;
revoke all on function public.court3_action(text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.court3_action(text,jsonb,text,text) to service_role;
commit;
