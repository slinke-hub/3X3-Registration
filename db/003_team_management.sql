-- Apply after 002_admin_edits.sql. No existing registration is rewritten.
begin;
set local search_path=court3,pg_catalog,extensions;

-- Registration and corrections use the same validation rules. For corrections
-- use the original registration date, so a birthday does not change eligibility.
create function court3.validated_roster(d jsonb,r text,today date,ids text[])
returns jsonb language plpgsql set search_path=pg_catalog,court3 as $$
declare
 k text; i int; n int; a int; cat int; birth date; kit int;
 used int[]:='{}'; rows jsonb:='[]'; addr text;
begin
 if jsonb_typeof(d) is distinct from 'object' or (d->>'category') !~ '^[0-5]$'
    or not (d ?& array['team','tag','city','division','category','jersey','payment','p1email','p1phone','substitute'])
    or (d->>'division') not in ('rec','pro') or (d->>'payment') !~ '^[012]$'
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
 n:=case when (d->>'substitute')::boolean then 4 else 3 end;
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
revoke all on function court3.validated_roster(jsonb,text,date,text[]) from public,anon,authenticated;

create or replace function court3.register(p jsonb) returns text language plpgsql
set search_path=pg_catalog,court3,extensions as $$
declare
 d jsonb:=p->'details'; ev text:=p->>'event'; r text; existing teams; rows jsonb;
begin
 if not exists(select 1 from events where code=ev and active for share) then raise exception 'closedEvent';end if;
 if coalesce(p->>'requestId','') !~ '^[a-f0-9-]{36}$' then raise exception 'invalid';end if;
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
 rows:=validated_roster(d,r,(now() at time zone 'Asia/Riyadh')::date,null);
 insert into teams values (r,ev,(p->>'requestId')::uuid,rows,d,default);
 insert into accounts(login,kind,team,password_hash) values(lower(r),'captain',r,crypt(p->>'password',gen_salt('bf',11)));
 return r;
end $$;

-- Captain contact and roster edits share the team account's revision. Lock it
-- first, as edit_user does, so neither editor can overwrite a newer change.
create function court3.edit_team(p jsonb) returns jsonb language plpgsql
set search_path=pg_catalog,court3,extensions as $$
declare
  a accounts; team_row teams; d jsonb:='{}'; fields jsonb:=p->'details';
  ids text[]; n int; i int; source int; new_captain int; key text;
  players jsonb; reset_login boolean; secret text;
begin
  select * into a from accounts where team=p->>'ref' and kind='captain' for update;
  if not found or a.revision is distinct from (p->>'revision')::int then raise exception 'conflict';end if;
  select * into strict team_row from teams where ref=a.team for update;
  if p->'renewOnly'='true'::jsonb then
    if a.password_hash is not null or not a.enabled then raise exception 'denied'; end if;
    reset_login:=true;
    d:=team_row.details;
  else
    if jsonb_typeof(fields) is distinct from 'object' or
       jsonb_typeof(fields->'substitute') is distinct from 'boolean' then raise exception 'invalid';end if;
    n:=case when (fields->>'substitute')::boolean then 4 else 3 end;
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
    players:=validated_roster(d,a.team,(team_row.created at time zone 'Asia/Riyadh')::date,ids);
    reset_login:=new_captain<>1 or coalesce(p->'resetAccess'='true'::jsonb,false)
      or (a.password_hash is null and d->>'p1email' is distinct from team_row.details->>'p1email');
    update teams set details=d,roster=players where ref=a.team;
  end if;
  if reset_login then
    delete from sessions where account=a.login;
    if a.enabled then secret:=encode(gen_random_bytes(32),'hex');end if;
  end if;
  update accounts set display_name=d->>'p1name',
    password_hash=case when reset_login then null else password_hash end,
    setup_hash=case when reset_login then hash(secret) else setup_hash end,
    expires=case when not reset_login then expires when a.enabled then now()+interval '48 hours' end
    where login=a.login;
  return jsonb_build_object('invite',secret,'ref',a.team);
end $$;
revoke all on function court3.edit_team(jsonb) from public,anon,authenticated;

-- A pending captain invitation must also rotate on email changes in Users.
create or replace function court3.edit_user(actor accounts,p jsonb,session_id text) returns jsonb language plpgsql
set search_path=pg_catalog,court3,extensions as $$
declare
  target accounts;
  new_login text:=lower(trim(p->>'email'));
  new_name text:=trim(coalesce(p->>'displayName',''));
  new_kind text:=p->>'role';
  new_enabled boolean;
  phone text:=trim(p->>'phone');
  secret text;
  changed_contact boolean:=false;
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
    select details->>'p1email' is distinct from new_login into changed_contact from teams where ref=target.team;
    update teams set details=details||jsonb_build_object('p1name',new_name,'p1email',new_login,'p1phone',phone),
      roster=jsonb_set(roster,'{0,name}',to_jsonb(new_name)) where ref=target.team;
    new_login:=target.login;
  elsif new_kind is null or new_kind not in ('admin','referee','scorer') then
    raise exception 'invalid';
  elsif exists(select 1 from accounts where login=new_login and user_id<>target.user_id) then
    raise exception 'alreadyExists';
  end if;

  if target.password_hash is null and new_enabled and
    (new_login<>target.login or new_kind<>target.kind or not target.enabled or changed_contact) then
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
 if op='editTeam' then
   return edit_team(p);
 elsif op='editUser' then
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
   insert into events(title,event_date,venue)
     values(trim(p->>'title'),nullif(p->>'eventDate','')::date,trim(coalesce(p->>'venue',''))) returning * into e;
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
