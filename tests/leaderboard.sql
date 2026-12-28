-- Run in the disposable database after 016. All fixtures roll back.
begin;
set local search_path=court3,pg_catalog,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 admin_key text:=gen_random_uuid()::text; captain_key text:=gen_random_uuid()::text;
 scorer_key text:=gen_random_uuid()::text; ev text; other_ev text;
 args jsonb; board jsonb; match_id uuid;
begin
 insert into events(title,active) values('Closed competition',false) returning code into ev;
 insert into events(title) values('Other tournament') returning code into other_ev;
 insert into teams(ref,event,request_id,roster,details,signup_fee) values
   ('A',ev,gen_random_uuid(),'[{"id":"A1","name":"Ali","number":4}]',
     '{"team":"North","p1phone":"private"}',0),
   ('B',ev,gen_random_uuid(),'[{"id":"B1","name":"Tariq","number":7,"dob":"private"}]',
     '{"team":"West","p1email":"private"}',0),
   ('C',ev,gen_random_uuid(),'[{"id":"C1","name":"Sam","number":2}]','{"team":"East"}',0);
 insert into accounts(login,kind,team) values
   ('admin@board.invalid','admin',null),('captain-a','captain','A'),('scorer@board.invalid','scorer',null);
 insert into sessions values(hash(admin_key),'admin@board.invalid',now()+interval '1 hour'),
   (hash(captain_key),'captain-a',now()+interval '1 hour'),
   (hash(scorer_key),'scorer@board.invalid',now()+interval '1 hour');
 args:=jsonb_build_object('event',ev);
 assert public.court3_action('leaderboard',args,'','')->>'error'='signIn';
 begin
   perform public.court3_action('leaderboard',args||'{"role":"admin"}',scorer_key,'');
   raise exception 'Scorer read rankings';
 exception when raise_exception then if sqlerrm<>'denied' then raise;end if;end;
 begin
   perform public.court3_action('leaderboard',jsonb_build_object('event',other_ev),captain_key,'');
   raise exception 'Captain accessed another tournament';
 exception when raise_exception then if sqlerrm<>'denied' then raise;end if;end;
 assert public.court3_action('leaderboard',jsonb_build_object('event',other_ev),admin_key,'')->'players'='[]';
 insert into games(home,away,tip,venue,status,home_score,away_score,stats) values
   ('A','B',now(),'Court','live',10,4,
    '[{"id":"A1","team":"A","pts":10,"min":9,"ast":2,"reb":3,"stl":2,"blk":1,"to":2,"fls":1},
      {"id":"B1","team":"B","pts":4,"min":10,"ast":0,"reb":1,"stl":0,"blk":2,"to":0,"fls":1}]')
   returning id into match_id;
 board:=public.court3_action('leaderboard',args,captain_key,'');
 assert board->>'games'='0' and jsonb_array_length(board->'players')=3 and board#>'{players,0,result}'='null';
 update games set status='finished' where id=match_id;
 board:=public.court3_action('leaderboard',args,captain_key,'');
 assert board=public.court3_action('leaderboard',args,admin_key,'');
 assert board::text not like '%private%' and board::text not like '%A1%';
 assert board @> '{"games":1,"teams":3}';
 assert board#>'{players,0,result}' @> '{"place":1,"points":3,"played":1,"scored":10,"best":10,
   "stats":{"pts":10,"min":9,"ast":2,"reb":3,"stl":2,"blk":1,"to":2,"fls":1}}';
 assert board#>'{players,1}' @> '{"name":"Tariq","team":"West","result":{"points":1,"place":2}}';
 assert board#>'{players,2}' @> '{"name":"Sam","result":null}';
 assert (board#>'{players,0,result}')-'stats'=player_ranks('A')->'A1';
 update games set home_score=4,stats=jsonb_set(stats,'{0,pts}','4') where id=match_id;
 board:=public.court3_action('leaderboard',args,captain_key,'');
 assert board#>>'{players,0,result,place}'='1' and board#>>'{players,1,result,place}'='1';
 update accounts set enabled=false where login='captain-a';
 assert public.court3_action('leaderboard',args,captain_key,'')->>'error'='signIn';
end $$;
rollback;
