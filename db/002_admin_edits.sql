-- Apply after tournament.sql. Existing links, team references and stats stay intact.
begin;
set local search_path = court3, pg_catalog, extensions;

alter table events add column venue text not null default '' check (length(venue)<=100),
  add column event_date date, add column revision integer not null default 0;
alter table accounts add column display_name text not null default '' check (length(display_name)<=80),
  add column user_id uuid not null default gen_random_uuid() unique,
  add column revision integer not null default 0;

-- Login names are editable. Keep historical scorer attribution and the current
-- administrator's session connected when a login changes.
alter table games drop constraint games_updated_by_fkey,
  add constraint games_updated_by_fkey foreign key(updated_by) references accounts(login) on update cascade;
alter table sessions drop constraint sessions_account_fkey,
  add constraint sessions_account_fkey foreign key(account) references accounts(login) on update cascade;

create function court3.advance_revision() returns trigger language plpgsql
set search_path=pg_catalog as $$
begin
  new.revision:=old.revision+1;
  return new;
end $$;
create trigger account_revision before update on accounts for each row execute function advance_revision();
create trigger event_revision before update on events for each row execute function advance_revision();

create function court3.edit_user(actor accounts,p jsonb,session_id text) returns jsonb language plpgsql
set search_path=pg_catalog,court3,extensions as $$
declare
  target accounts;
  new_login text:=lower(trim(p->>'email'));
  new_name text:=trim(coalesce(p->>'displayName',''));
  new_kind text:=p->>'role';
  new_enabled boolean;
  phone text:=trim(p->>'phone');
  secret text;
begin
  if actor.kind is distinct from 'admin' then raise exception 'denied';end if;
  select * into target from accounts where user_id=(p->>'userId')::uuid for update;
  if not found or target.revision is distinct from (p->>'revision')::int then raise exception 'conflict';end if;
  if coalesce(new_login,'') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@.]+$'
      or length(new_login)>180 or length(new_name)>80
      or jsonb_typeof(p->'enabled') is distinct from 'boolean' then raise exception 'invalid';end if;
  new_enabled:=(p->>'enabled')::boolean;
  if actor.user_id=target.user_id and (new_kind is distinct from 'admin' or not new_enabled)
    then raise exception 'denied';end if;

  if target.kind='captain' then
    if new_kind is distinct from 'captain' then raise exception 'denied';end if;
    if new_name='' or length(new_login)>80 or length(phone)>80 or
      regexp_replace(translate(coalesce(phone,''),'٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹','01234567890123456789'),'[ .()-]','','g') !~ '^\+?[0-9]{7,15}$'
      then raise exception 'invalid';end if;
    update teams set details=details||jsonb_build_object('p1name',new_name,'p1email',new_login,'p1phone',phone),
      roster=jsonb_set(roster,'{0,name}',to_jsonb(new_name)) where ref=target.team;
    new_login:=target.login;
  elsif new_kind is null or new_kind not in ('admin','referee','scorer') then
    raise exception 'invalid';
  elsif exists(select 1 from accounts where login=new_login and user_id<>target.user_id) then
    raise exception 'alreadyExists';
  end if;

  if target.password_hash is null and new_enabled and
    (new_login<>target.login or new_kind<>target.kind or not target.enabled) then
    secret:=encode(gen_random_bytes(32),'hex');
  end if;
  if new_login<>target.login or new_kind<>target.kind or not new_enabled then
    delete from sessions where account=target.login and fingerprint<>hash(session_id);
  end if;
  update accounts set login=new_login,display_name=new_name,kind=new_kind,enabled=new_enabled,
    setup_hash=case when not new_enabled then null when secret is not null then hash(secret) else setup_hash end,
    expires=case when not new_enabled then null when secret is not null then now()+interval '48 hours' else expires end
    where user_id=target.user_id;
  return jsonb_build_object('invite',secret);
exception when unique_violation then raise exception 'alreadyExists';
end $$;
revoke all on function court3.edit_user(accounts,jsonb,text),court3.advance_revision() from public,anon,authenticated;

create or replace function court3.dashboard(u accounts) returns jsonb language sql stable
set search_path=pg_catalog,court3 as $$
 select jsonb_build_object(
   'login',u.login,'displayName',u.display_name,'role',u.kind,'team',u.team,
   'events',case when u.kind='admin' then (select jsonb_agg(to_jsonb(e) order by created desc) from events e) end,
   'staff',case when u.kind='admin' then (
     select jsonb_agg(jsonb_build_object(
        'userId',a.user_id,'revision',a.revision,'login',a.login,'role',a.kind,'team',a.team,
        'displayName',coalesce(t.details->>'p1name',a.display_name),
        'email',coalesce(t.details->>'p1email',a.login),'phone',t.details->>'p1phone',
        'enabled',a.enabled,'pending',a.password_hash is null)
        order by a.team is not null, a.login=u.login desc, a.login)
     from accounts a left join teams t on a.team=t.ref) end,
   'teams',coalesce((select jsonb_agg(jsonb_build_object('ref',t.ref,'event',t.event,'title',e.title,'name',t.details->>'team','tag',t.details->>'tag',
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

create or replace function public.court3_action(op text,p jsonb,session_id text,client_id text)
returns jsonb language plpgsql security definer
set search_path=pg_catalog,court3,extensions as $$
declare
 u accounts; e events; code text; secret text; login_id text:=lower(trim(p->>'login'));
 cap text; attempts_count int; v boolean; role_name text; game_id uuid;
begin
 if op='event' then
   select * into e from events where events.code=p->>'event' and active;
   if not found then raise exception 'closedEvent';end if;
   return jsonb_build_object('title',e.title,'venue',e.venue,'event_date',e.event_date);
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
 if op='editUser' then
   return edit_user(u,p,session_id);
 elsif op='editEvent' then
   if coalesce(trim(p->>'title'),'')='' or jsonb_typeof(p->'active') is distinct from 'boolean'
     then raise exception 'invalid';end if;
   update events set title=trim(p->>'title'),venue=trim(coalesce(p->>'venue','')),
       event_date=nullif(p->>'eventDate','')::date,active=(p->>'active')::boolean
     where events.code=p->>'event' and revision=(p->>'revision')::int returning * into e;
   if not found then raise exception 'conflict';end if;
   return jsonb_build_object('event',e.code);
 elsif op='createEvent' then
   insert into events(title) values(trim(p->>'title')) returning * into e;
   return jsonb_build_object('event',e.code);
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
   insert into games(home,away,venue,tip) values(p->>'home',p->>'away',trim(p->>'venue'),(p->>'tip')::timestamptz) returning id into game_id;
   return jsonb_build_object('id',game_id);
 else raise exception 'invalid';end if;
 return '{}';
end $$;
revoke all on function public.court3_action(text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.court3_action(text,jsonb,text,text) to service_role;

commit;
