-- VAYGO CEO governance and homepage content management
alter table public.user_roles drop constraint if exists user_roles_role_check;
alter table public.user_roles add constraint user_roles_role_check check (role in ('customer','ceo','admin','staff','hotel_partner','service_provider'));
update public.user_roles set role='ceo' where user_id='454e1ae1-f47b-46ea-83cd-0da96d2a0cf0';
create or replace function public.current_app_role() returns text language sql stable security definer set search_path=public
as $$ select case when role='ceo' then 'admin' else role end from public.user_roles where user_id=auth.uid() limit 1 $$;
create table if not exists public.site_content(content_key text primary key,content jsonb not null default '{}'::jsonb,updated_at timestamptz not null default now(),updated_by uuid references auth.users(id));
alter table public.site_content enable row level security;
grant select on public.site_content to anon,authenticated;
drop policy if exists "Public can read site content" on public.site_content;
create policy "Public can read site content" on public.site_content for select to anon,authenticated using(true);
revoke insert,update,delete on public.site_content from anon,authenticated;
insert into public.site_content(content_key,content) values('homepage',jsonb_build_object('eyebrow','THE WORLD IS YOURS TO EXPLORE','title_line_1','Your world.','title_line_2','Your journey.','description','Discover Laos through handpicked stays, tours, local transfers and travel experiences. Plan your Laos journey with VAYGO.','hero_image_url','','logo_url','','footer_tagline','YOUR WORLD. YOUR JOURNEY.')) on conflict(content_key) do nothing;
create or replace function public.ceo_list_team() returns table(user_id uuid,email text,role text,created_at timestamptz) language plpgsql security definer set search_path=''
as $$ begin
 if not exists(select 1 from public.user_roles as ur where ur.user_id=(select auth.uid()) and ur.role='ceo') then raise exception 'CEO access required'; end if;
 return query select ur.user_id,au.email::text,ur.role,ur.created_at from public.user_roles ur join auth.users au on au.id=ur.user_id where ur.role in ('ceo','admin','staff') order by case ur.role when 'ceo' then 0 when 'admin' then 1 else 2 end,au.email;
end $$;
create or replace function public.ceo_set_team_role(p_email text,p_role text) returns void language plpgsql security definer set search_path=''
as $$ declare v_user uuid; begin
 if not exists(select 1 from public.user_roles as ur where ur.user_id=(select auth.uid()) and ur.role='ceo') then raise exception 'CEO access required'; end if;
 if lower(trim(p_role)) not in ('admin','staff') then raise exception 'Role must be admin or staff'; end if;
 select id into v_user from auth.users where lower(email)=lower(trim(p_email)) limit 1;
 if v_user is null then raise exception 'No registered VAYGO account found for this email. Ask them to register first.'; end if;
 if exists(select 1 from public.user_roles where user_id=v_user and role='ceo') then raise exception 'Cannot change CEO access'; end if;
 insert into public.user_roles(user_id,role) values(v_user,lower(trim(p_role))) on conflict(user_id) do update set role=excluded.role;
 update public.partner_members set is_active=false where user_id=v_user and is_active=true;
end $;
create or replace function public.ceo_remove_team_role(p_email text) returns void language plpgsql security definer set search_path=''
as $$ declare v_user uuid; begin
 if not exists(select 1 from public.user_roles as ur where ur.user_id=(select auth.uid()) and ur.role='ceo') then raise exception 'CEO access required'; end if;
 select id into v_user from auth.users where lower(email)=lower(trim(p_email)) limit 1;
 if v_user is null then raise exception 'Account not found'; end if;
 if exists(select 1 from public.user_roles where user_id=v_user and role='ceo') then raise exception 'CEO account cannot be removed'; end if;
 update public.user_roles set role='customer' where user_id=v_user and role in ('admin','staff');
 update public.partner_members set is_active=false where user_id=v_user and is_active=true;
end $;
create or replace function public.ceo_save_site_content(p_content jsonb) returns void language plpgsql security definer set search_path=''
as $$ begin
 if not exists(select 1 from public.user_roles as ur where ur.user_id=(select auth.uid()) and ur.role='ceo') then raise exception 'CEO access required'; end if;
 if jsonb_typeof(p_content)<>'object' then raise exception 'Content must be a JSON object'; end if;
 insert into public.site_content(content_key,content,updated_at,updated_by) values('homepage',p_content,now(),(select auth.uid()))
 on conflict(content_key) do update set content=excluded.content,updated_at=now(),updated_by=(select auth.uid());
end $$;
revoke all on function public.ceo_list_team() from public,anon;
revoke all on function public.ceo_set_team_role(text,text) from public,anon;
revoke all on function public.ceo_remove_team_role(text) from public,anon;
revoke all on function public.ceo_save_site_content(jsonb) from public,anon;
grant execute on function public.ceo_list_team() to authenticated;
grant execute on function public.ceo_set_team_role(text,text) to authenticated;
grant execute on function public.ceo_remove_team_role(text) to authenticated;
grant execute on function public.ceo_save_site_content(jsonb) to authenticated;
