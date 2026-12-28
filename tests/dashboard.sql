-- The optimized response must never use a caller-supplied session or leak account data.
begin;
set local search_path=court3,pg_catalog,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 staff_sid text:=gen_random_uuid()::text;
 opts jsonb:='{"withDashboard":true,"withNews":true}';
 login_data jsonb:='{"login":"reader@example.test","password":"test-login-sample"}';
 data jsonb; sid text;
begin
 insert into accounts(login,kind,password_hash) values
 ('private@example.test','admin',null),
 ('reader@example.test','scorer',crypt('test-login-sample',gen_salt('bf',4)));
 insert into accounts(login,kind,temporary_hash,expires) values
 ('pending@example.test','scorer',crypt('test-login-sample',gen_salt('bf',4)),now()+interval '1 hour');
 insert into sessions values(hash(staff_sid),'private@example.test',now()+interval '1 hour');
 perform public.court3_action('publishPost','{"body":"Game today"}',staff_sid,'');
 opts:=opts||jsonb_build_object('session',staff_sid);
 assert public.court3_action('dashboard',opts,'','')='{"error":"signIn"}'::jsonb;
 assert public.court3_action('login',opts||login_data||'{"password":"wrong-password"}',staff_sid,'')='{"error":"badLogin"}'::jsonb;
 assert public.court3_action('login',opts||login_data||'{"login":"pending@example.test"}',staff_sid,'')='{"changeRequired":true}'::jsonb;
 data:=public.court3_action('login',opts||login_data,staff_sid,'');
 sid:=data->>'session';
 assert sid is not null and sid<>staff_sid;
 assert data#>>'{dashboard,role}'='scorer' and data#>>'{dashboard,staff}' is null;
 assert data#>>'{dashboard,feed,posts,0,body}'='Game today';
 assert data#>>'{dashboard,noticeCount,unread}'='1';
 assert data->'dashboard'=public.court3_action('dashboard',opts,sid,'');
 assert (data->'dashboard')::text not like '%private@example.test%';
 assert not (public.court3_action('dashboard','{}',sid,'')?'feed');
 data:=public.court3_action('createEvent','{"withDashboard":true,"title":"Fast test"}',staff_sid,'');
 assert data#>>'{dashboard,events,0,title}'='Fast test' or exists (
   select from jsonb_array_elements(data#>'{dashboard,events}') e where e->>'title'='Fast test');
 assert not (data->'dashboard'?'feed');
 perform public.court3_action('logout','{}',sid,'');
 assert public.court3_action('dashboard',opts,sid,'')='{"error":"signIn"}'::jsonb;
 assert not has_function_privilege('service_role','court3.action_before_dashboard(text,jsonb,text,text)','execute');
end $$;
rollback;
