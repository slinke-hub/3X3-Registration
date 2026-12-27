-- Public discovery and category availability share the same eligibility
-- checks as tournament QR codes and final registration.
begin;
set local search_path=pg_catalog,court3,extensions;
alter table events add column enabled_categories jsonb not null default '["0","1","2","3","4","5"]'
  check (jsonb_typeof(enabled_categories)='array' and enabled_categories <@ '["0","1","2","3","4","5"]'::jsonb);

create or replace function court3.event_public(e events) returns jsonb language sql stable
set search_path=pg_catalog,court3 as $$
 with counts as (
   select count(*) cnt,(now() at time zone 'Asia/Riyadh')::date as day from teams where event=e.code
 ), availability as (
   select cnt, case
     when not e.active then 'tournamentOff'
     when e.enabled_categories='[]'::jsonb then 'categoriesOff'
     when day<e.opens_on then 'opensLater'
     when day>e.closes_on then 'closedStatus'
     when cnt>=e.team_limit then 'eventFull'
     else 'openStatus' end as status
   from counts
 )
 select (to_jsonb(e)-'created')||jsonb_build_object('remaining',e.team_limit-cnt,
   'accepting',status='openStatus','availability',status) from availability
$$;

create or replace function court3.save_event(op text,p jsonb) returns jsonb language plpgsql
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
 if p?'enabledCategories' then
   if jsonb_typeof(p->'enabledCategories') is distinct from 'array'
      or not (p->'enabledCategories' <@ '["0","1","2","3","4","5"]'::jsonb)
      then raise exception 'invalid';end if;
   select coalesce(jsonb_agg(distinct category order by category),'[]'::jsonb)
     into e.enabled_categories from jsonb_array_elements(p->'enabledCategories') as choices(category);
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
  opens_on=e.opens_on,closes_on=e.closes_on,logo=e.logo,enabled_categories=e.enabled_categories where code=e.code;
 return jsonb_build_object('event',e.code);
end $$;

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
 if not coalesce(e.enabled_categories ? (d->>'category'),false) then raise exception 'conflict';end if;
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

create or replace function public.court3_action(op text,p jsonb,session_id text,client_id text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,court3 as $$
declare
 result jsonb;
 recipient accounts;
 delivery jsonb;
begin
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
