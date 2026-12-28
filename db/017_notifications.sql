-- Apply after 016. Keep only references to content so deleting it clears the inbox too.
begin;
set local search_path=court3,pg_catalog,extensions;
alter table wall_posts add column announcement boolean not null default false;
create index discussion_authors on wall_comments(post_id,author);
create table notifications (
 id bigint generated always as identity primary key,
 recipient uuid not null references accounts(user_id) on delete cascade,
 kind text not null check(kind in ('post','announcement','comment','tournament','fixture','result')),
 post_id bigint references wall_posts on delete cascade,
 comment_id bigint references wall_comments on delete cascade,
 event_code text references events on delete cascade,
 game_id uuid references games on delete cascade,
 created timestamptz not null default now(),
 seen boolean not null default false
);
create index inbox_history on notifications(recipient,id desc);
create index inbox_unread on notifications(recipient,id desc) where not seen;
create index inbox_post on notifications(post_id) where post_id is not null;
create index inbox_comment on notifications(comment_id) where comment_id is not null;
create index inbox_event on notifications(event_code) where event_code is not null;
create index inbox_game on notifications(game_id) where game_id is not null;
revoke all on notifications from public,anon,authenticated,service_role;

-- Use the actual inserted comment ID, even when multiple replies arrive concurrently.
create function court3.notify_discussion() returns trigger language plpgsql
set search_path=pg_catalog,court3 as $$
begin
 insert into notifications(recipient,kind,post_id,comment_id)
 select a.user_id,'comment',new.post_id,new.id from accounts a
 join (select author from wall_posts where id=new.post_id
       union select author from wall_comments where post_id=new.post_id) participants
 on participants.author=a.user_id where a.enabled and a.user_id<>new.author;
 return new;
end $$;
create trigger notify_discussion after insert on wall_comments
 for each row execute function notify_discussion();

create function court3.inbox(op text,p jsonb,sid text) returns jsonb language plpgsql
set search_path=pg_catalog,court3 as $$
declare
 viewer uuid; summary jsonb; items jsonb;
begin
 select a.user_id into viewer from accounts a join sessions s on s.account=a.login
 where s.fingerprint=hash(sid) and s.expires>now() and a.enabled for share of a;
 if not found then return '{"error":"signIn"}';end if;
 if op='readNotice' then
   update notifications set seen=true where recipient=viewer and id=(p->>'id')::bigint;
   if not found then raise exception 'conflict';end if;
 elsif op='readInbox' then
   -- Do not acknowledge new arrivals after the user opened the inbox.
   update notifications set seen=true where recipient=viewer and not seen and id<=(p->>'through')::bigint;
 end if;
 select jsonb_build_object('unread',count(*),'latest',max(id)::text) into summary
 from notifications where recipient=viewer and not seen;
 if op<>'notifications' then return summary;end if;

 with page as materialized (
   select * from notifications where recipient=viewer
    and (not coalesce((p->>'unread')::boolean,false) or not seen)
    and id<coalesce((p->>'before')::bigint,9223372036854775807)
   order by id desc limit 21
 )
 select jsonb_build_object('more',(select count(*)>20 from page),
   'items',coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
     'id',n.id::text,'kind',n.kind,'created',n.created,'read',n.seen,
     'post',n.post_id,'comment',n.comment_id,'body',left(coalesce(c.body,w.body),180),
     'author',coalesce(team.details->>'team',nullif(a.display_name,'')),'role',a.kind,
     'tournament',coalesce(w.tournament,e.title),'event',n.event_code,
     'venue',coalesce(g.venue,e.venue),'tip',g.tip,
     'home',h.details->>'team','away',v.details->>'team',
     'score',case when n.kind='result' then g.home_score||' – '||g.away_score end,
     'dates',case when n.kind='tournament' then concat_ws(' – ',e.event_date,e.end_date) end,
     'description',case when n.kind='tournament' then e.description end,
     'accepting',case when n.kind='tournament' then event_public(e)->'accepting' end
   )) order by n.id desc),'[]')) into items
 from (select * from page order by id desc limit 20) n
 left join wall_posts w on w.id=n.post_id
 left join wall_comments c on c.id=n.comment_id
 left join accounts a on a.user_id=coalesce(c.author,w.author)
 left join teams team on team.ref=a.team
 left join events e on e.code=n.event_code
 left join games g on g.id=n.game_id
 left join teams h on h.ref=g.home left join teams v on v.ref=g.away;
 return summary||items;
end $$;
revoke all on function court3.notify_discussion(),court3.inbox(text,jsonb,text) from public,anon,authenticated,service_role;

-- Preserve the existing authentication, admin checks, media handling and mail actions.
alter function public.court3_action(text,jsonb,text,text) rename to action_before_inbox;
alter function public.action_before_inbox(text,jsonb,text,text) set schema court3;
revoke all on function court3.action_before_inbox(text,jsonb,text,text) from public,anon,authenticated,service_role;
create function public.court3_action(op text,p jsonb,session_id text,client_id text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,court3 as $$
declare
 result jsonb; actor uuid; pid bigint; announcement_post boolean; event_id text; match_id uuid;
begin
 if op in ('notifications','noticeCount','readNotice','readInbox') then
   return inbox(op,p,session_id);
 end if;
 result:=action_before_inbox(op,p,session_id,client_id);
 if result?'error' then return result;end if;
 if op='wall' then
   return result||jsonb_build_object('posts',coalesce((
     select jsonb_agg(item||jsonb_build_object('announcement',w.announcement) order by w.id desc)
     from jsonb_array_elements(result->'posts') item join wall_posts w on w.id=(item->>'id')::bigint
   ),'[]'));
 end if;
 if op not in ('publishPost','createEvent','editEvent','toggleEvent','schedule','finalize','save') then
   return result;
 end if;
 select a.user_id into strict actor from accounts a join sessions s on s.account=a.login
 where s.fingerprint=hash(session_id) and s.expires>now() and a.enabled;
 if op='publishPost' then
   pid:=(result->>'post')::bigint;
   announcement_post:=coalesce(p->'announcement'='true'::jsonb,false);
   if announcement_post then update wall_posts set announcement=true where id=pid;end if;
   insert into notifications(recipient,kind,post_id)
    select user_id,case when announcement_post then 'announcement' else 'post' end,pid
    from accounts where enabled and user_id<>actor;
 elsif op in ('createEvent','editEvent','toggleEvent') then
   event_id:=coalesce(result->>'event',p->>'event');
   insert into notifications(recipient,kind,event_code)
    select a.user_id,'tournament',e.code from events e join accounts a on a.enabled and a.user_id<>actor
    left join teams t on a.team=t.ref where e.code=event_id and (a.team is null or t.event=e.code);
 else
   match_id:=coalesce(result->>'id',p->>'id')::uuid;
   insert into notifications(recipient,kind,event_code,game_id)
    select a.user_id,case when op='schedule' then 'fixture' else 'result' end,t.event,g.id
    from games g join teams t on t.ref=g.home join accounts a on a.enabled and a.user_id<>actor
    where g.id=match_id and (op='schedule' or g.status='finished') and (a.team is null or a.team in (g.home,g.away));
 end if;
 return result;
end $$;
revoke all on function public.court3_action(text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.court3_action(text,jsonb,text,text) to service_role;
commit;
