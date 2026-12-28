-- Isolated regression checks. No deletion persists.
begin;
set local search_path=pg_catalog,court3,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 admin_key text:=gen_random_uuid()::text;
 scorer_key text:=gen_random_uuid()::text;
 target events; request jsonb;
begin
 insert into accounts(login,kind) values ('organizer@example.test','admin'),('operator@example.test','scorer');
 insert into sessions values
   (hash(admin_key),'organizer@example.test',now()+interval '1 hour'),
   (hash(scorer_key),'operator@example.test',now()+interval '1 hour');
 insert into events(title) values ('Delete test') returning * into target;
 request:=jsonb_build_object('event',target.code,'revision',target.revision);
 assert public.court3_action('deleteEvent',request,'','')->>'error'='signIn';
 begin
   perform public.court3_action('deleteEvent',request,scorer_key,'');
   raise exception 'Scorer could delete a tournament';
 exception when raise_exception then if sqlerrm<>'denied' then raise;end if;end;
 update events set title='Updated' where code=target.code;
 begin
   perform public.court3_action('deleteEvent',request,admin_key,'');
   raise exception 'Stale revision accepted';
 exception when raise_exception then if sqlerrm<>'conflict' then raise;end if;end;
 request:=request||jsonb_build_object('revision',target.revision+1);
 insert into teams(ref,event,request_id,roster,details,signup_fee)
 values ('KEEP',target.code,gen_random_uuid(),'[]','{}',300);
 assert public.court3_action('deleteEvent',request,admin_key,'')->>'error'='eventHasTeams';
 assert exists(select from teams where ref='KEEP');
 delete from teams where ref='KEEP';
 assert public.court3_action('deleteEvent',request,admin_key,'')='{}';
 assert not exists(select from events where code=target.code);
 begin
   perform public.court3_action('event',request,'','');
   raise exception 'Old QR still works';
 exception when raise_exception then if sqlerrm<>'closedEvent' then raise;end if;end;
end $$;
rollback;
