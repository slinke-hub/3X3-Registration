-- Local rollback-only checks for news permissions and tournament ranking.
begin;
set local search_path=court3,pg_catalog,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 a text:=gen_random_uuid()::text; c text:=gen_random_uuid()::text; s text:=gen_random_uuid()::text;
 ev text; pid bigint; cid bigint; game uuid; payload jsonb; result jsonb; action text;
begin
 insert into events(title) values('Wall test') returning code into ev;
 insert into teams(ref,event,request_id,roster,details,signup_fee) values
  ('N1',ev,gen_random_uuid(),'[{"id":"one"},{"id":"bench"}]','{"team":"North"}',0),
  ('S1',ev,gen_random_uuid(),'[{"id":"two"}]','{"team":"South"}',0);
 insert into accounts(login,kind,team) values('news@example.test','admin',null),('n1','captain','N1'),('desk@example.test','scorer',null);
 insert into sessions values(hash(a),'news@example.test',now()+interval '1 hour'),
   (hash(c),'n1',now()+interval '1 hour'),(hash(s),'desk@example.test',now()+interval '1 hour');
 assert public.court3_action('wall','{}','','')->>'error'='signIn';
 foreach action in array array['publishPost','deletePost','prepareMedia'] loop
   begin
     perform public.court3_action(action,'{"body":"x"}',c,'');
     raise exception 'non-admin posting allowed';
   exception when raise_exception then if sqlerrm<>'denied' then raise;end if;end;
 end loop;
 pid:=(public.court3_action('publishPost',jsonb_build_object('body','Game day','event',ev),a,'')->>'post')::bigint;
 payload:=jsonb_build_object('post',pid,'liked',true);
 assert public.court3_action('likePost',payload,c,'')->>'likes'='1';
 assert public.court3_action('likePost',payload,c,'')->>'likes'='1';
 assert public.court3_action('likePost',payload,s,'')->>'likes'='2';
 assert public.court3_action('likePost',payload||'{"liked":false}',s,'')->>'likes'='1';
 result:=public.court3_action('wall','{}',c,'');
 assert result#>>'{posts,0,liked}'='true' and result#>>'{posts,0,tournament}'='Wall test';
 assert result::text not like '%news@example.test%';
 result:=public.court3_action('addComment',payload||'{"body":"Nice game!"}',c,'');
 cid:=(result#>>'{items,0,id}')::bigint;
 assert result#>>'{items,0,name}'='North';
 payload:=payload||jsonb_build_object('comment',cid);
 begin
   perform public.court3_action('deleteComment',payload,s,'');
   raise exception 'Deleted another user comment';
 exception when raise_exception then if sqlerrm<>'denied' then raise;end if;end;
 assert public.court3_action('deleteComment',payload,a,'')->>'comments'='0';
 perform public.court3_action('addComment',payload||'{"body":"Second"}',s,'');
 perform public.court3_action('deletePost',payload,a,'');
 assert not exists(select from wall_likes where post_id=pid) and not exists(select from wall_comments where post_id=pid);
 insert into games(home,away,venue,tip) values('N1','S1','Court',now()) returning id into game;
 payload:=jsonb_build_object('id',game,'revision',0,'stats',(
   select jsonb_agg(jsonb_build_object('id',id,'team',team,'min',0,'pts',pts,'reb',0,'ast',0,'stl',0,'blk',0,'to',0,'fls',0))
   from (values('N1','one',9),('S1','two',4),('N1','bench',0)) x(team,id,pts)));
 perform public.court3_action('save',payload,s,'');
 assert player_ranks('N1')='{}';
 perform public.court3_action('finalize',payload||'{"revision":1}',s,'');
 result:=public.court3_action('dashboard','{}',c,'')->'ranking';
 assert result->'one' @> '{"place":1,"points":3,"scored":9,"played":1}' and not result?'two' and not result?'bench';
 assert player_ranks('S1')->'two' @> '{"place":2,"points":1}';
 payload:=jsonb_set(payload,'{stats}',(select jsonb_agg(case when r->>'id'='one' then r||'{"pts":4}' else r end)
   from jsonb_array_elements(payload->'stats') r));
 perform public.court3_action('finalize',payload||'{"revision":2}',a,'');
 assert player_ranks('N1')->'one' @> '{"place":1,"points":2,"played":1}';
 assert player_ranks('S1')->'two' @> '{"place":1,"points":2}';
 insert into games(home,away,venue,tip,status,home_score,away_score,stats)
  values ('S1','N1','Court',now(),'finished',4,9,
    '[{"id":"two","team":"S1","pts":4},{"id":"one","team":"N1","pts":9}]');
 assert player_ranks('N1')->'one' @> '{"place":1,"points":5,"played":2,"scored":13,"average":6.5,"best":9}';
 delete from games where home in ('N1','S1');
 assert player_ranks('S1')='{}';
end $$;
rollback;
