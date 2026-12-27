-- Run after 004_profiles.sql. Existing links, registrations and game clocks stay valid.
begin;
set local search_path=court3,pg_catalog,extensions;
alter table events
 add column format text not null default '3X3' check (format in ('1V1','3X3','5X5')),
 add column end_date date,
 add column opens_on date,
 add column closes_on date,
 add column fee numeric(10,2) check(fee>=0),
 add column team_limit int check(team_limit between 1 and 10000),
 add column minutes int not null default 10 check(minutes between 1 and 120),
 add column description text not null default '' check(length(description)<=500),
 add column logo text not null default '' check(logo='' or (length(logo)<=6800 and logo ~ '^/9j/[A-Za-z0-9+/]*={0,2}$')),
 add constraint valid_dates check ((end_date is null or event_date is not null) and
   coalesce(end_date>=event_date,true) and coalesce(opens_on<=closes_on,true)
   and coalesce(closes_on<=coalesce(end_date,event_date),true)
   and coalesce(opens_on<=coalesce(end_date,event_date),true));

create function court3.price_at_signup(e events,d jsonb) returns numeric language sql immutable
set search_path=pg_catalog,court3 as $$
 select coalesce(e.fee,(case when d->>'division'='pro' then array[700,700,600,600,500,400]
   else array[400,400,350,300,250,200] end)[1+(d->>'category')::int])
$$;
alter table teams add column signup_fee numeric(10,2);
update teams t set signup_fee=price_at_signup(e,t.details) from events e where t.event=e.code;
alter table teams alter column signup_fee set not null;

create function court3.event_public(e events) returns jsonb language sql stable
set search_path=pg_catalog,court3 as $$
 select (to_jsonb(e)-'created')||jsonb_build_object('remaining',e.team_limit-cnt,
   'accepting',e.active and (e.opens_on is null or day>=e.opens_on)
   and (e.closes_on is null or day<=e.closes_on) and (e.team_limit is null or cnt<e.team_limit))
 from (select count(*) cnt,(now() at time zone 'Asia/Riyadh')::date as day from teams where event=e.code) counts
$$;

create function court3.save_event(op text,p jsonb) returns jsonb language plpgsql
set search_path=pg_catalog,court3,extensions as $$
declare
 e events; old_format text; total int;
begin
 if coalesce(trim(p->>'title'),'')='' or (op='editEvent' and jsonb_typeof(p->'active') is distinct from 'boolean')
 then raise exception 'invalid';end if;
 if op='editEvent' then
   select * into e from events where code=p->>'event' for update;
   if not found or e.revision is distinct from (p->>'revision')::int then raise exception 'conflict';end if;
   old_format:=e.format;
 else
   insert into events(title) values(trim(p->>'title')) returning * into e;
 end if;
 -- Missing keys preserve settings for quick close/reopen and older clients.
 e.title:=trim(p->>'title');e.active:=coalesce((p->>'active')::boolean,true);
 e.format:=coalesce(p->>'format',e.format);
 e.venue:=trim(coalesce(p->>'venue',e.venue));
 e.description:=trim(coalesce(p->>'description',e.description));
 e.logo:=coalesce(p->>'logo',e.logo);
 e.minutes:=coalesce((p->>'minutes')::int,e.minutes);
 if p?'fee' then
   if coalesce(p->>'fee','') !~ '^([0-9]{1,8}([.][0-9]{1,2})?)?$' then raise exception 'invalid';end if;
   e.fee:=nullif(p->>'fee','')::numeric;
 end if;
 if p?'teamLimit' then e.team_limit:=nullif(p->>'teamLimit','')::int;end if;
 if p?'eventDate' then e.event_date:=nullif(p->>'eventDate','')::date;end if;
 if p?'endDate' then e.end_date:=nullif(p->>'endDate','')::date;end if;
 if p?'opensOn' then e.opens_on:=nullif(p->>'opensOn','')::date;end if;
 if p?'closesOn' then e.closes_on:=nullif(p->>'closesOn','')::date;end if;
 select count(*) into total from teams where event=e.code;
 if total>0 and old_format<>e.format then return '{"error":"formatLocked"}';end if;
 if total>e.team_limit then raise exception 'invalid';end if;
 update events set title=e.title,active=e.active,venue=e.venue,event_date=e.event_date,end_date=e.end_date,
  format=e.format,fee=e.fee,minutes=e.minutes,team_limit=e.team_limit,description=e.description,
  opens_on=e.opens_on,closes_on=e.closes_on,logo=e.logo where code=e.code;
 return jsonb_build_object('event',e.code);
end $$;

