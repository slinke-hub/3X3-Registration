-- Admin cleanup. Only practice teams provisioned by the organizer can
-- participate in a disposable scored fixture. Public form fields never set this.
begin;
set local search_path=pg_catalog,court3,extensions;
alter table teams add column is_mock boolean not null default false;
update teams set is_mock=true where event='open' and ref in ('3X3-2026-MCK1','3X3-2026-MCK2');

create or replace function court3.dashboard(u accounts) returns jsonb language sql stable
set search_path=pg_catalog,court3 as $$
 select jsonb_build_object(
   'profile',my_profile(u),'login',u.login,'displayName',u.display_name,'role',u.kind,'team',u.team,
   'events',case when u.kind='admin' then (select jsonb_agg(event_public(e) order by created desc) from events e) end,
   'staff',case when u.kind='admin' then (
     select jsonb_agg(jsonb_build_object(
        'userId',a.user_id,'revision',a.revision,'login',a.login,'role',a.kind,'team',a.team,
        'displayName',coalesce(t.details->>'p1name',a.display_name),
        'email',coalesce(t.details->>'p1email',a.login),'phone',t.details->>'p1phone',
        'enabled',a.enabled,'pending',a.password_hash is null)
        order by a.team is not null, a.login=u.login desc, a.login)
     from accounts a left join teams t on a.team=t.ref) end,
   'teams',coalesce((select jsonb_agg(jsonb_build_object('ref',t.ref,'event',t.event,'title',e.title,'format',e.format,'isMock',t.is_mock,'signupFee',t.signup_fee,'name',t.details->>'team','tag',t.details->>'tag',
     'category',t.details->>'category','division',t.details->>'division','jersey',t.details->>'jersey','custom',t.details->>'custom',
     'roster',case when u.team is null or u.team=t.ref then t.roster end,
     'details',case when u.kind='admin' or u.team=t.ref then t.details end) order by t.created desc)
     from teams t join events e on e.code=t.event
     where u.team is null or t.ref=u.team or exists(select 1 from games g where u.team in (g.home,g.away) and t.ref in (g.home,g.away))),'[]'),
   'games',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'home',g.home,'away',g.away,'venue',g.venue,'tip',g.tip,
      'status',g.status,'revision',g.revision,'homeScore',g.home_score,'awayScore',g.away_score,'clock',clock_data(g),
      'stats',case when u.team is null then g.stats else coalesce((select jsonb_agg(s) from jsonb_array_elements(g.stats) s where s->>'team'=u.team),'[]') end) order by tip desc)
      from games g where u.team is null or u.team in (g.home,g.away)),'[]'))
$$;

-- Keep the existing authentication and role checks in the internal router.
create or replace function court3.court3_action(op text,p jsonb,session_id text,client_id text)
returns jsonb language plpgsql security definer
set search_path=pg_catalog,court3,extensions as $$
declare
 u accounts; captain accounts; fixture games; practice boolean; e events; code text; secret text; login_id text:=lower(trim(p->>'login'));
 cap text; attempts_count int; v boolean; role_name text; game_id uuid;
