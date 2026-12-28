-- The team report and tournament leaderboard must use the same appearances,
-- awards and tied positions. Restrict output to sports data.
begin;
create function court3.tournament_totals(event_id text)
returns table(team_ref text,player_id text,totals jsonb)
language sql stable set search_path=pg_catalog,court3 as $$
 with appearances as (
   select t.ref,s->>'id' as player,s,(s->>'pts')::int pts,
     case when g.home_score=g.away_score then 2
          when (g.home=t.ref)=(g.home_score>g.away_score) then 3 else 1 end award
   from teams t join games g on t.ref in (g.home,g.away)
   cross join lateral jsonb_array_elements(g.stats) s
   where t.event=event_id and g.status='finished' and s->>'team'=t.ref
     and exists (select from jsonb_each_text(s) v
       where v.key in ('min','pts','reb','ast','stl','blk','to','fls') and v.value<>'0')
 )
 select ref,player,jsonb_build_object(
   'played',count(*),'points',sum(award),'scored',sum(pts),'best',max(pts),
   'average',round(avg(pts),1),'place',rank() over (order by sum(award) desc),
   'stats',jsonb_build_object(
     'min',sum((s->>'min')::int),'pts',sum(pts),'reb',sum((s->>'reb')::int),
     'ast',sum((s->>'ast')::int),'stl',sum((s->>'stl')::int),'blk',sum((s->>'blk')::int),
     'to',sum((s->>'to')::int),'fls',sum((s->>'fls')::int)))
 from appearances group by ref,player
$$;

create or replace function court3.player_ranks(ref_id text) returns jsonb language sql stable
set search_path=pg_catalog,court3 as $$
 select coalesce(jsonb_object_agg(player_id,totals-'stats'),'{}')
 from tournament_totals((select event from teams where ref=ref_id)) where team_ref=ref_id
$$;

create function court3.leaderboard(event_id text,sid text) returns jsonb language plpgsql
set search_path=pg_catalog,court3 as $$
declare
 member accounts; tournament events; players jsonb;
begin
 select a.* into member from accounts a join sessions s on s.account=a.login
   where s.fingerprint=hash(sid) and s.expires>now() and a.enabled for share of a;
 if not found then return '{"error":"signIn"}';end if;
 if member.kind='captain' then
   if not exists(select from teams where ref=member.team and event=event_id)
     then raise exception 'denied';end if;
 elsif member.kind<>'admin' then raise exception 'denied';end if;
 select * into tournament from events where code=event_id;
 if not found then raise exception 'conflict';end if;

 -- Start from the roster so everyone appears, even without a finalized game.
 with results as materialized (select * from tournament_totals(event_id))
 select coalesce(jsonb_agg(jsonb_build_object(
    'name',p->>'name','number',p->'number','team',t.details->>'team',
    'result',r.totals)
    order by (r.totals->>'place')::bigint nulls last,
      (r.totals->>'scored')::bigint desc, t.details->>'team', (p->>'number')::int,t.ref),'[]')
 into players from teams t cross join lateral jsonb_array_elements(t.roster) p
 left join results r on r.team_ref=t.ref and r.player_id=p->>'id'
 where t.event=event_id;
 return jsonb_build_object('title',tournament.title,'format',tournament.format,
   'games',(select count(*) from games g join teams t on g.home=t.ref
     where t.event=event_id and g.status='finished'),
   'teams',(select count(*) from teams where event=event_id),'players',players);
end $$;
revoke all on function court3.tournament_totals(text),court3.player_ranks(text),
 court3.leaderboard(text,text) from public,anon,authenticated,service_role;

create or replace function public.court3_action(op text,p jsonb,session_id text,client_id text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,court3 as $$
declare
 result jsonb;
 recipient accounts;
 delivery jsonb;
begin
 if op='leaderboard' then return leaderboard(p->>'event',session_id);end if;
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