create function court3.roster_size(d jsonb,kind text) returns int language plpgsql immutable
set search_path=pg_catalog as $$
declare
 base int:=left(kind,1)::int;
 n int;
begin
 n:=coalesce((d->>'rosterSize')::int,base+case when d->'substitute'='true' then 1 else 0 end);
 if n not between base and (case when base=5 then 12 when base=3 then 4 else 1 end)
   or (n>base) is distinct from (d->>'substitute')::boolean then raise exception 'rosterError';end if;
 return n;
end $$;
create function court3.validated_roster(d jsonb,r text,today date,ids text[],kind text)
returns jsonb language plpgsql set search_path=pg_catalog,court3 as $$
declare
 k text; i int; n int; a int; cat int; birth date; kit int;
 used int[]:='{}'; rows jsonb:='[]'; addr text;
begin
 if jsonb_typeof(d) is distinct from 'object' or (d->>'category') !~ '^[0-5]$'
    or not (d ?& array['team','tag','city','division','category','jersey','payment','p1email','p1phone','substitute'])
    or (d->>'division') not in ('rec','pro') or (d->>'payment') !~ '^([012]|free)$'
    or (d->>'tag') !~ '^[A-Z]{3}$' or not (d @> '{"game":true,"start":true,"accept":true,"ids":true}')
    or (d->>'jersey' !~ '^[0-7]$' and not (d->>'jersey'='custom' and jsonb_typeof(d->'custom')='string' and coalesce(d->>'custom','') ~ '^#[A-Fa-f0-9]{6}$')) then raise exception 'invalid'; end if;
 foreach k in array array['team','tag','city','division','category','jersey','payment','p1email','p1phone'] loop
   if jsonb_typeof(d->k) is distinct from 'string' or length(trim(d->>k)) not between 1 and 80 then raise exception 'invalid'; end if;
 end loop;
 addr:=trim(d->>'p1email');
 if addr !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@.]+$' or
    regexp_replace(translate(d->>'p1phone','٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹','01234567890123456789'),'[ .()-]','','g') !~ '^\+?[0-9]{7,15}$'
    then raise exception 'invalid'; end if;
 if jsonb_typeof(d->'substitute') is distinct from 'boolean' then raise exception 'invalid';end if;
 cat:=(d->>'category')::int;
 n:=roster_size(d,kind);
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
   rows:=rows||jsonb_build_object('id',coalesce(ids[i],r||'-'||i),'name',trim(d->>(k||'name')),'number',kit,'position',(d->>(k||'position'))::int,'height',(d->>(k||'height'))::int);
 end loop;
 return rows;
end $$;
revoke all on function court3.validated_roster(jsonb,text,date,text[],text) from public,anon,authenticated;

create or replace function court3.register(p jsonb) returns text language plpgsql
set search_path=pg_catalog,court3,extensions as $$
declare
 d jsonb:=p->'details'; ev text:=p->>'event'; r text; existing teams; rows jsonb; e events;
begin
 select * into e from events where code=ev for update;
 if not found then raise exception 'closedEvent';end if;
 if coalesce(p->>'requestId','') !~ '^[a-f0-9-]{36}$' then raise exception 'invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended(p->>'requestId',3));
 select * into existing from teams where request_id=(p->>'requestId')::uuid;
 if found then
   if existing.event=ev and existing.details=d and exists(select 1 from accounts where team=existing.ref and password_hash=crypt(p->>'password',password_hash)) then return existing.ref;end if;
   raise exception 'conflict';
 end if;
 if not (event_public(e)->>'accepting')::boolean then raise exception 'closedEvent';end if;
 if p?'eventRevision' and (p->>'eventRevision')::int is distinct from e.revision then raise exception 'conflict';end if;
 loop
   r:=e.format||'-'||to_char(coalesce(e.event_date,current_date),'YYYY')||'-'||upper(substr(encode(gen_random_bytes(4),'hex'),1,4));
   exit when not exists(select 1 from teams where ref=r);
 end loop;
 if (d->>'payment'='free') is distinct from coalesce(e.fee=0,false) then raise exception 'invalid';end if;
 rows:=validated_roster(d,r,(now() at time zone 'Asia/Riyadh')::date,null,e.format);
 insert into teams(ref,event,request_id,roster,details,signup_fee) values (r,ev,(p->>'requestId')::uuid,rows,d,price_at_signup(e,d));
 insert into accounts(login,kind,team,password_hash) values(lower(r),'captain',r,crypt(p->>'password',gen_salt('bf',11)));
 return r;
