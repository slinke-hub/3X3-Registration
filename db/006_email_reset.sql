-- Apply once after 005_tournaments.sql. Pair only the SHA-256 fingerprint
-- printed by the owner's private Apps Script. No plaintext tokens are stored.
begin;
set local search_path=court3,pg_catalog,extensions;
create table mail_sender (
 singleton boolean primary key default true check(singleton),
 key_hash bytea not null check(octet_length(key_hash)=32),
 heartbeat timestamptz, remaining integer
);
create table reset_mail (
 account_id uuid primary key references accounts(user_id) on delete cascade,
 address text not null, lang text not null, requested timestamptz not null default now(),
 attempts integer not null default 0, claimed timestamptz, sent boolean not null default false,
 ticket uuid, token_hash bytea unique
);
revoke all on mail_sender,reset_mail from public,anon,authenticated;

create function court3.discard_mail() returns trigger language plpgsql set search_path=pg_catalog,court3 as $$
begin
 if tg_table_name='teams' then
   if old.details->>'p1email' is distinct from new.details->>'p1email' then
    delete from reset_mail where account_id=(select user_id from accounts where team=new.ref);
   end if;
 elsif old.password_hash is distinct from new.password_hash or old.login<>new.login or old.kind<>new.kind or not new.enabled then
   delete from reset_mail where account_id=new.user_id;
 end if;
 return new;
end $$;
create trigger discard_account_mail after update on accounts for each row execute function discard_mail();
create trigger discard_team_mail after update on teams for each row execute function discard_mail();

create function court3.request_mail(p jsonb) returns jsonb language plpgsql
set search_path=pg_catalog,court3 as $$
declare
 identifier text:=lower(trim(p->>'login'));
 recipient record;
 requests int;
begin
 if not exists(select 1 from mail_sender where heartbeat>now()-interval '8 minutes' and remaining>0)
    then return '{"error":"mailOffline"}';end if;
 if length(identifier) between 1 and 180 then
  for recipient in
   select a.user_id,lower(trim(coalesce(t.details->>'p1email',a.login))) destination
   from accounts a left join teams t on t.ref=a.team
   where a.enabled and a.password_hash is not null and
     (a.login=identifier or lower(trim(t.details->>'p1email'))=identifier)
   order by (a.login=identifier) desc,a.user_id limit 5
  loop
   if recipient.destination !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z0-9-]+$' then continue;end if;
   insert into limits values(hash('mail:'||recipient.user_id),1,now()+interval '1 hour')
    on conflict(bucket) do update set attempts=case when limits.expires<=now() then 1 else limits.attempts+1 end,
    expires=case when limits.expires<=now() then excluded.expires else limits.expires end
    returning attempts into requests;
   if requests<=4 then
    insert into reset_mail(account_id,address,lang) values(recipient.user_id,recipient.destination,
      case when p->>'lang'='ar' then 'ar' else 'en' end)
     on conflict(account_id) do update set requested=now(),lang=excluded.lang,address=excluded.address,
      attempts=0,claimed=null,sent=false,ticket=null,token_hash=null
      where reset_mail.requested<now()-interval '90 seconds';
   end if;
  end loop;
 end if;
 -- Same result for unknown, rate-limited and eligible addresses.
 return '{}';
end $$;

create function court3.mail_worker(p jsonb) returns jsonb language plpgsql
set search_path=pg_catalog,court3,extensions as $$
declare
 job record;
 batch jsonb:='[]';
 secret text;
 ticket_id uuid;
 quota int;
begin
 if not exists(select 1 from mail_sender where key_hash=hash(p->>'key')) then raise exception 'denied';end if;
 if p?'sent' then
   update reset_mail set sent=true where ticket=(p->>'sent')::uuid;
   return '{}';
 end if;
 quota:=greatest(0,least(10,(p->>'quota')::int));
 update mail_sender set heartbeat=now(),remaining=quota;
 delete from reset_mail where requested<now()-interval '30 minutes';
 for job in
   select m.account_id,m.address,m.lang,a.team from reset_mail m join accounts a on a.user_id=m.account_id
   left join teams t on t.ref=a.team
   where not m.sent and m.attempts<3 and (m.claimed is null or m.claimed<now()-interval '3 minutes')
    and m.requested>now()-interval '12 minutes' and a.enabled and a.password_hash is not null
    and m.address=lower(trim(coalesce(t.details->>'p1email',a.login)))
   order by m.requested limit quota for update of m skip locked
 loop
   secret:=encode(gen_random_bytes(32),'hex');ticket_id:=gen_random_uuid();
   update reset_mail set token_hash=hash(secret),claimed=now(),ticket=ticket_id,attempts=attempts+1
     where account_id=job.account_id;
   batch:=batch||jsonb_build_object('ticket',ticket_id,'token',secret,'address',job.address,'team',job.team,'lang',job.lang);
 end loop;
 return jsonb_build_object('jobs',batch);
end $$;

create function court3.use_mail_link(p jsonb) returns jsonb language plpgsql
set search_path=pg_catalog,court3,extensions as $$
declare
 u accounts;
 digest_token bytea:=hash(p->>'token');
 new_pw text:=p->>'password';
 secret text;
begin
 if coalesce(p->>'token','') !~ '^[a-f0-9]{64}$' then return '{"error":"badReset"}';end if;
 select a.* into u from accounts a join reset_mail m on m.account_id=a.user_id
   where m.token_hash=digest_token and a.enabled and a.password_hash is not null for update of a;
 if not found then return '{"error":"badReset"}';end if;
 perform 1 from reset_mail m where account_id=u.user_id and token_hash=digest_token
  and requested>now()-interval '30 minutes' and m.address=lower(trim(coalesce(
    (select details->>'p1email' from teams where ref=u.team),u.login))) for update;
 if not found then return '{"error":"badReset"}';end if;
 if coalesce(length(new_pw),0) not between 10 and 72 or octet_length(new_pw)>72 then return '{"error":"passwordRule"}';end if;
 if crypt(new_pw,u.password_hash)=u.password_hash then return '{"error":"samePassword"}';end if;
 update accounts set password_hash=crypt(new_pw,gen_salt('bf',11)) where user_id=u.user_id;
 delete from sessions where account=u.login;
 secret:=encode(gen_random_bytes(32),'hex');
 insert into sessions values(hash(secret),u.login,now()+interval '12 hours');
 return jsonb_build_object('session',secret,'ref',u.team,'role',u.kind);
end $$;
revoke all on function court3.discard_mail(),court3.request_mail(jsonb),court3.mail_worker(jsonb),
 court3.use_mail_link(jsonb) from public,anon,authenticated;

alter function public.court3_action(text,jsonb,text,text) set schema court3;
revoke all on function court3.court3_action(text,jsonb,text,text) from public,anon,authenticated,service_role;
create function public.court3_action(op text,p jsonb,session_id text,client_id text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,court3 as $$
begin
 if op='requestReset' then return request_mail(p);end if;
 if op='resetByEmail' then return use_mail_link(p);end if;
 if op='deliverResets' then return mail_worker(p);end if;
 return court3.court3_action(op,p,session_id,client_id);
end $$;
revoke all on function public.court3_action(text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.court3_action(text,jsonb,text,text) to service_role;
notify pgrst,'reload schema';
commit;
