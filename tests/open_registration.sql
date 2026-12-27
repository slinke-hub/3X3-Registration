-- Rollback only. Public discovery, QR access and final submission agree.
begin;
set local search_path=pg_catalog,court3,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 actor text:=gen_random_uuid()::text;
 address text:='switches@example.invalid';
 code_a text;
 code_b text;
 response jsonb;
 config jsonb;
 day date:=(now() at time zone 'Asia/Riyadh')::date;
begin
 update events set active=false;
 insert into accounts(login,kind) values(address,'admin');
 insert into sessions values(hash(actor),address,now()+interval '1 hour');
 assert public.court3_action('openEvents','{}','','')='{"events":[]}'::jsonb;
 code_a:=public.court3_action('createEvent','{"title":"A","enabledCategories":["4","1","4"]}',actor,'')->>'event';
 code_b:=public.court3_action('createEvent','{"title":"B","active":false}',actor,'')->>'event';
 insert into events(title,opens_on) values('Later',day+1);
 insert into events(title,closes_on) values('Past',day-1);
 insert into events(title,enabled_categories) values('None','[]');
 response:=public.court3_action('openEvents','{}','','')->'events';
 assert jsonb_array_length(response)=1 and response->0->>'code'=code_a;
 assert response->0->'enabled_categories'='["1","4"]'::jsonb;
 begin
   perform public.court3_action('event',jsonb_build_object('event',code_b),'','');
   raise exception 'Closed QR accepted';
 exception when raise_exception then if sqlerrm<>'closedEvent' then raise;end if;end;
 begin
   perform register(jsonb_build_object('requestId',gen_random_uuid(),'event',code_a,'details','{"category":"2"}'::jsonb));
   raise exception 'Disabled category accepted';
 exception when raise_exception then if sqlerrm<>'conflict' then raise;end if;end;
 update events set active=true where code=code_b;
 assert jsonb_array_length(public.court3_action('openEvents','{}','','')->'events')=2;
 update events set team_limit=1 where code=code_b;
 insert into teams(ref,event,request_id,roster,details,signup_fee) values('3X3-2026-OP01',code_b,gen_random_uuid(),'[]','{}',0);
 assert jsonb_array_length(public.court3_action('openEvents','{}','','')->'events')=1;
 select jsonb_build_object('event',code,'revision',revision,'title',title,'active',false) into config from events where code=code_a;
 assert public.court3_action('editEvent',config,'','')->>'error'='signIn';
 perform public.court3_action('editEvent',config,actor,'');
 assert public.court3_action('openEvents','{}','','')='{"events":[]}'::jsonb;
 assert (select enabled_categories='["1","4"]'::jsonb from events where code=code_a);
 select config||jsonb_build_object('revision',revision,'active',true,'enabledCategories','[]'::jsonb)
   into config from events where code=code_a;
 begin
   perform public.court3_action('editEvent',config||'{"enabledCategories":["6"]}'::jsonb,actor,'');
   raise exception 'Invalid category accepted';
 exception when raise_exception then if sqlerrm<>'invalid' then raise;end if;end;
 perform public.court3_action('editEvent',config,actor,'');
 assert public.court3_action('openEvents','{}','','')='{"events":[]}'::jsonb;
end $$;
rollback;
