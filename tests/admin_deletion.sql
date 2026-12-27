-- Local only. All test accounts, games and deletions roll back.
begin;
set local search_path=pg_catalog,court3,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 admin_key text:=gen_random_uuid()::text;
 scorer_key text:=gen_random_uuid()::text;
 captain_key text:=gen_random_uuid()::text;
 target accounts; ev events; id1 uuid; id2 uuid;
 team_request jsonb; game_request jsonb; action text; sid text;
begin
 insert into events(title,team_limit) values('Deletion checks',2) returning * into ev;
 insert into teams(ref,event,request_id,roster,details,signup_fee) values
 ('MOCK-A',ev.code,gen_random_uuid(),'[]','{"mock":true}',0),
 ('MOCK-B',ev.code,gen_random_uuid(),'[]','{"mock":true}',0);
 insert into accounts(login,kind,team) values
 ('owner@example.test','admin',null),('scorer@example.test','scorer',null),('mock-b','captain','MOCK-B');
 insert into accounts(login,kind,team) values('mock-a','captain','MOCK-A') returning * into target;
 insert into sessions values
 (hash(admin_key),'owner@example.test',now()+interval '1 hour'),
 (hash(scorer_key),'scorer@example.test',now()+interval '1 hour'),
 (hash(captain_key),'mock-a',now()+interval '1 hour');
 insert into reset_mail(account_id,address,lang) values(target.user_id,'mock@example.test','en');
 insert into games(home,away,venue,tip) values('MOCK-A','MOCK-B','KD',now()) returning id into id1;
 team_request:=jsonb_build_object('ref',target.team,'revision',0,'userId',target.user_id,'event',ev.code);
 game_request:=jsonb_build_object('id',id1,'event',ev.code,'status','scheduled','revision',0,'clockVersion',0);
 foreach action in array array['deleteGame','deleteTeam'] loop
   assert public.court3_action(action,'{}','','')->>'error'='signIn';
   foreach sid in array array[scorer_key,captain_key] loop
     begin
       perform public.court3_action(action,case when action='deleteGame' then game_request else team_request end,sid,'');
       raise exception 'Non-admin deletion allowed';
     exception when raise_exception then if sqlerrm<>'denied' then raise;end if;end;
   end loop;
 end loop;
 assert public.court3_action('deleteTeam',team_request,admin_key,'')->>'error'='teamHasGames';
 begin
   perform public.court3_action('deleteGame',game_request||'{"event":"other"}',admin_key,'');
   raise exception 'Cross-event deletion allowed';
 exception when raise_exception then if sqlerrm<>'conflict' then raise;end if;end;
 update games set started=now(),clock_version=1 where id=id1;
 begin
   perform public.court3_action('deleteGame',game_request,admin_key,'');
   raise exception 'Stale clock accepted';
 exception when raise_exception then if sqlerrm<>'conflict' then raise;end if;end;
 game_request:=game_request||'{"clockVersion":1}';
 assert public.court3_action('deleteGame',game_request,admin_key,'')->>'error'='pauseBeforeDelete';
 update games set started=null,clock_version=2 where id=id1;
 assert public.court3_action('deleteGame',game_request||'{"clockVersion":2}',admin_key,'')='{}';
 assert not exists(select from games where id=id1);
 assert (select count(*) from teams where event=ev.code)=2;
 insert into games(home,away,venue,tip,status,home_score,stats)
 values('MOCK-B','MOCK-A','KD',now(),'live',4,'[{"pts":4}]') returning id into id2;
 game_request:=game_request||jsonb_build_object('id',id2,'clockVersion',0,'status','live','confirmPractice',true);
 assert public.court3_action('deleteGame',game_request,admin_key,'')->>'error'='gameProtected';
 update teams set is_mock=true where ref='MOCK-B';
 update games set status='finished' where id=id2;
 game_request:=game_request||'{"status":"finished"}';
 assert public.court3_action('deleteGame',game_request,admin_key,'')->>'error'='gameProtected';
 assert public.court3_action('deleteTeam',team_request,admin_key,'')->>'error'='teamHasGames';
 update teams set is_mock=true where ref='MOCK-A';
 begin
   perform public.court3_action('deleteGame',game_request-'confirmPractice',admin_key,'');
   raise exception 'No practice confirmation';
 exception when raise_exception then if sqlerrm<>'conflict' then raise;end if;end;
 assert public.court3_action('deleteGame',game_request,admin_key,'')='{}';
 update accounts set display_name='Updated' where user_id=target.user_id;
 begin
   perform public.court3_action('deleteTeam',team_request,admin_key,'');
   raise exception 'Stale team accepted';
 exception when raise_exception then if sqlerrm<>'conflict' then raise;end if;end;
 assert public.court3_action('deleteTeam',team_request||'{"revision":1}',admin_key,'')='{}';
 assert not exists(select from teams where ref=target.team);
 assert not exists(select from accounts where user_id=target.user_id);
 assert not exists(select from sessions where account=target.login);
 assert not exists(select from reset_mail where account_id=target.user_id);
 assert exists(select from accounts where team='MOCK-B');
 assert (event_public(ev)->>'remaining')::int=1;
 assert public.court3_action('dashboard','{}',captain_key,'')->>'error'='signIn';
 assert public.court3_action('dashboard','{}',scorer_key,'')->>'role'='scorer';
 assert not has_function_privilege('anon','public.court3_action(text,jsonb,text,text)','execute');
 assert not has_function_privilege('service_role','court3.court3_action(text,jsonb,text,text)','execute');
end $$;
rollback;
