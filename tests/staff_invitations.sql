-- Local rollback-only checks. No outbound requests.
begin;
set local search_path=pg_catalog,court3,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 sid text:=gen_random_uuid()::text;
 worker jsonb:=jsonb_build_object('key',gen_random_uuid()::text,'quota',10,'setup',true);
 payload jsonb:='{"login":"Staff+1@example.test","role":"referee","lang":"ar"}';
 result jsonb; job jsonb; next_job jsonb; person accounts;
 activate jsonb:=jsonb_build_object('password',gen_random_uuid()::text);
begin
 insert into accounts(login,kind,password_hash) values('admin@example.test','admin',crypt(sid,gen_salt('bf',4)));
 insert into sessions values(hash(sid),'admin@example.test',now()+interval '1 hour');
 insert into mail_sender(key_hash) values(hash(worker->>'key'));
 assert public.court3_action('invite',payload,'','')->>'error'='signIn';
 assert not exists(select from reset_mail);
 assert public.court3_action('invite',payload,sid,'')?'invite';
 assert not exists(select from reset_mail);
 perform mail_worker(worker||'{"quota":0}');
 result:=public.court3_action('invite',payload,sid,'');
 assert result='{"setupEmail":"staff+1@example.test"}';
 select * into strict person from accounts where login=result->>'setupEmail';
 assert person.expires=now()+interval '48 hours';
 assert public.court3_action('dashboard','{}',sid,'')->'setupDelivery'->>person.user_id::text='setupDelayed';
 assert mail_worker(worker-'setup')->'jobs'='[]';
 assert mail_worker(worker||'{"quota":0}')->'jobs'='[]';
 job:=mail_worker(worker)->'jobs'->0;
 assert job @> '{"address":"staff+1@example.test","lang":"ar","setup":true}';
 assert (job->>'expires')::timestamptz=person.expires;
 assert exists(select from accounts where login=person.login and setup_hash=hash(job->>'token') and revision=person.revision);
 assert mail_worker(worker)->'jobs'='[]';
 assert use_mail_link(activate||job)->>'error'='badReset';
 perform mail_worker(worker||jsonb_build_object('sent',job->>'ticket'));
 assert public.court3_action('dashboard','{}',sid,'')->'setupDelivery'->>person.user_id::text='setupSent';
 perform public.court3_action('invite',payload,sid,'');
 assert public.court3_action('activate',activate||job,'','')->>'error'='badInvite';
 next_job:=mail_worker(worker)->'jobs'->0;
 assert next_job->>'token'<>job->>'token';
 perform mail_worker(worker||jsonb_build_object('sent',job->>'ticket'));
 assert not exists(select from reset_mail where sent);
 select * into person from accounts where login=person.login;
 payload:=jsonb_build_object('userId',person.user_id,'revision',person.revision,'enabled',true,
    'email','new@example.test','role','scorer');
 assert public.court3_action('editUser',payload,sid,'')='{"setupEmail":"new@example.test"}';
 begin
   perform public.court3_action('invite',jsonb_build_object('login',person.login,'role',person.kind,
     'revision',person.revision,'userId',person.user_id),sid,'');
   raise exception 'Stale resend allowed';
 exception when raise_exception then if sqlerrm<>'conflict' then raise;end if;end;
 assert not exists(select from accounts where login=person.login);
 assert public.court3_action('activate',activate||next_job,'','')->>'error'='badInvite';
 job:=mail_worker(worker)->'jobs'->0;
 assert job @> '{"address":"new@example.test","lang":"en","setup":true}';
 result:=public.court3_action('activate',activate||job,'','');
 assert result->>'role'='scorer';
 assert not exists(select from reset_mail where account_id=person.user_id);
 assert public.court3_action('activate',activate||job,'','')->>'error'='badInvite';
 begin
   perform public.court3_action('invite','{"login":"another@example.test","role":"admin"}',result->>'session','');
   raise exception 'Non-admin invitation allowed';
 exception when raise_exception then if sqlerrm<>'denied' then raise;end if;end;
 perform public.court3_action('invite','{"login":"cancel@example.test","role":"admin"}',sid,'');
 update accounts set enabled=false where login='cancel@example.test';
 assert mail_worker(worker)->'jobs'='[]';
 perform public.court3_action('invite','{"login":"expire@example.test","role":"admin"}',sid,'');
 job:=mail_worker(worker)->'jobs'->0;
 update accounts set expires=now()-interval '1 second' where login='expire@example.test';
 assert public.court3_action('activate',activate||job,'','')->>'error'='badInvite';
end $$;
rollback;
