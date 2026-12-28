-- Apply after 014. Media lives in the private court3-news bucket.
begin;
set local search_path=court3,pg_catalog,extensions;

create table wall_posts (
 id bigint generated always as identity primary key,
 author uuid references accounts(user_id) on delete set null,
 tournament text, body text not null check(length(body)<=2000),
 created timestamptz not null default now()
);
create table wall_likes (
 post_id bigint references wall_posts on delete cascade,
 author uuid references accounts(user_id) on delete cascade,
 primary key(post_id,author)
);
create table wall_comments (
 id bigint generated always as identity primary key,
 post_id bigint not null references wall_posts on delete cascade,
 author uuid not null references accounts(user_id) on delete cascade,
 body text not null check(length(body) between 1 and 500),
 created timestamptz not null default now()
);
create index wall_discussion on wall_comments(post_id,id);
create index wall_comment_rate on wall_comments(author,created);
create table wall_media (
 path text primary key, mime text not null, created timestamptz not null default now(),
 author uuid references accounts(user_id) on delete set null,
 post_id bigint references wall_posts on delete set null, slot smallint
);
create index wall_media_post on wall_media(post_id);
revoke all on wall_media,wall_posts,wall_likes,wall_comments from public,anon,authenticated,service_role;

-- Compute each award from the canonical finalized scoresheet, including past
-- games. Corrections and deletions immediately replace the previous award.
create function court3.player_ranks(ref_id text) returns jsonb language sql stable
set search_path=pg_catalog,court3 as $$
 with appearances as (
   select t.ref, s->>'id' as player, (s->>'pts')::int pts,
     case when g.home_score=g.away_score then 2
          when (g.home=t.ref)=(g.home_score>g.away_score) then 3 else 1 end award
   from teams t join games g on t.ref in (g.home,g.away)
   cross join lateral jsonb_array_elements(g.stats) s
   where t.event=(select event from teams where ref=ref_id) and g.status='finished'
    and s->>'team'=t.ref and exists (
       select from jsonb_each_text(s) v where v.key in ('min','pts','reb','ast','stl','blk','to','fls') and v.value<>'0')
 ), totals as (
   select ref,player,count(*) played,sum(award) points,sum(pts) scored,max(pts) best,
     round(avg(pts),1) average,rank() over (order by sum(award) desc) place
    from appearances group by ref,player
 )
 select coalesce(jsonb_object_agg(player,to_jsonb(totals)-'ref'-'player'),'{}') from totals where ref=ref_id
$$;

create function court3.wall_action(op text,p jsonb,sid text) returns jsonb language plpgsql
set search_path=pg_catalog,court3 as $$
declare
 u accounts; pid bigint:=(p->>'post')::bigint; cursor_id bigint:=coalesce((p->>'before')::bigint,9223372036854775807);
 body_text text:=btrim(coalesce(p->>'body',''),E' \n\t\r');
 event_name text; media jsonb:=coalesce(p->'media','[]'); asset wall_media;
 result jsonb:='{}'; files jsonb:='[]'; item text; pos int:=0; liked boolean;
