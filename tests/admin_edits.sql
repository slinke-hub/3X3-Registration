-- Run in a local database after both schema files with psql -v ON_ERROR_STOP=1 -f tests/admin_edits.sql
begin;
set local search_path = pg_catalog, court3, extensions;
set local plpgsql.check_asserts = on;

do $$
declare
  owner_session text := gen_random_uuid()::text;
  staff_session text := gen_random_uuid()::text;
  owner_account accounts;
  staff_account accounts;
  ev events;
  payload jsonb;
  result jsonb;
begin
  insert into accounts(login,kind) values ('owner@example.test','admin') returning * into owner_account;
  insert into accounts(login,kind) values ('scorer@example.test','scorer') returning * into staff_account;
  insert into sessions values (hash(owner_session),owner_account.login,now()+interval '1 hour'),
    (hash(staff_session),staff_account.login,now()+interval '1 hour');
  insert into events(title) values ('Before') returning * into ev;

  assert not has_function_privilege('anon','public.court3_action(text,jsonb,text,text)','execute');
  assert not has_schema_privilege('authenticated','court3','usage');
  assert public.court3_action('dashboard','{}',staff_session,'test')->>'staff' is null;
  payload:=jsonb_build_object('event',ev.code,'revision',ev.revision,'title','After','active',true,
    'venue','Court A','eventDate','2027-01-02');
  begin
    perform public.court3_action('editEvent',payload,staff_session,'test');
    raise exception 'Non-admin updated tournament';
  exception when raise_exception then if sqlerrm<>'denied' then raise; end if; end;
  perform public.court3_action('editEvent',payload,owner_session,'test');
  result:=public.court3_action('event',jsonb_build_object('event',ev.code),'','test');
  assert result @> '{"title":"After","venue":"Court A","event_date":"2027-01-02"}'::jsonb;
  begin
    perform public.court3_action('editEvent',payload,owner_session,'test');
    raise exception 'Stale edit accepted';
  exception when raise_exception then if sqlerrm<>'conflict' then raise; end if; end;

  payload:=jsonb_build_object('userId',owner_account.user_id,'revision',owner_account.revision,
    'email',owner_account.login,'enabled',true,'role','referee');
  begin
    perform public.court3_action('editUser',payload,owner_session,'test');
    raise exception 'Admin demoted self';
  exception when raise_exception then if sqlerrm<>'denied' then raise; end if; end;
  begin
    perform public.court3_action('editUser',payload,staff_session,'test');
    raise exception 'Staff edited an account';
  exception when raise_exception then if sqlerrm<>'denied' then raise; end if; end;

  payload:=payload||jsonb_build_object('userId',staff_account.user_id,'revision',staff_account.revision,
    'email','official@example.test');
  perform public.court3_action('editUser',payload,owner_session,'test');
  assert exists(select from accounts where user_id=staff_account.user_id and
    login='official@example.test' and kind='referee');
  assert public.court3_action('dashboard','{}',staff_session,'test')->>'error'='signIn';
  assert public.court3_action('dashboard','{}',owner_session,'test')->>'role'='admin';
end $$;
rollback;
