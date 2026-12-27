-- Run once in a PostgreSQL database with pgcrypto in extensions.
begin;
create schema court3;
revoke all on schema court3 from public, anon, authenticated;
set local search_path = court3, pg_catalog, extensions;

create table events (
  code text primary key default encode(gen_random_bytes(16),'hex'),
  title text not null check (length(title) between 1 and 80),
  active boolean not null default true, created timestamptz default now()
);
insert into events(code,title) values ('open','3X3 • 2026');

create table teams (
  ref text primary key, event text not null references events, request_id uuid not null unique,
  roster jsonb not null, details jsonb not null, created timestamptz not null default now()
);
create table accounts (
  login text primary key, kind text not null check(kind in ('admin','referee','scorer','captain')),
  team text unique references teams, password_hash text, setup_hash bytea unique, expires timestamptz,
  enabled boolean not null default true, check ((kind='captain')=(team is not null))
);
create table sessions (
  fingerprint bytea primary key, account text not null references accounts, expires timestamptz not null
);
create table limits (
  bucket bytea primary key, attempts integer not null, expires timestamptz not null
);
create table games (
  id uuid primary key default gen_random_uuid(), home text not null references teams,
  away text not null references teams, check (home<>away), venue text not null, tip timestamptz not null,
  status text not null default 'scheduled', revision int not null default 0,
  stats jsonb not null default '[]', home_score int not null default 0, away_score int not null default 0,
  duration int not null default 600000, remaining int not null default 600000,
  started timestamptz, clock_version int not null default 0, updated_by text references accounts
);
create index on games(home);
create index on games(away);
create index on teams(event);
create index on sessions(account);
create index on sessions(expires);
create index on limits(expires);
revoke all on all tables in schema court3 from public,anon,authenticated;

create function court3.hash(s text) returns bytea language sql immutable strict
set search_path=pg_catalog,extensions as $$ select digest(s,'sha256') $$;

create function court3.clock_data(g games) returns jsonb language sql stable
set search_path=pg_catalog,court3 as $$
  select jsonb_build_object('remaining',ms,'duration',g.duration,'running',g.started is not null and ms>0,'version',g.clock_version)
    from (select greatest(0,g.remaining-coalesce(extract(epoch from (now()-g.started))*1000,0))::int ms) c
$$;

-- One transaction creates the roster and its private captain account.
create function court3.register(p jsonb) returns text language plpgsql
set search_path=pg_catalog,court3,extensions as $$
declare
 d jsonb:=p->'details'; ev text:=p->>'event'; k text; i int; n int; a int; cat int; birth date;
 today date := (now() at time zone 'Asia/Riyadh')::date;
 kit int; used int[]:='{}'; rows jsonb:='[]'; r text; existing teams; addr text;
