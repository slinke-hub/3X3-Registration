-- Run locally after 012. No live accounts or mail.
begin;
set local search_path=pg_catalog,court3,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 actor text:=gen_random_uuid()::text;
 address text:='divisions@example.invalid';
 ev text;
 other text;
 config jsonb;
 data jsonb;
 receipt text;
 response jsonb;
begin
 insert into accounts(login,kind) values(address,'admin');
 insert into sessions values(hash(actor),address,now()+interval '1 hour');
 ev:=public.court3_action('createEvent','{"title":"Pro","enabledDivisions":["pro"],"enabledCategories":["0"]}',actor,'')->>'event';
 other:=public.court3_action('createEvent','{"title":"Both"}',actor,'')->>'event';
 assert (select enabled_divisions='["rec","pro"]'::jsonb from events where code=other);
 response:=public.court3_action('event',jsonb_build_object('event',ev),'','');
 assert response->'enabled_divisions'='["pro"]'::jsonb;
 data:='{"team":"Test","tag":"TST","city":"Riyadh","division":"rec","category":"0",
   "jersey":"1","payment":"0","substitute":false,"game":true,"start":true,"ids":true,"accept":true,
   "p1email":"first@example.test","p1phone":"0500000000",
   "p1name":"First","p1number":"5","p1height":"165","p1dob":"1995-05-12","p1position":"1",
   "p2name":"Second","p2number":"22","p2height":"190","p2dob":"1998-06-17","p2position":"4",
   "p3name":"Third","p3number":"37","p3height":"180","p3dob":"1996-07-24","p3position":"2"}';
 begin
   perform register(jsonb_build_object('event',ev,'details',data,'requestId',gen_random_uuid(),'password',gen_random_uuid()));
   raise exception 'Disabled division accepted';
 exception when raise_exception then if sqlerrm<>'conflict' then raise;end if;end;
 data:=data||'{"division":"pro"}'::jsonb;
 receipt:=register(jsonb_build_object('event',ev,'details',data,'requestId',gen_random_uuid(),'password',gen_random_uuid()));
 assert (select signup_fee=700 from teams where ref=receipt);
 config:=jsonb_build_object('event',ev,'revision',response->'revision','title','Pro','active',true);
 begin
   perform public.court3_action('editEvent',config||'{"enabledDivisions":["bad"]}'::jsonb,actor,'');
   raise exception 'Invalid division accepted';
 exception when raise_exception then if sqlerrm<>'invalid' then raise;end if;end;
 perform public.court3_action('editEvent',config||'{"enabledDivisions":[]}'::jsonb,actor,'');
 assert (select event_public(e)->>'availability'='divisionsOff' from events e where code=ev);
 assert not (public.court3_action('openEvents','{}','','')->'events' @> jsonb_build_array(jsonb_build_object('code',ev)));
 begin
   perform public.court3_action('event',jsonb_build_object('event',ev),'','');
   raise exception 'Closed QR accepted';
 exception when raise_exception then if sqlerrm<>'closedEvent' then raise;end if;end;
 select config||jsonb_build_object('revision',revision) into config from events where code=ev;
 perform public.court3_action('editEvent',config||'{"enabledDivisions":["rec"]}'::jsonb,actor,'');
 assert (select enabled_divisions='["rec"]'::jsonb and enabled_categories='["0"]'::jsonb from events where code=ev);
 assert (select details->>'division'='pro' and signup_fee=700 from teams where ref=receipt);
 assert (select enabled_divisions='["rec","pro"]'::jsonb from events where code=other);
end $$;
rollback;