begin
 if op in ('saveProfile','backupCode','issueReset','recover','changePassword') then
   return profile_action(op,p,session_id);
 end if;
 if op='event' then
   select * into e from events where events.code=p->>'event' and active;
   if not found or not (event_public(e)->>'accepting')::boolean then raise exception 'closedEvent';end if;
   return event_public(e);
 end if;
 if op in ('register','activate','login') then
   delete from limits where expires<now();
   delete from sessions where expires<now();
   insert into limits values(hash(op||client_id),1,now()+interval '10 minutes')
   on conflict(bucket) do update set attempts=limits.attempts+1 returning attempts into attempts_count;
   if attempts_count>(case when op='register' then 60 else 30 end) then return '{"error":"slowDown"}';end if;
   if not (coalesce(length(p->>'password'),0) between 10 and 72 and octet_length(p->>'password')<=72)
      then return '{"error":"passwordRule"}'; end if;
   if op='register' then
     cap:=register(p);
     select * into u from accounts where team=cap;
   elsif op='activate' then
     update accounts set password_hash=crypt(p->>'password',gen_salt('bf',11)),setup_hash=null,expires=null
       where setup_hash=hash(p->>'token') and enabled and expires>now() and password_hash is null returning * into u;
     if not found then return '{"error":"badInvite"}';end if;
   else
     select * into u from accounts where login=login_id and enabled for share;
     if crypt(p->>'password',coalesce(u.password_hash,gen_salt('bf',11))) is distinct from u.password_hash or u.password_hash is null then
       return '{"error":"badLogin"}';
     end if;
   end if;
   secret:=encode(gen_random_bytes(32),'hex');
   insert into sessions values(hash(secret),u.login,now()+interval '12 hours');
   return jsonb_build_object('session',secret,'ref',u.team,'role',u.kind);
 end if;
 if op='logout' then delete from sessions where fingerprint=hash(session_id);return '{}';end if;
 select a.* into u from accounts a join sessions s on s.account=a.login
 where s.fingerprint=hash(session_id) and s.expires>now() and a.enabled for share of a;
 if not found then return '{"error":"signIn"}';end if;
 if op='dashboard' then return dashboard(u);end if;
 if op in ('save','finalize','clock','clockRead') then return update_game(u,op,p);end if;
 if u.kind<>'admin' then raise exception 'denied';end if;
 if op='deleteTeam' then
   -- Use the same account -> team lock order as roster edits. The team lock
   -- serializes new game references while the linked-game check is running.
   select * into captain from accounts where team=p->>'ref' and kind='captain' for update;
   if not found or captain.user_id is distinct from (p->>'userId')::uuid
      or captain.revision is distinct from (p->>'revision')::int then raise exception 'conflict';end if;
   perform 1 from teams where ref=captain.team and event=p->>'event' for update;
   if not found then raise exception 'conflict';end if;
   if exists(select from games where captain.team in (home,away)) then return '{"error":"teamHasGames"}';end if;
   delete from sessions where account=captain.login;
   -- reset_mail cascades on account deletion, including any unexpired links.
   delete from accounts where user_id=captain.user_id;
   delete from teams where ref=captain.team;
   return '{}';
 elsif op='deleteGame' then
   select * into fixture from games where id=(p->>'id')::uuid for update;
   if not found or fixture.revision is distinct from (p->>'revision')::int
      or fixture.clock_version is distinct from (p->>'clockVersion')::int
      or fixture.status is distinct from p->>'status' then raise exception 'conflict';end if;
   select h.is_mock and a.is_mock into practice from teams h join teams a on a.event=h.event
     where h.ref=fixture.home and a.ref=fixture.away and h.event=p->>'event';
   if not found then raise exception 'conflict';end if;
   if not practice and (fixture.status<>'scheduled' or fixture.stats<>'[]' or fixture.home_score<>0
      or fixture.away_score<>0) then return '{"error":"gameProtected"}';end if;
   if not practice and (clock_data(fixture)->>'running')::boolean then return '{"error":"pauseBeforeDelete"}';end if;
   if practice and p->'confirmPractice' is distinct from 'true'::jsonb then raise exception 'conflict';end if;
   delete from games where id=fixture.id;
   return '{}';
 elsif op='editTeam' then
   return edit_team(p);
 elsif op='editUser' then
   return edit_user(u,p,session_id);
 elsif op in ('editEvent','createEvent') then
   return save_event(op,p);
 elsif op='toggleEvent' then
   update events set active=not active where events.code=p->>'event';
 elsif op='invite' then
   role_name:=p->>'role';
   if role_name is null or role_name not in ('referee','scorer','admin') or login_id !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@.]+$' or length(login_id)>180 then raise exception 'invalid';end if;
   secret:=encode(gen_random_bytes(32),'hex');
   insert into accounts(login,kind,setup_hash,expires) values(login_id,role_name,hash(secret),now()+interval '48 hours')
   on conflict(login) do update set setup_hash=excluded.setup_hash,expires=excluded.expires,kind=excluded.kind,enabled=true
     where accounts.kind=excluded.kind and accounts.password_hash is null and accounts.enabled;
   if not found then raise exception 'alreadyExists';end if;
   return jsonb_build_object('invite',secret);
 elsif op='toggleStaff' then
   update accounts set enabled=not enabled where login=login_id and login<>u.login and password_hash is not null returning enabled into v;
   if not found then raise exception 'denied';end if;
   delete from sessions where account=login_id;
 elsif op='schedule' then
   if not exists(select 1 from teams a join teams b on a.event=b.event where a.ref=p->>'home' and b.ref=p->>'away' and a.ref<>b.ref)
      or length(trim(p->>'venue')) not between 1 and 100 then raise exception 'matchError';end if;
   insert into games(home,away,venue,tip,duration,remaining)
   select p->>'home',p->>'away',trim(p->>'venue'),(p->>'tip')::timestamptz,minutes*60000,minutes*60000
   from events join teams on teams.event=events.code where teams.ref=p->>'home' returning id into game_id;
   return jsonb_build_object('id',game_id);
 else raise exception 'invalid';end if;
 return '{}';
end $$;
revoke all on function court3.court3_action(text,jsonb,text,text) from public,anon,authenticated,service_role;
commit;