begin
 if not exists(select 1 from events where code=ev and active for share) then raise exception 'closedEvent'; end if;
 if jsonb_typeof(d) is distinct from 'object' or (d->>'category') !~ '^[0-5]$'
    or not (d ?& array['team','tag','city','division','category','jersey','payment','p1email','p1phone','substitute'])
    or (d->>'division') not in ('rec','pro') or (d->>'payment') !~ '^[012]$'
    or (d->>'tag') !~ '^[A-Z]{3}$' or not (d @> '{"game":true,"start":true,"accept":true,"ids":true}')
    or (d->>'jersey' !~ '^[0-7]$' and not (d->>'jersey'='custom' and coalesce(d->>'custom','') ~ '^#[A-Fa-f0-9]{6}$'))
    or coalesce(p->>'requestId','') !~ '^[a-f0-9-]{36}$' then raise exception 'invalid'; end if;
 foreach k in array array['team','tag','city','division','category','jersey','payment','p1email','p1phone'] loop
   if jsonb_typeof(d->k) is distinct from 'string' or length(trim(d->>k)) not between 1 and 80 then raise exception 'invalid'; end if;
 end loop;
 addr:=trim(d->>'p1email');
 if addr !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@.]+$' or
    regexp_replace(translate(d->>'p1phone','٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹','01234567890123456789'),'[ .()-]','','g') !~ '^\+?[0-9]{7,15}$'
    then raise exception 'invalid'; end if;
 if jsonb_typeof(d->'substitute') is distinct from 'boolean' then raise exception 'invalid';end if;
 cat:=(d->>'category')::int;
 n:=case when (d->>'substitute')::boolean then 4 else 3 end;
 perform pg_advisory_xact_lock(hashtextextended(p->>'requestId',3));
 select * into existing from teams where request_id=(p->>'requestId')::uuid;
 if found then
   if existing.event=ev and existing.details=d and exists(select 1 from accounts where team=existing.ref and password_hash=crypt(p->>'password',password_hash)) then return existing.ref;end if;
   raise exception 'conflict';
 end if;
 loop
   r:='3X3-2026-'||upper(substr(encode(gen_random_bytes(4),'hex'),1,4));
   exit when not exists(select 1 from teams where ref=r);
 end loop;
 for i in 1..n loop
   k:='p'||i;
   if jsonb_typeof(d->(k||'name')) is distinct from 'string' or length(trim(d->>(k||'name'))) not between 1 and 80 or
      coalesce(d->>(k||'number'),'') !~ '^[0-9]{1,2}$' or coalesce(d->>(k||'position'),'') !~ '^[0-4]$' or
      coalesce(d->>(k||'height'),'') !~ '^[0-9]{2,3}$' or (d->>(k||'height'))::int not between 50 and 280 or
      coalesce(d->>(k||'dob'),'') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'invalid'; end if;
   kit:=(d->>(k||'number'))::int;
   if kit=any(used) then raise exception 'duplicate';end if;
   used:=array_append(used,kit);
   birth:=(d->>(k||'dob'))::date;
   a:=extract(year from age(today,birth));
   if birth<date '1900-01-01' or birth>=today or (cat<2 and a<18) or (cat>=2 and a>=24-cat*2) then raise exception 'ageError';end if;
   rows:=rows||jsonb_build_object('id',r||'-'||i,'name',trim(d->>(k||'name')),'number',kit,'position',(d->>(k||'position'))::int,'height',(d->>(k||'height'))::int);
 end loop;
 insert into teams values (r,ev,(p->>'requestId')::uuid,rows,d,default);
 insert into accounts(login,kind,team,password_hash) values(lower(r),'captain',r,crypt(p->>'password',gen_salt('bf',11)));
 return r;
end $$;

