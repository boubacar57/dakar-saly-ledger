create table public.owner_designation(id integer primary key check(id=1),email text not null,user_id uuid);
grant all on public.owner_designation to service_role;
alter table public.owner_designation enable row level security;
insert into public.owner_designation(id,email) values(1,'boubacar.diallo1340@gmail.com');
create or replace function public.assign_designated_owner() returns trigger language plpgsql security definer set search_path=public as $$ declare d public.owner_designation;begin
 if new.email_confirmed_at is not null then
 select * into d from public.owner_designation where id=1 for update;
 if d.user_id is null and lower(new.email)=lower(d.email) then
 insert into public.user_roles(user_id,role) values(new.id,'owner') on conflict(user_id,role) do nothing;
 update public.owner_designation set user_id=new.id where id=1;
 end if;
 end if;
 return new;
end $$;
create trigger designated_owner_after_confirmation after insert or update of email_confirmed_at on auth.users for each row execute function public.assign_designated_owner();
revoke execute on function public.assign_designated_owner() from public,anon,authenticated;
-- This is a profile attribute sync, never a role derivation from editable metadata.
create or replace function public.sync_profile_email() returns trigger language plpgsql security definer set search_path=public as $$ begin update public.profiles set email=coalesce(new.email,'') where id=new.id; return new; end $$;
create trigger profile_email_updated after update of email on auth.users for each row execute function public.sync_profile_email();
