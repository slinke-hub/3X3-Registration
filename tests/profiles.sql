-- Local regression checks. Run after 004_profiles.sql with psql -v ON_ERROR_STOP=1.
begin;
set local search_path=pg_catalog,court3,extensions;
set local plpgsql.check_asserts=on;
do $$
declare
 token text:=gen_random_uuid()::text;
 second_token text:=gen_random_uuid()::text;
 owner_token text:=gen_random_uuid()::text;
 pw text:=gen_random_uuid()::text;
 person accounts;
 payload jsonb;
 result jsonb;
 backup text;
begin
 insert into accounts(login,kind,password_hash)
 values('official@example.test','referee',crypt(pw,gen_salt('bf',4))) returning * into person;
 insert into accounts(login,kind,password_hash) values('owner@example.test','admin',crypt(pw,gen_salt('bf',4)));
 insert into sessions values(hash(token),person.login,now()+interval '1 hour'),
   (hash(second_token),person.login,now()+interval '1 hour'),
   (hash(owner_token),'owner@example.test',now()+interval '1 hour');
 payload:=my_profile(person)||'{"name":"Casey","phone":"0505552222","city":"Jeddah","role":"admin"}';
 assert public.court3_action('saveProfile',payload,'','test')->>'error'='signIn';
 assert public.court3_action('saveProfile',payload||'{"photo":"bad"}',token,'test')->>'error'='photoError';
 assert public.court3_action('saveProfile',payload||'{"phone":"invalid"}',token,'test')->>'error'='badPhone';
 assert public.court3_action('saveProfile',payload||'{"email":"other@example.test"}',token,'test')->>'error'='wrongPassword';
 perform public.court3_action('saveProfile',payload,token,'test');
 result:=public.court3_action('dashboard','{}',token,'test');
 assert result->>'role'='referee' and result->'profile' @> '{"name":"Casey","city":"Jeddah","phone":"0505552222"}';
 assert position('Jeddah' in public.court3_action('dashboard','{}',owner_token,'test')::text)=0;
 assert not (result->'profile' ?| array['password_hash','backup_hash','reset_hash']);
 payload:=result->'profile'||jsonb_build_object('currentPassword',pw);
 begin
  perform public.court3_action('issueReset',payload,token,'test');
  raise exception 'A referee issued a recovery code';
 exception when raise_exception then if sqlerrm<>'denied' then raise;end if;end;
 backup:=public.court3_action('backupCode',payload,token,'test')->>'code';
 assert length(backup)=32;
 payload:=jsonb_build_object('login',person.login,'code',backup,'password',gen_random_uuid()::text);
 result:=public.court3_action('recover',payload,'','test');
 assert result->>'role'='referee' and result?'session';
 assert public.court3_action('recover',payload,'','test')->>'error'='invalidCode';
 assert public.court3_action('dashboard','{}',second_token,'test')->>'error'='signIn';
 assert public.court3_action('dashboard','{}',token,'test')->>'error'='signIn';
 assert public.court3_action('dashboard','{}',result->>'session','test')->>'role'='referee';
end $$;
rollback;
