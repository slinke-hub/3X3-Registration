-- Apply after 003_team_management.sql. All personal fields are private to the
-- current user except the existing directory and registered captain details.
begin;
set local search_path=court3,pg_catalog,extensions;
alter table accounts
  add column contact_phone text not null default '' check(length(contact_phone)<=80),
  add column home_city text not null default '' check(length(home_city)<=80),
  add column avatar text not null default '' check(length(avatar)<=6800),
  add column backup_hash bytea,
  add column reset_hash bytea,
  add column reset_expires timestamptz;

-- A new password, disabled account or change in privileges invalidates all
-- outstanding recovery credentials, including after a captain transfer.
create function court3.clear_recovery() returns trigger language plpgsql
set search_path=pg_catalog as $$
begin
 if old.password_hash is distinct from new.password_hash or not new.enabled or old.kind<>new.kind then
   new.backup_hash:=null;
   new.reset_hash:=null;
   new.reset_expires:=null;
 elsif old.login<>new.login then
   new.reset_hash:=null;
   new.reset_expires:=null;
 end if;
 return new;
end $$;
create trigger clear_recovery before update on accounts for each row execute function clear_recovery();

create function court3.my_profile(u accounts) returns jsonb language sql stable
set search_path=pg_catalog,court3 as $$
 select jsonb_build_object('userId',u.user_id,'revision',u.revision,
  'name',coalesce(t.details->>'p1name',u.display_name),
  'email',coalesce(t.details->>'p1email',u.login),
  'phone',coalesce(t.details->>'p1phone',u.contact_phone),
  'city',u.home_city,'photo',u.avatar,'hasBackup',u.backup_hash is not null)
 from (select 1) dummy left join teams t on t.ref=u.team
$$;

create function court3.profile_action(op text,p jsonb,session_id text) returns jsonb
language plpgsql set search_path=pg_catalog,court3,extensions as $$
declare
 u accounts; recipient accounts; login_id text:=lower(trim(p->>'login'));
 new_email text:=lower(trim(p->>'email')); new_name text:=trim(p->>'name');
 new_phone text:=trim(coalesce(p->>'phone','')); new_city text:=trim(coalesce(p->>'city',''));
 photo text:=coalesce(p->>'photo',''); current_pw text:=p->>'currentPassword'; new_pw text:=p->>'password';
 code text:=lower(regexp_replace(coalesce(p->>'code',''),'[[:space:]-]','','g'));
 bucket_key bytea; attempts_count int; secret text; change_email boolean:=false;
