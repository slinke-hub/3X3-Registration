-- Opt-in fast path for the app. Keep existing callers and all authorization in the original actions.
begin;
alter function public.court3_action(text,jsonb,text,text) rename to action_before_dashboard;
alter function public.action_before_dashboard(text,jsonb,text,text) set schema court3;
revoke all on function court3.action_before_dashboard(text,jsonb,text,text) from public,anon,authenticated,service_role;
create function public.court3_action(op text,p jsonb,session_id text,client_id text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,court3 as $$
declare
 result jsonb; dash jsonb; sid text;
begin
 result:=action_before_dashboard(op,p,session_id,client_id);
 if result?'error' or result?'changeRequired' or p->'withDashboard' is distinct from 'true'::jsonb
    or op not in ('dashboard','login','activate','recover','resetByEmail','schedule','invite',
      'editEvent','createEvent','deleteEvent','editTeam','deleteTeam','deleteGame','editUser',
      'saveProfile','changePassword','issueReset') then
   return result;
 end if;
 -- Only the authenticated result may supply a replacement session. Never take it from p.
 sid:=coalesce(result->>'session',session_id);
 if op='dashboard' then
   dash:=result;
 else
   dash:=action_before_dashboard('dashboard','{}',sid,client_id);
   if dash?'error' then return result;end if;
 end if;
 dash:=dash||jsonb_build_object('noticeCount',inbox('noticeCount','{}',sid));
 if p->'withNews'='true'::jsonb then
   dash:=dash||jsonb_build_object('feed',action_before_dashboard('wall','{}',sid,client_id));
 end if;
 if op='dashboard' then return dash;end if;
 return result||jsonb_build_object('dashboard',dash);
end $$;
revoke all on function public.court3_action(text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.court3_action(text,jsonb,text,text) to service_role;
commit;