begin
 select a.* into u from accounts a join sessions s on s.account=a.login
 where s.fingerprint=hash(sid) and s.expires>now() and a.enabled for share of a;
 if not found then return '{"error":"signIn"}';end if;
 if op in ('publishPost','prepareMedia','deletePost') and u.kind<>'admin' then raise exception 'denied';end if;
 if op='prepareMedia' then
   if jsonb_typeof(media)<>'array' or jsonb_array_length(media) not between 1 and 4 then raise exception 'invalid';end if;
   for item in select jsonb_array_elements_text(media) loop
     if item is null or item not in ('image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime') then raise exception 'invalid';end if;
     insert into wall_media(path,mime,author) values(gen_random_uuid()::text||'.'||split_part(item,'/',2),item,u.user_id)
       returning * into asset;
     files:=files||jsonb_build_array(asset.path);
   end loop;
   return jsonb_build_object('uploads',files);
 elsif op='publishPost' then
   if jsonb_typeof(media)<>'array' or jsonb_array_length(media)>4 or (body_text='' and media='[]')
      or length(body_text)>2000 then raise exception 'invalid';end if;
   if coalesce(p->>'event','')<>'' then
     select title into event_name from events where code=p->>'event';
     if not found then raise exception 'conflict';end if;
   end if;
   insert into wall_posts(author,body,tournament) values(u.user_id,body_text,event_name) returning id into pid;
   for item in select jsonb_array_elements_text(media) loop
     pos:=pos+1;
     update wall_media m set post_id=pid,slot=pos where m.path=item and m.author=u.user_id
       and m.slot is null and m.created>now()-interval '2 hours'
       and exists(select from storage.objects o where o.bucket_id='court3-news' and o.name=m.path
         and o.metadata->>'mimetype'=m.mime and (o.metadata->>'size')::bigint between 1 and 26214400);
     if not found then raise exception 'invalid';end if;
   end loop;
   return jsonb_build_object('post',pid);
 elsif op='wall' then
   select jsonb_build_object('posts',coalesce(jsonb_agg(
    jsonb_build_object('id',w.id,'body',w.body,'tournament',w.tournament,'created',w.created,
      'name',nullif(a.display_name,''),'photo',a.avatar,
      'likes',(select count(*) from wall_likes where post_id=w.id),
      'liked',exists(select from wall_likes where post_id=w.id and author=u.user_id),
      'comments',(select count(*) from wall_comments where post_id=w.id),
      'media',coalesce((select jsonb_agg(jsonb_build_object('path',m.path,'mime',m.mime) order by m.slot)
         from wall_media m where m.post_id=w.id),'[]')) order by w.id desc),'[]')) into result
    from (select * from wall_posts where id<cursor_id order by id desc limit 8) w
    left join accounts a on w.author=a.user_id;
 elsif op='deletePost' then
   delete from wall_posts where id=pid;
   if not found then raise exception 'conflict';end if;
 else
   perform 1 from wall_posts where id=pid for key share;
   if not found then raise exception 'conflict';end if;
   if op='likePost' then
     if jsonb_typeof(p->'liked') is distinct from 'boolean' then raise exception 'invalid';end if;
     liked:=(p->>'liked')::boolean;
     if liked then insert into wall_likes values(pid,u.user_id) on conflict do nothing;
     else delete from wall_likes where post_id=pid and author=u.user_id;end if;
     return jsonb_build_object('liked',liked,'likes',(select count(*) from wall_likes where post_id=pid));
   elsif op='addComment' then
     if length(body_text) not between 1 and 500 then raise exception 'invalid';end if;
     if (select count(*) from wall_comments where author=u.user_id and created>now()-interval '1 minute')>=15
       then return '{"error":"slowDown"}';end if;
     insert into wall_comments(post_id,author,body) values(pid,u.user_id,body_text);
   elsif op='deleteComment' then
     delete from wall_comments where id=(p->>'comment')::bigint and post_id=pid and (author=u.user_id or u.kind='admin');
     if not found then raise exception 'denied';end if;
   elsif op<>'comments' then raise exception 'invalid';end if;
   select jsonb_build_object('comments',(select count(*) from wall_comments where post_id=pid),
     'items',coalesce(jsonb_agg(jsonb_build_object('id',c.id,'body',c.body,'created',c.created,
       'name',coalesce(t.details->>'team',nullif(a.display_name,'')),'role',a.kind,
       'removable',u.kind='admin' or c.author=u.user_id) order by c.id),'[]'))
     into result from (select * from wall_comments where post_id=pid and id<cursor_id order by id desc limit 20) c
     join accounts a on c.author=a.user_id left join teams t on t.ref=a.team;
 end if;
 -- Retry storage cleanup when an admin next visits. Never sign an abandoned upload for reading.
 if u.kind='admin' and exists(select from wall_media where post_id is null and (slot is not null or created<now()-interval '3 hours')) then
   delete from wall_media m where post_id is null and (slot is not null or created<now()-interval '3 hours')
    and not exists(select from storage.objects where bucket_id='court3-news' and name=m.path);
   select coalesce(jsonb_agg(path),'[]') into files from (select path from wall_media where post_id is null
     and (slot is not null or created<now()-interval '3 hours') limit 100) q;
   result:=result||jsonb_build_object('cleanup',files);
 end if;
 return result;