begin
 if op='recover' then
    if coalesce(login_id,'')='' or length(login_id)>180 or code !~ '^[a-f0-9]{32}$'
       then return '{"error":"invalidCode"}';end if;
    bucket_key:=hash('recover:'||login_id);
 else
    select a.* into u from accounts a join sessions s on s.account=a.login
      where s.fingerprint=hash(session_id) and s.expires>now() and a.enabled for update of a;
    if not found or not exists(select 1 from sessions where fingerprint=hash(session_id)
      and account=u.login and expires>now()) then return '{"error":"signIn"}';end if;
    if p->>'userId' is distinct from u.user_id::text or (p->>'revision')::int is distinct from u.revision
      then raise exception 'conflict';end if;
    if op='issueReset' and u.kind<>'admin' then raise exception 'denied';end if;
    if op='saveProfile' then
      change_email:=new_email is distinct from lower(trim(my_profile(u)->>'email'));
    end if;
    bucket_key:=hash('reauth:'||u.user_id::text);
 end if;

 if op<>'saveProfile' or change_email then
   delete from limits where expires<now();
   insert into limits values(bucket_key,1,now()+interval '10 minutes')
    on conflict(bucket) do update set attempts=limits.attempts+1 returning attempts into attempts_count;
   if attempts_count>10 then return '{"error":"slowDown"}';end if;
   if op='recover' then
     select * into u from accounts where login=login_id and enabled and password_hash is not null for update;
     if not found or not coalesce(hash(code)=u.backup_hash or
          (hash(code)=u.reset_hash and u.reset_expires>now()),false)
       then return '{"error":"invalidCode"}';end if;
   elsif current_pw is null or octet_length(current_pw)>72 or u.password_hash is null
      or crypt(current_pw,u.password_hash) is distinct from u.password_hash
     then return '{"error":"wrongPassword"}';end if;
   delete from limits where bucket=bucket_key;
 end if;

 if op='saveProfile' then
   if new_name is null or (u.team is not null and new_name='') or length(new_name)>80 or length(new_city)>80
      or coalesce(new_email,'') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@.]+$'
      or length(new_email)>180 or (u.team is not null and length(new_email)>80)
      or not(p ?& array['phone','city','photo']) then raise exception 'invalid';end if;
   if (u.team is not null or new_phone<>'') and (length(new_phone)>80 or
      regexp_replace(translate(new_phone,'٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹','01234567890123456789'),'[ .()-]','','g') !~ '^\+?[0-9]{7,15}$')
      then return '{"error":"badPhone"}';end if;
   if photo<>'' and (length(photo)>6800 or photo !~ '^/9j/[A-Za-z0-9+/]*={0,2}$' or length(photo)%4<>0)
      then return '{"error":"photoError"}';end if;
   if u.team is not null then
     update teams set details=details||jsonb_build_object('p1name',new_name,'p1email',new_email,'p1phone',new_phone),
       roster=jsonb_set(roster,'{0,name}',to_jsonb(new_name)) where ref=u.team;
   end if;
   update accounts set login=case when team is null then new_email else login end,
     display_name=new_name,contact_phone=case when team is null then new_phone else '' end,
     home_city=new_city,avatar=photo,reset_hash=case when change_email then null else reset_hash end
     where user_id=u.user_id returning * into u;
   if not change_email then return '{}';end if;
 elsif op='backupCode' then
   secret:=encode(gen_random_bytes(16),'hex');
   update accounts set backup_hash=hash(secret) where user_id=u.user_id;
   return jsonb_build_object('code',secret);
 elsif op='issueReset' then
   select * into recipient from accounts where user_id=(p->>'target')::uuid and user_id<>u.user_id
      and password_hash is not null and enabled for update;
   if not found or recipient.revision is distinct from (p->>'targetRevision')::int then raise exception 'conflict';end if;
   secret:=encode(gen_random_bytes(16),'hex');
   update accounts set reset_hash=hash(secret),reset_expires=now()+interval '30 minutes'
      where user_id=recipient.user_id;
   return jsonb_build_object('code',secret);
 elsif op in ('recover','changePassword') then
   if coalesce(length(new_pw),0) not between 10 and 72 or octet_length(new_pw)>72
     then return '{"error":"passwordRule"}';end if;
   if crypt(new_pw,u.password_hash)=u.password_hash then return '{"error":"samePassword"}';end if;
   update accounts set password_hash=crypt(new_pw,gen_salt('bf',11)) where user_id=u.user_id;
 else raise exception 'invalid';end if;

 -- Rotate the active cookie on password or email changes. Recovery also signs
 -- out all prior sessions before returning a fresh session to this browser.
 delete from sessions where account=u.login;
 secret:=encode(gen_random_bytes(32),'hex');
 insert into sessions values(hash(secret),u.login,now()+interval '12 hours');
 return jsonb_build_object('session',secret,'ref',u.team,'role',u.kind);
exception when unique_violation then raise exception 'alreadyExists';
end $$;
revoke all on function court3.clear_recovery(),court3.my_profile(accounts),
 court3.profile_action(text,jsonb,text) from public,anon,authenticated;

create or replace function court3.dashboard(u accounts) returns jsonb language sql stable
set search_path=pg_catalog,court3 as $$
 select jsonb_build_object(
   'profile',my_profile(u),'login',u.login,'displayName',u.display_name,'role',u.kind,'team',u.team,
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

create or replace function court3.edit_team(p jsonb) returns jsonb language plpgsql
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
