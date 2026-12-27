-- Optional fallback for pending staff accounts. No shared password or default.
begin;
set local search_path=pg_catalog,court3,extensions;
alter table accounts add column temporary_hash text,
  add constraint pending_temporary check (temporary_hash is null or
    (enabled and team is null and password_hash is null and setup_hash is null and expires is not null));

-- Inviting again, disabling, changing identity or setting a password revokes the fallback.
create function court3.clear_temporary() returns trigger language plpgsql
set search_path=pg_catalog as $$
begin
 if new.password_hash is not null or new.setup_hash is not null or not new.enabled
    or old.login<>new.login or old.kind<>new.kind then new.temporary_hash:=null; end if;
 return new;
end $$;
revoke all on function court3.clear_temporary() from public,anon,authenticated,service_role;
create trigger clear_temporary before update on accounts for each row
  when (old.temporary_hash is not null) execute function court3.clear_temporary();

-- Preserve the 009 router, extending only the login branch. No session is
-- issued until a different permanent password has been saved atomically.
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
   insert into limits values(hash(op||case when op='login' then coalesce(login_id,'') else client_id end),1,now()+interval '10 minutes')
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
     select * into u from accounts where login=login_id and enabled for update;
     if u.temporary_hash is not null then
       if attempts_count>5 then return '{"error":"slowDown"}';end if;
       if u.expires<=now() or crypt(p->>'password',u.temporary_hash) is distinct from u.temporary_hash then
         return '{"error":"badLogin"}';
       end if;
       if not (p?'newPassword') then return '{"changeRequired":true}';end if;
       if jsonb_typeof(p->'newPassword') is distinct from 'string'
          or length(p->>'newPassword') not between 10 and 72 or octet_length(p->>'newPassword')>72
          then return '{"error":"passwordRule"}';end if;
       if p->>'newPassword'=p->>'password' then return '{"error":"samePassword"}';end if;
       update accounts set password_hash=crypt(p->>'newPassword',gen_salt('bf',11)),expires=null
         where user_id=u.user_id;
       delete from sessions where account=u.login;
     elsif crypt(p->>'password',coalesce(u.password_hash,gen_salt('bf',11))) is distinct from u.password_hash or u.password_hash is null then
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
