-- Local, rollback-only. No external HTTP or email.
begin;
set local search_path=pg_catalog,court3,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 admin_token text:=gen_random_uuid()::text;
 worker_key text:=gen_random_uuid()::text;
 address text:='director@example.test';
 event_code text;
 response jsonb;
 job jsonb;
 payload jsonb;
begin
 insert into accounts(login,kind,password_hash) values(address,'admin',crypt(gen_random_uuid()::text,gen_salt('bf',4)));
 insert into sessions values(hash(admin_token),address,now()+interval '1 hour');
 event_code:=public.court3_action('createEvent','{"title":"Final","format":"5X5","fee":"25.50","minutes":"12","teamLimit":"2"}',admin_token,'test')->>'event';
 response:=public.court3_action('event',jsonb_build_object('event',event_code),'','test');
 assert response @> '{"fee":25.50,"minutes":12,"remaining":2,"format":"5X5","accepting":true}';
 assert roster_size('{"substitute":false}','1V1')=1;
 assert roster_size('{"substitute":true,"rosterSize":12}','5X5')=12;
 begin
   perform roster_size('{"substitute":true}','1V1');
   raise exception '1V1 accepted an extra player';
 exception when raise_exception then if sqlerrm<>'rosterError' then raise;end if;end;
 update events set closes_on=(now() at time zone 'Asia/Riyadh')::date-1 where code=event_code;
 begin
   perform public.court3_action('event',jsonb_build_object('event',event_code),'','test');
   raise exception 'Expired link accepted';
 exception when raise_exception then if sqlerrm<>'closedEvent' then raise;end if;end;
 insert into mail_sender(key_hash,heartbeat,remaining) values(hash(worker_key),now(),10);
 begin
   perform public.court3_action('deliverResets','{}','','test');
   raise exception 'Unauthenticated worker allowed';
 exception when raise_exception then if sqlerrm<>'denied' then raise;end if;end;
 assert public.court3_action('requestReset','{"login":"unknown@example.test"}','','test')='{}';
 assert public.court3_action('requestReset',jsonb_build_object('login',address,'lang','ar'),'','test')='{}';
 job:=public.court3_action('deliverResets',jsonb_build_object('key',worker_key,'quota',1),'','test')->'jobs'->0;
 assert job->>'address'=address and job->>'lang'='ar';
 perform public.court3_action('deliverResets',jsonb_build_object('key',worker_key,'sent',job->>'ticket'),'','test');
 assert exists(select 1 from reset_mail where sent and token_hash=hash(job->>'token'));
 payload:=jsonb_build_object('token',job->>'token','password',gen_random_uuid()::text);
 assert public.court3_action('resetByEmail',payload,'','test')->>'role'='admin';
 assert public.court3_action('resetByEmail',payload,'','test')->>'error'='badReset';
 assert public.court3_action('dashboard','{}',admin_token,'test')->>'error'='signIn';
end $$;
rollback;