create function court3.dashboard(u accounts) returns jsonb language sql stable
set search_path=pg_catalog,court3 as $$
 select jsonb_build_object(
   'login',u.login,'role',u.kind,'team',u.team,
   'events',case when u.kind='admin' then (select jsonb_agg(to_jsonb(e) order by created desc) from events e) end,
   'staff',case when u.kind='admin' then (select jsonb_agg(jsonb_build_object('login',login,'role',kind,'enabled',enabled,'pending',password_hash is null) order by login) from accounts where kind in ('referee','scorer')) end,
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

create function court3.update_game(u accounts, op text, p jsonb) returns jsonb language plpgsql
set search_path=pg_catalog,court3 as $$
declare
 g games; rowdata jsonb; s text; field text; points int; hs int:=0; aws int:=0;
 seen text[]:='{}'; required int; ms int; action text:=p->>'action'; result jsonb:='[]'; clean jsonb;
begin
 if u.kind not in ('admin','referee','scorer') then raise exception 'denied';end if;
 select * into g from games where id=(p->>'id')::uuid for update;
 if not found then raise exception 'invalid';end if;
 if op='clockRead' then return clock_data(g);end if;
 if g.status='finished' and (u.kind<>'admin' or op='clock') then raise exception 'locked';end if;
 if op='clock' then
   if g.clock_version is distinct from (p->>'version')::int then raise exception 'conflict';end if;
   ms:=(clock_data(g)->>'remaining')::int;
   if action='reset' then
     if coalesce(p->>'minutes','') !~ '^[0-9]{1,3}$' or (p->>'minutes')::int not between 1 and 120 then raise exception 'invalid';end if;
     ms:=(p->>'minutes')::int*60000;g.duration:=ms;
   elsif action='play' then
     if ms=0 then raise exception 'expiredClock';end if;
   elsif action is distinct from 'pause' then raise exception 'invalid';end if;
   update games set duration=g.duration,remaining=ms,started=case when action='play' then now() end,
     clock_version=clock_version+1,updated_by=u.login where id=g.id returning * into g;
   return clock_data(g);
 end if;
 if g.revision is distinct from (p->>'revision')::int then raise exception 'conflict';end if;
 select sum(jsonb_array_length(roster)) into required from teams where ref in (g.home,g.away);
 if jsonb_typeof(p->'stats') is distinct from 'array' or jsonb_array_length(p->'stats')<>required then raise exception 'rosterError';end if;
 for rowdata in select * from jsonb_array_elements(p->'stats') loop
   s:=rowdata->>'id';
   if s=any(seen) or not exists(select 1 from teams t,jsonb_array_elements(t.roster) player
     where t.ref in (g.home,g.away) and t.ref=rowdata->>'team' and player->>'id'=s) then raise exception 'rosterError';end if;
   seen:=array_append(seen,s);
   clean:=jsonb_build_object('id',s,'team',rowdata->>'team');
   foreach field in array array['min','pts','reb','ast','stl','blk','to','fls'] loop
     if coalesce(rowdata->>field,'') !~ '^[0-9]{1,3}$' then raise exception 'invalid';end if;
     clean:=clean||jsonb_build_object(field,(rowdata->>field)::int);
   end loop;
   result:=result||clean;
   points:=(rowdata->>'pts')::int;
   if rowdata->>'team'=g.home then hs:=hs+points;else aws:=aws+points;end if;
 end loop;
 update games set stats=result,home_score=hs,away_score=aws,revision=revision+1,updated_by=u.login,
   status=case when op='finalize' or g.status='finished' then 'finished' else 'live' end,
   remaining=case when op='finalize' then (clock_data(g)->>'remaining')::int else remaining end,
   started=case when op='finalize' then null else started end,
   clock_version=clock_version+case when op='finalize' then 1 else 0 end
 where id=g.id;
 return dashboard(u);
end $$;

-- Only the backend may invoke this function. Sessions are random bearer values,
-- stored as hashes. Account roles never come from the client.
create function public.court3_action(op text,p jsonb,session_id text,client_id text)
returns jsonb language plpgsql security definer
set search_path=pg_catalog,court3,extensions as $$
declare
 u accounts; e events; code text; secret text; login_id text:=lower(trim(p->>'login'));
 cap text; attempts_count int; v boolean; role_name text; game_id uuid;
begin
 if op='event' then
   select * into e from events where events.code=p->>'event' and active;
   if not found then raise exception 'closedEvent';end if;
   return jsonb_build_object('title',e.title);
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
     select * into u from accounts where login=login_id and enabled;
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
 where s.fingerprint=hash(session_id) and s.expires>now() and a.enabled;
 if not found then return '{"error":"signIn"}';end if;
 if op='dashboard' then return dashboard(u);end if;
 if op in ('save','finalize','clock','clockRead') then return update_game(u,op,p);end if;
 if u.kind<>'admin' then raise exception 'denied';end if;
 if op='createEvent' then
   insert into events(title) values(trim(p->>'title')) returning * into e;
   return jsonb_build_object('event',e.code);
 elsif op='toggleEvent' then
   update events set active=not active where events.code=p->>'event';
 elsif op='invite' then
   role_name:=p->>'role';
   if role_name not in ('referee','scorer') or login_id !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@.]+$' or length(login_id)>180 then raise exception 'invalid';end if;
   secret:=encode(gen_random_bytes(32),'hex');
   insert into accounts(login,kind,setup_hash,expires) values(login_id,role_name,hash(secret),now()+interval '48 hours')
   on conflict(login) do update set setup_hash=excluded.setup_hash,expires=excluded.expires,kind=excluded.kind,enabled=true
     where accounts.kind in ('referee','scorer') and accounts.password_hash is null;
   if not found then raise exception 'alreadyExists';end if;
   return jsonb_build_object('invite',secret);
 elsif op='toggleStaff' then
   update accounts set enabled=not enabled where login=login_id and kind in ('referee','scorer') returning enabled into v;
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
revoke all on all functions in schema court3 from public,anon,authenticated;
commit;
