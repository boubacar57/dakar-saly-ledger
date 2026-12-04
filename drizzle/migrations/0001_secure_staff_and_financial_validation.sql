create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.profiles(id,full_name,email) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),coalesce(new.email,'')) on conflict(id) do nothing; return new; end $$;

create or replace function public.set_staff_access(p_user uuid,p_role public.app_role,p_cities public.city[],p_establishments uuid[]) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.has_role(auth.uid(),'owner') then raise exception 'Accès réservé au propriétaire'; end if;
 if p_user=auth.uid() then raise exception 'Vous ne pouvez pas modifier vos propres droits'; end if;
 if not exists(select 1 from public.profiles where id=p_user) then raise exception 'Compte introuvable'; end if;
 if p_role='accountant' and cardinality(p_cities)<>1 then raise exception 'Un comptable doit être affecté à une seule ville'; end if;
 if p_role in ('cashier','driver') and coalesce(cardinality(p_establishments),0)<>1 then raise exception 'Choisissez un établissement'; end if;
 delete from public.user_roles where user_id=p_user;
 delete from public.user_cities where user_id=p_user;
 delete from public.user_establishments where user_id=p_user;
 if p_role is not null then
 insert into public.user_roles(user_id,role) values(p_user,p_role);
 insert into public.user_cities(user_id,city) select p_user,c from unnest(p_cities) c;
 insert into public.user_establishments(user_id,establishment_id) select p_user,e from unnest(p_establishments) e;
 end if;
 perform public.log_activity('access','staff',p_user,null,jsonb_build_object('role',p_role,'cities',p_cities,'establishments',p_establishments));
end $$;
revoke all on function public.set_staff_access(uuid,public.app_role,public.city[],uuid[]) from public,anon;
grant execute on function public.set_staff_access(uuid,public.app_role,public.city[],uuid[]) to authenticated;
-- Prevent bypassing the atomic staff assignment API.
revoke insert,delete on public.user_roles,public.user_cities,public.user_establishments from authenticated;

-- Remove the collector exception for non-driver or reassigned users, and keep cashier data current-day only.
drop policy "entries read" on public.entries;
create policy "entries read" on public.entries for select to authenticated using(
 (establishment_id is null and public.has_role(auth.uid(),'owner')) or
 (establishment_id is not null and public.can_manage_est(auth.uid(),establishment_id)) or
 (public.is_cashier_of(auth.uid(),establishment_id) and entry_date=public.dakar_today() and (kind='collection' or (kind='income' and payment_method='cash'))) or
 (public.is_driver_of(auth.uid(),establishment_id) and collector_id=auth.uid())
);
-- Cashiers cannot inspect all accounts or historical balances.
drop policy "accounts read" on public.accounts;
create policy "accounts read" on public.accounts for select to authenticated using(public.can_manage_est(auth.uid(),establishment_id));

create or replace function public.validate_entry() returns trigger language plpgsql security definer set search_path=public as $$
declare a public.accounts; v_expected text; f text;
begin
 if new.vat_rate<0 or new.vat_rate>=100 then raise exception 'Taux de TVA invalide'; end if;
 if new.account_id is not null then
 select * into a from public.accounts where id=new.account_id;
 if a.id is null or (new.establishment_id is not null and a.establishment_id<>new.establishment_id) then raise exception 'Compte non autorisé pour cet établissement'; end if;
 end if;
 if new.receipt_path is not null then
 v_expected:=coalesce(new.establishment_id::text,'common');
 f:=split_part(new.receipt_path,'/',1);
 if f<>v_expected then raise exception 'Le justificatif ne correspond pas à cet établissement'; end if;
 if not exists(select 1 from storage.objects where bucket_id='receipts' and name=new.receipt_path) then raise exception 'Justificatif introuvable'; end if;
 end if;
 if new.category_id is not null and not exists(select 1 from public.categories where id=new.category_id and kind=new.kind and active) then raise exception 'Catégorie invalide'; end if;
 return new;
end $$;
create trigger validate_entry before insert or update on public.entries for each row execute function public.validate_entry();

create or replace function public.audit_configuration() returns trigger language plpgsql security definer set search_path=public as $$ begin perform public.log_activity(lower(tg_op),tg_table_name,null,null,jsonb_build_object('before',case when tg_op='UPDATE' then to_jsonb(old) end,'after',to_jsonb(new))); return new; end $$;
create trigger audit_settings after update on public.settings for each row execute function public.audit_configuration();
create trigger audit_categories after insert or update on public.categories for each row execute function public.audit_configuration();
