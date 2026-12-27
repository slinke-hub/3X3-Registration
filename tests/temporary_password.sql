-- Run against the local database after migration 010.
begin;
set local search_path=court3,pg_catalog,extensions;
do $$
declare
  address text:='temp-login@example.invalid';
  pw text:=encode(gen_random_bytes(16),'hex');
  payload jsonb:=jsonb_build_object('login',address,'password',pw);
  result jsonb;
begin
  insert into accounts(login,kind,temporary_hash,expires)
    values(address,'admin',crypt(pw,gen_salt('bf',4)),now()-interval '1 minute');
  result:=public.court3_action('login',payload,'',address);
  assert result->>'error'='badLogin';
  update accounts set expires=now()+interval '1 hour' where login=address;
  result:=public.court3_action('login',payload,'',address);
  assert result='{"changeRequired":true}'::jsonb;
  assert not exists(select from sessions where account=address);
  result:=public.court3_action('login',payload||jsonb_build_object('newPassword',pw),'',address);
  assert result->>'error'='samePassword';
  result:=public.court3_action('login',payload||'{"newPassword":"short"}'::jsonb,'',address);
  assert result->>'error'='passwordRule';
  assert not exists(select from sessions where account=address);
  result:=public.court3_action('login',payload||jsonb_build_object('newPassword',pw||'changed'),'',address);
  assert result?'session' and result->>'role'='admin';
  assert exists(select from accounts where login=address and temporary_hash is null and expires is null);
  result:=public.court3_action('login',payload,'',address);
  assert result->>'error'='badLogin';
  result:=public.court3_action('login',payload||jsonb_build_object('password',pw||'changed'),'',address);
  assert result?'session';
  update accounts set password_hash=null,temporary_hash=crypt(pw,gen_salt('bf',4)),expires=now()+interval '1 hour' where login=address;
  result:=public.court3_action('login',payload,'',address);
  assert result->>'error'='slowDown';
  update accounts set setup_hash=gen_random_bytes(32) where login=address;
  assert exists(select from accounts where login=address and temporary_hash is null);
end $$;
rollback;
