-- Rollback-only test after 013. Use the production registration functions locally.
begin;
set local search_path=pg_catalog,court3,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 actor text:=gen_random_uuid()::text;
 address text:='fees@example.invalid';
 ev text;
 rec_ref text;
 pro_ref text;
 config jsonb;
 data jsonb;
 invalid_price jsonb;
 current_event events;
begin
 insert into accounts(login,kind) values(address,'admin');
 insert into sessions values(hash(actor),address,now()+interval '1 hour');
 ev:=public.court3_action('createEvent','{"title":"Mixed","recFee":"125.50","proFee":"0"}',actor,'')->>'event';
 select * into strict current_event from events where code=ev;
 assert event_public(current_event) @> '{"rec_fee":125.50,"pro_fee":0}';
 config:=jsonb_build_object('event',ev,'title','Mixed','active',true,'revision',current_event.revision);
 data:='{"team":"Test","tag":"TST","city":"Riyadh","division":"rec","category":"0",
   "jersey":"1","payment":"0","substitute":false,"game":true,"start":true,"ids":true,"accept":true,
   "p1email":"first@example.test","p1phone":"0500000000",
   "p1name":"First","p1number":"5","p1height":"165","p1dob":"1995-05-12","p1position":"1",
   "p2name":"Second","p2number":"22","p2height":"190","p2dob":"1998-06-17","p2position":"4",
   "p3name":"Third","p3number":"37","p3height":"180","p3dob":"1996-07-24","p3position":"2"}';
 -- Claiming a free place in a paid division must fail, even without a revision.
 begin
   perform register(jsonb_build_object('event',ev,'details',data||'{"payment":"free"}'::jsonb,
     'requestId',gen_random_uuid(),'password',gen_random_uuid()));
   raise exception 'Paid entry bypassed';
 exception when raise_exception then if sqlerrm<>'invalid' then raise;end if;end;
 rec_ref:=register(jsonb_build_object('event',ev,'details',data,'requestId',gen_random_uuid(),'password',gen_random_uuid()));
 data:=data||'{"team":"Pro","tag":"PRO","division":"pro","payment":"free"}'::jsonb;
 pro_ref:=register(jsonb_build_object('event',ev,'details',data,'requestId',gen_random_uuid(),'password',gen_random_uuid()));
 assert (select signup_fee=125.50 from teams where ref=rec_ref);
 assert (select signup_fee=0 from teams where ref=pro_ref);
 for invalid_price in select value from jsonb_array_elements(
   '[{"recFee":"-1","proFee":"0"},{"recFee":"0","proFee":"1.234"},{"recFee":"1"},{"recFee":"0","proFee":"100000000"},{"fee":"12"}]')
 loop
   begin
     perform public.court3_action('editEvent',config||invalid_price,actor,'');
     raise exception 'Invalid fee accepted';
   exception when raise_exception then if sqlerrm not in ('invalid','conflict') then raise;end if;end;
 end loop;
 perform public.court3_action('editEvent',config||'{"recFee":"","proFee":"450.25"}'::jsonb,actor,'');
 select * into strict current_event from events where code=ev;
 assert price_at_signup(current_event,'{"division":"rec","category":"3"}')=300;
 assert price_at_signup(current_event,data)=450.25;
 perform public.court3_action('editEvent',config||jsonb_build_object('active',false,'revision',current_event.revision),actor,'');
 assert (select pro_fee=450.25 and not active from events where code=ev);
 assert (select signup_fee=125.50 from teams where ref=rec_ref);
 assert (select signup_fee=0 from teams where ref=pro_ref);
 ev:=public.court3_action('createEvent','{"title":"Legacy","fee":"145"}',actor,'')->>'event';
 select * into strict current_event from events where code=ev;
 assert price_at_signup(current_event,data)=145 and price_at_signup(current_event,'{"division":"rec","category":"0"}')=145;
 perform public.court3_action('editEvent',config||jsonb_build_object('event',ev,'revision',current_event.revision,
   'recFee','0','proFee',''),actor,'');
 select * into strict current_event from events where code=ev;
 assert price_at_signup(current_event,data)=700 and price_at_signup(current_event,'{"division":"rec","category":"0"}')=0;
end $$;
rollback;
