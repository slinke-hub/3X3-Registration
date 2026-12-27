-- Run locally after db/003_team_management.sql with psql -v ON_ERROR_STOP=1.
begin;
set local search_path=pg_catalog,court3,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 admin_token text:=gen_random_uuid()::text;
 first_login jsonb;
 request jsonb;
 result jsonb;
 before_edit teams;
 revised teams;
 data jsonb:='{"team":"Test","tag":"TST","city":"Riyadh","division":"rec","category":"0",
   "jersey":"1","payment":"0","substitute":false,"game":true,"start":true,"ids":true,"accept":true,
   "p1email":"first@example.test","p1phone":"0500000000",
   "p1name":"First","p1number":"5","p1height":"165","p1dob":"1995-05-12","p1position":"1",
   "p2name":"Second","p2number":"22","p2height":"190","p2dob":"1998-06-17","p2position":"4",
   "p3name":"Third","p3number":"37","p3height":"180","p3dob":"1996-07-24","p3position":"2"}';
begin
 insert into accounts(login,kind) values('tournament@example.test','admin');
 insert into sessions values(hash(admin_token),'tournament@example.test',now()+interval '1 hour');
 first_login:=public.court3_action('register',jsonb_build_object('requestId',gen_random_uuid(),
   'event','open','details',data,'password',gen_random_uuid()::text),'',admin_token);
 select * into strict before_edit from teams where ref=first_login->>'ref';
 request:=jsonb_build_object('ref',before_edit.ref,'revision',0,'captain',2,
   'details',data||'{"team":"New name","p1email":"second@example.test","accept":false}'::jsonb);
 begin
   perform public.court3_action('editTeam',request,first_login->>'session','test');
   raise exception 'Captain edited a roster';
 exception when raise_exception then if sqlerrm<>'denied' then raise;end if;end;
 begin
   perform public.court3_action('editTeam',jsonb_set(request,'{details,p3number}','"5"'),admin_token,'test');
   raise exception 'Duplicate jersey number accepted';
 exception when raise_exception then if sqlerrm<>'duplicate' then raise;end if;end;
 result:=public.court3_action('editTeam',request,admin_token,'test');
 select * into strict revised from teams where ref=before_edit.ref;
 assert revised.event=before_edit.event and revised.request_id=before_edit.request_id;
 assert revised.details @> '{"p1name":"Second","p1dob":"1998-06-17","p2name":"First","accept":true,"team":"New name"}';
 assert revised.roster->0=before_edit.roster->1 and revised.roster->1=before_edit.roster->0;
 assert public.court3_action('dashboard','{}',first_login->>'session','test')->>'error'='signIn';
 assert exists(select from accounts where team=revised.ref and password_hash is null
   and setup_hash=hash(result->>'invite') and expires>now());
 begin
   perform public.court3_action('editTeam',request,admin_token,'test');
   raise exception 'Stale edit accepted';
 exception when raise_exception then if sqlerrm<>'conflict' then raise;end if;end;
end $$;
rollback;
