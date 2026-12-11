create or replace function public.join_office(code uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare w public.workspaces;begin if auth.uid() is null then raise exception 'Sign in first';end if;select * into strict w from public.workspaces where invite_code=code;
insert into public.workspace_members(workspace_id,user_id,role,status) values(w.id,auth.uid(),'intern','pending') on conflict do nothing;return w.id;end $$;
create or replace function public.decline_request(w uuid,u uuid) returns void language plpgsql security definer set search_path='' as $$
begin if not public.member_of(w,true) then raise exception 'Admin required';end if;
delete from public.workspace_members where workspace_id=w and user_id=u and status='pending';end $$;
create or replace function public.team_names(w uuid) returns table(user_id uuid,display_name text) language sql stable security definer set search_path='' as $$
select m.user_id,left(a.raw_user_meta_data->'office_profile'->>'name',32) from public.workspace_members m join auth.users a on a.id=m.user_id where m.workspace_id=w and public.member_of(w) and (m.status='active' or public.member_of(w,true)) $$;

-- Seed the selected plan and its owner membership in the same transaction.
create or replace function public.host_office(title text,plan jsonb) returns uuid
language plpgsql security invoker set search_path='' as $$
declare w uuid;
begin
  if length(trim(title)) not between 1 and 80 then raise exception 'Enter an office name'; end if;
  w := public.create_office(trim(title));
  perform public.save_blueprint(w,0,plan);
  return w;
end $$;