end $$;
revoke all on function court3.wall_action(text,jsonb,text),court3.player_ranks(text) from public,anon,authenticated,service_role;

create or replace function public.court3_action(op text,p jsonb,session_id text,client_id text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,court3 as $$
declare
 result jsonb;
 recipient accounts;
 delivery jsonb;
begin
 if op in ('wall','publishPost','prepareMedia','deletePost','likePost','comments','addComment','deleteComment') then
   return wall_action(op,p,session_id);
 end if;
 if op='openEvents' then
   with entries as materialized (
     select event_public(e) as info,e.event_date,e.created from events e where active
   )
   select jsonb_build_object('events',coalesce(jsonb_agg(info-'description' order by event_date,created desc),'[]'::jsonb))
     into result from entries where (info->>'accepting')::boolean;
   return result;
 end if;
 if op='requestReset' then return request_mail(p);end if;
 if op='resetByEmail' then return use_mail_link(p);end if;
 if op='deliverResets' then return mail_worker(p);end if;
 -- The existing action authenticates the admin, validates role changes and
 -- invalidates the previous link before we enqueue its replacement.
 result:=court3.court3_action(op,p,session_id,client_id);
 if op='dashboard' and result->>'role'='captain' then
   return result||jsonb_build_object('ranking',player_ranks(result->>'team'));
 end if;
 if op in ('invite','editUser') and result->>'invite' is not null then
   select * into strict recipient from accounts where setup_hash=hash(result->>'invite');
   -- Resending must update the same pending account the admin reviewed.
   -- A stale address would otherwise create a new user through the upsert.
   if op='invite' and p?'userId' and (recipient.user_id is distinct from (p->>'userId')::uuid
     or recipient.revision is distinct from (p->>'revision')::integer+1) then
     raise exception 'conflict';
   end if;
   -- Keep the private handoff available until the paired script has
   -- advertised support for setup messages once.
   if recipient.team is not null or not exists(select from mail_sender where supports_setup) then
     return result;
   end if;
   if recipient.login !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z0-9-]+$' then raise exception 'invalid';end if;
   insert into reset_mail(account_id,address,lang,is_setup) values(recipient.user_id,recipient.login,
      case when p->>'lang'='ar' then 'ar' else 'en' end,true)
     on conflict(account_id) do update set requested=now(),lang=excluded.lang,address=excluded.address,
       is_setup=true,attempts=0,claimed=null,sent=false,ticket=null,token_hash=null;
   return jsonb_build_object('setupEmail',recipient.login);
 elsif op='dashboard' and result->>'role'='admin' then
   select jsonb_object_agg(a.user_id,case
     when a.expires<=now() then 'setupExpired'
     when m.sent then 'setupSent'
     when m.attempts>=3 and m.claimed<=now()-interval '3 minutes' then 'setupFailed'
     when not exists(select from mail_sender where supports_setup and remaining>0
       and heartbeat>now()-interval '8 minutes') then 'setupDelayed'
     else 'setupQueued' end)
   into delivery from accounts a left join reset_mail m on a.user_id=m.account_id and m.is_setup
   where a.enabled and a.team is null and a.password_hash is null and
     (m.account_id is not null or a.expires<=now());
   return result||jsonb_build_object('setupDelivery',coalesce(delivery,'{}'),
     'setupReady',exists(select from mail_sender where supports_setup));
 end if;
 return result;
end $$;
revoke all on function public.court3_action(text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.court3_action(text,jsonb,text,text) to service_role;
commit;
