-- Local fixtures only. Confirm account isolation, targeting and read behavior.
begin;
set local search_path=court3,pg_catalog,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 admin_sid text:=gen_random_uuid()::text; cap text:=gen_random_uuid()::text;
 other_sid text:=gen_random_uuid()::text; staff text:=gen_random_uuid()::text;
 ev text; ev2 text; post jsonb; reply jsonb; data jsonb; mark jsonb; fixture uuid;
begin
 insert into events(title) values ('Notification test') returning code into ev;
 insert into events(title) values ('Other tournament') returning code into ev2;
 insert into teams(ref,event,request_id,roster,details,signup_fee) values
 ('A',ev,gen_random_uuid(),'[{"id":"one"}]','{"team":"East","phone":"secret"}',0),
 ('B',ev,gen_random_uuid(),'[{"id":"two"}]','{"team":"West"}',0),
 ('C',ev2,gen_random_uuid(),'[]','{"team":"North"}',0);
 insert into accounts(login,kind,team) values ('editor@example.test','admin',null),('a','captain','A'),
 ('c','captain','C'),('staff@example.test','scorer',null);
 insert into sessions values(hash(admin_sid),'editor@example.test',now()+interval '1 hour'),
 (hash(cap),'a',now()+interval '1 hour'),(hash(other_sid),'c',now()+interval '1 hour'),
 (hash(staff),'staff@example.test',now()+interval '1 hour');
 assert public.court3_action('notifications','{}','','')->>'error'='signIn';
 assert public.court3_action('readInbox','{}','','')->>'error'='signIn';
 assert not has_function_privilege('anon','public.court3_action(text,jsonb,text,text)','execute');
 assert not has_function_privilege('service_role','court3.action_before_inbox(text,jsonb,text,text)','execute');
 begin
   perform public.court3_action('publishPost','{"body":"Unauthorized","announcement":true}',cap,'');
   raise exception 'non-admin announcement allowed';
 exception when raise_exception then if sqlerrm<>'denied' then raise;end if;end;
 post:=public.court3_action('publishPost','{"body":"Tip-off","announcement":true}',admin_sid,'');
 assert public.court3_action('wall','{}',cap,'')#>>'{posts,0,announcement}'='true';
 assert public.court3_action('noticeCount','{}',admin_sid,'')->>'unread'='0';
 data:=public.court3_action('notifications','{}',cap,'');
 assert data#>>'{items,0,kind}'='announcement' and data->>'unread'='1';
 assert data::text not like '%@example.test%';
 mark:=jsonb_build_object('id',data->>'latest','through',data->>'latest');
 begin
   perform public.court3_action('readNotice',mark,other_sid,'');
   raise exception 'read another user notification';
 exception when raise_exception then if sqlerrm<>'conflict' then raise;end if;end;
 perform public.court3_action('publishPost','{"body":"Next"}',admin_sid,'');
 assert public.court3_action('readInbox',mark,cap,'')->>'unread'='1';
 data:=public.court3_action('notifications','{"unread":true}',cap,'');
 assert jsonb_array_length(data->'items')=1 and data#>>'{items,0,kind}'='post';
 assert public.court3_action('readNotice',data#>'{items,0}',cap,'')->>'unread'='0';
 assert public.court3_action('noticeCount','{}',staff,'')->>'unread'='2';
 perform public.court3_action('addComment',post||'{"body":"Go!"}',cap,'');
 assert public.court3_action('noticeCount','{}',cap,'')->>'unread'='0';
 data:=public.court3_action('notifications','{}',admin_sid,'');
 assert data#>>'{items,0,author}'='East' and data::text not like '%secret%';
 reply:=public.court3_action('addComment',post||'{"body":"Hello"}',staff,'');
 assert public.court3_action('noticeCount','{}',cap,'')->>'unread'='1';
 assert public.court3_action('noticeCount','{}',other_sid,'')->>'unread'='2';
 perform public.court3_action('deleteComment',post||jsonb_build_object('comment',reply#>>'{items,1,id}'),staff,'');
 assert public.court3_action('noticeCount','{}',cap,'')->>'unread'='0';
 perform public.court3_action('deletePost',post,admin_sid,'');
 assert public.court3_action('noticeCount','{}',admin_sid,'')->>'unread'='0';
 perform public.court3_action('toggleEvent',jsonb_build_object('event',ev),admin_sid,'');
 assert public.court3_action('notifications','{}',cap,'')#>>'{items,0,kind}'='tournament';
 fixture:=(public.court3_action('schedule','{"home":"A","away":"B","venue":"Court","tip":"2027-01-01"}',admin_sid,'')->>'id')::uuid;
 assert public.court3_action('notifications','{}',cap,'')#>>'{items,0,kind}'='fixture';
 data:=jsonb_build_object('id',fixture,'revision',0,'stats',(
   select jsonb_agg(jsonb_build_object('id',id,'team',team,'min',2,'pts',pts,'reb',0,'ast',0,'stl',0,'blk',0,'to',0,'fls',0))
   from (values('A','one',9),('B','two',4)) x(team,id,pts)));
 perform public.court3_action('save',data,staff,'');
 assert public.court3_action('noticeCount','{}',cap,'')->>'unread'='2';
 perform public.court3_action('finalize',data||'{"revision":1}',staff,'');
 assert public.court3_action('notifications','{}',cap,'')#>>'{items,0,score}'='9 – 4';
 assert public.court3_action('noticeCount','{}',other_sid,'')->>'unread'='1';
 for i in 1..21 loop
   perform public.court3_action('publishPost','{"body":"News"}',admin_sid,'');
 end loop;
 data:=public.court3_action('notifications','{}',cap,'');
 assert data->>'more'='true' and jsonb_array_length(data->'items')=20;
 data:=public.court3_action('notifications',jsonb_build_object('before',data#>>'{items,19,id}'),cap,'');
 assert data->>'more'='false' and jsonb_array_length(data->'items')=5;
end $$;
rollback;
