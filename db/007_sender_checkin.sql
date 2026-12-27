-- Scope the scheduled check-in to the paired row for APIs enforcing safe updates.
begin;
create or replace function court3.mail_worker(p jsonb) returns jsonb language plpgsql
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
 update mail_sender set heartbeat=now(),remaining=quota where singleton;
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
revoke all on function court3.mail_worker(jsonb) from public,anon,authenticated;
commit;