end $$;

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
   'teams',coalesce((select jsonb_agg(jsonb_build_object('ref',t.ref,'event',t.event,'title',e.title,'format',e.format,'signupFee',t.signup_fee,'name',t.details->>'team','tag',t.details->>'tag',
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

create or replace function court3.edit_team(p jsonb) returns jsonb language plpgsql
set search_path=pg_catalog,court3,extensions as $$
declare
  a accounts; team_row teams; kind text; d jsonb:='{}'; fields jsonb:=p->'details';
  ids text[]; n int; i int; source int; new_captain int; key text;
  players jsonb; reset_login boolean; secret text;
begin
  select * into a from accounts where team=p->>'ref' and accounts.kind='captain' for update;
  if not found or a.revision is distinct from (p->>'revision')::int then raise exception 'conflict';end if;
  select * into strict team_row from teams where ref=a.team for update;
  if p->'renewOnly'='true'::jsonb then
    if a.password_hash is not null or not a.enabled then raise exception 'denied'; end if;
    reset_login:=true;
    d:=team_row.details;
  else
    if jsonb_typeof(fields) is distinct from 'object' or
       jsonb_typeof(fields->'substitute') is distinct from 'boolean' then raise exception 'invalid';end if;
    select format into kind from events where code=team_row.event;
    n:=roster_size(fields,kind);
    if fields?'rosterSize' then d:=jsonb_build_object('rosterSize',n);end if;
    new_captain:=(p->>'captain')::int;
    if new_captain is null or new_captain not between 1 and n then raise exception 'invalid';end if;
    if n<>jsonb_array_length(team_row.roster) then
      -- A submitted scoresheet must keep every player it references.
      perform 1 from games where a.team in (home,away) order by id for update;
      if exists(select from games where a.team in (home,away) and (status<>'scheduled' or stats<>'[]'))
        then raise exception 'rosterError';end if;
    end if;
    foreach key in array array['team','tag','city','division','category','jersey','payment','p1email','p1phone','substitute'] loop
      d:=d||jsonb_build_object(key,fields->key);
    end loop;
    if fields->>'jersey'='custom' then d:=d||jsonb_build_object('custom',fields->'custom');end if;
    foreach key in array array['game','start','accept','ids'] loop
      d:=d||jsonb_build_object(key,team_row.details->key);
    end loop;
    -- The first slot is the captain. Swap profiles and their existing IDs
    -- together. Client-supplied player IDs never determine attribution.
    for i in 1..n loop
      source:=case when i=1 then new_captain when i=new_captain then 1 else i end;
      ids[i]:=coalesce(team_row.roster->(source-1)->>'id',a.team||'-'||encode(gen_random_bytes(4),'hex'));
      foreach key in array array['name','number','height','dob','position'] loop
        d:=d||jsonb_build_object('p'||i||key,fields->('p'||source||key));
      end loop;
    end loop;
    if (d->>'payment'='free') is distinct from (team_row.signup_fee=0) then raise exception 'invalid';end if;
    players:=validated_roster(d,a.team,(team_row.created at time zone 'Asia/Riyadh')::date,ids,kind);
    reset_login:=new_captain<>1 or coalesce(p->'resetAccess'='true'::jsonb,false)
      or (a.password_hash is null and d->>'p1email' is distinct from team_row.details->>'p1email');
    update teams set details=d,roster=players where ref=a.team;
  end if;
  if reset_login then
    delete from sessions where account=a.login;
    if a.enabled then secret:=encode(gen_random_bytes(32),'hex');end if;
  end if;
  update accounts set display_name=d->>'p1name',
    avatar=case when new_captain<>1 then '' else avatar end,
    home_city=case when new_captain<>1 then '' else home_city end,
    password_hash=case when reset_login then null else password_hash end,
    setup_hash=case when reset_login then hash(secret) else setup_hash end,
    expires=case when not reset_login then expires when a.enabled then now()+interval '48 hours' end
    where login=a.login;
  return jsonb_build_object('invite',secret,'ref',a.team);
end $$;
revoke all on function court3.edit_team(jsonb) from public,anon,authenticated;

create or replace function public.court3_action(op text,p jsonb,session_id text,client_id text)
returns jsonb language plpgsql security definer
set search_path=pg_catalog,court3,extensions as $$
declare
 u accounts; e events; code text; secret text; login_id text:=lower(trim(p->>'login'));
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
 if op='editTeam' then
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
revoke all on function public.court3_action(text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.court3_action(text,jsonb,text,text) to service_role;

revoke all on function court3.price_at_signup(events,jsonb),court3.event_public(events),
 court3.save_event(text,jsonb),court3.roster_size(jsonb,text) from public,anon,authenticated;
drop function court3.validated_roster(jsonb,text,date,text[]);
commit;
