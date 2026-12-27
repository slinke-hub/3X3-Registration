-- Keep existing tournaments open to both divisions until an admin changes them.
begin;
set local search_path=pg_catalog,court3,extensions;
alter table events add column enabled_divisions jsonb not null default '["rec","pro"]'
  check (enabled_divisions in ('[]'::jsonb,'["rec"]'::jsonb,'["pro"]'::jsonb,'["rec","pro"]'::jsonb));

create or replace function court3.event_public(e events) returns jsonb language sql stable
set search_path=pg_catalog,court3 as $$
 with counts as (
   select count(*) cnt,(now() at time zone 'Asia/Riyadh')::date as day from teams where event=e.code
 ), availability as (
   select cnt, case
     when not e.active then 'tournamentOff'
     when e.enabled_divisions='[]'::jsonb then 'divisionsOff'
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
 if p?'enabledDivisions' then
   if jsonb_typeof(p->'enabledDivisions') is distinct from 'array'
      or not (p->'enabledDivisions' <@ '["rec","pro"]'::jsonb)
      then raise exception 'invalid';end if;
   -- Normalize duplicates and preserve the display order.
   select coalesce(jsonb_agg(id order by position),'[]'::jsonb)
     into e.enabled_divisions from (values ('rec',1),('pro',2)) as choices(id,position)
     where p->'enabledDivisions' ? id;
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
  opens_on=e.opens_on,closes_on=e.closes_on,logo=e.logo,enabled_categories=e.enabled_categories,
  enabled_divisions=e.enabled_divisions where code=e.code;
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
 if not coalesce(e.enabled_divisions ? (d->>'division'),false) then raise exception 'conflict';end if;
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

commit;
