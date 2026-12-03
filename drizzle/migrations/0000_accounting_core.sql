
create type public.app_role as enum ('owner','accountant','cashier','driver');
create type public.city as enum ('dakar','saly');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  created_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create table public.user_cities (
  user_id uuid not null references public.profiles(id) on delete cascade,
  city public.city not null,
  primary key (user_id, city)
);
grant select, insert, delete on public.user_cities to authenticated;
grant all on public.user_cities to service_role;
alter table public.user_cities enable row level security;

create table public.establishments (
  id uuid primary key,
  name text not null unique,
  concept text not null,
  city public.city not null
);
grant select on public.establishments to authenticated;
grant all on public.establishments to service_role;
alter table public.establishments enable row level security;

create table public.user_establishments (
  user_id uuid not null references public.profiles(id) on delete cascade,
  establishment_id uuid not null references public.establishments(id),
  primary key (user_id, establishment_id)
);
create index on public.user_establishments(establishment_id);
grant select, insert, delete on public.user_establishments to authenticated;
grant all on public.user_establishments to service_role;
alter table public.user_establishments enable row level security;

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id),
  name text not null,
  type text not null check (type in ('cash','wave','orange_money','bank')),
  opening_balance integer not null default 0,
  unique (establishment_id, type)
);
create index on public.accounts(establishment_id);
grant select on public.accounts to authenticated;
grant all on public.accounts to service_role;
alter table public.accounts enable row level security;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null check (kind in ('income','expense')),
  active boolean not null default true,
  unique (name, kind)
);
grant select, insert, update on public.categories to authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;

create table public.settings (
  id integer primary key default 1 check (id = 1),
  vat_enabled boolean not null default true,
  vat_rate numeric(5,2) not null default 18 check (vat_rate >= 0 and vat_rate < 100),
  show_vat_on_receipts boolean not null default false
);
grant select, update on public.settings to authenticated;
grant all on public.settings to service_role;
alter table public.settings enable row level security;

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity unique,
  entry_date date not null default ((now() at time zone 'Africa/Dakar')::date),
  kind text not null check (kind in ('income','expense','transfer','collection')),
  establishment_id uuid references public.establishments(id),
  account_id uuid references public.accounts(id),
  to_account_id uuid references public.accounts(id),
  amount integer not null,
  amount_ht integer not null default 0,
  vat_amount integer not null default 0,
  vat_rate numeric(5,2) not null default 0,
  vat_deductible boolean not null default false,
  delivery_fee integer not null default 0,
  category_id uuid references public.categories(id),
  supplier text,
  payment_method text check (payment_method in ('cash','wave','orange_money','card','bank')),
  description text,
  receipt_path text,
  status text not null default 'paid' check (status in ('paid','due')),
  due_date date,
  order_ref text,
  transaction_ref text,
  collector_id uuid,
  collector_role text,
  to_remit boolean not null default false,
  remitted_at timestamptz,
  remitted_by uuid,
  reverses_id uuid unique references public.entries(id),
  created_by uuid not null,
  created_at timestamptz not null default now()
);
create index on public.entries(establishment_id, entry_date);
create index on public.entries(account_id);
create index on public.entries(to_account_id);
create index on public.entries(category_id);
create index on public.entries(collector_id);
create unique index entries_txref_unique on public.entries (lower(transaction_ref)) where transaction_ref is not null and reverses_id is null;
grant select on public.entries to authenticated;
grant all on public.entries to service_role;
alter table public.entries enable row level security;

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid,
  establishment_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on public.activity_log(created_at desc);
grant select on public.activity_log to authenticated;
grant all on public.activity_log to service_role;
alter table public.activity_log enable row level security;

-- helper functions
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.can_manage_est(_uid uuid, _est uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_uid,'owner') or (
    public.has_role(_uid,'accountant') and exists (
      select 1 from public.establishments e join public.user_cities uc on uc.city = e.city
      where e.id = _est and uc.user_id = _uid))
$$;

create or replace function public.is_cashier_of(_uid uuid, _est uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_uid,'cashier') and exists (
    select 1 from public.user_establishments where user_id = _uid and establishment_id = _est)
$$;

create or replace function public.is_driver_of(_uid uuid, _est uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_uid,'driver') and exists (
    select 1 from public.user_establishments where user_id = _uid and establishment_id = _est)
$$;

create or replace function public.dakar_today() returns date language sql stable as $$
  select (now() at time zone 'Africa/Dakar')::date
$$;

create or replace function public.can_access_receipt(_uid uuid, _name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare f text := split_part(_name, '/', 1);
begin
  if f = 'common' then return public.has_role(_uid,'owner'); end if;
  begin
    return public.can_manage_est(_uid, f::uuid);
  exception when others then return false;
  end;
end $$;

-- policies
create policy "profiles read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(),'owner'));
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "roles read" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'owner'));
create policy "roles owner insert" on public.user_roles for insert to authenticated
  with check (public.has_role(auth.uid(),'owner'));
create policy "roles owner delete" on public.user_roles for delete to authenticated
  using (public.has_role(auth.uid(),'owner') and user_id <> auth.uid());

create policy "cities read" on public.user_cities for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'owner'));
create policy "cities owner insert" on public.user_cities for insert to authenticated
  with check (public.has_role(auth.uid(),'owner'));
create policy "cities owner delete" on public.user_cities for delete to authenticated
  using (public.has_role(auth.uid(),'owner'));

create policy "ue read" on public.user_establishments for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'owner'));
create policy "ue owner insert" on public.user_establishments for insert to authenticated
  with check (public.has_role(auth.uid(),'owner'));
create policy "ue owner delete" on public.user_establishments for delete to authenticated
  using (public.has_role(auth.uid(),'owner'));

create policy "est read" on public.establishments for select to authenticated
  using (public.can_manage_est(auth.uid(), id) or public.is_cashier_of(auth.uid(), id) or public.is_driver_of(auth.uid(), id));

create policy "accounts read" on public.accounts for select to authenticated
  using (public.can_manage_est(auth.uid(), establishment_id) or public.is_cashier_of(auth.uid(), establishment_id));

create policy "categories read" on public.categories for select to authenticated
  using (public.has_role(auth.uid(),'owner') or public.has_role(auth.uid(),'accountant') or public.has_role(auth.uid(),'cashier'));
create policy "categories owner insert" on public.categories for insert to authenticated
  with check (public.has_role(auth.uid(),'owner'));
create policy "categories owner update" on public.categories for update to authenticated
  using (public.has_role(auth.uid(),'owner')) with check (public.has_role(auth.uid(),'owner'));

create policy "settings read" on public.settings for select to authenticated
  using (exists (select 1 from public.user_roles where user_id = auth.uid()));
create policy "settings owner update" on public.settings for update to authenticated
  using (public.has_role(auth.uid(),'owner')) with check (public.has_role(auth.uid(),'owner'));

create policy "entries read" on public.entries for select to authenticated
  using (
    (establishment_id is null and public.has_role(auth.uid(),'owner'))
    or (establishment_id is not null and public.can_manage_est(auth.uid(), establishment_id))
    or (establishment_id is not null and public.is_cashier_of(auth.uid(), establishment_id) and entry_date = public.dakar_today())
    or collector_id = auth.uid()
  );

create policy "activity owner read" on public.activity_log for select to authenticated
  using (public.has_role(auth.uid(),'owner'));

-- storage policies (private bucket receipts, folder = establishment id or 'common')
create policy "receipts read" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.can_access_receipt(auth.uid(), name));
create policy "receipts upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.can_access_receipt(auth.uid(), name));

-- signup: profile + first user becomes owner
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), coalesce(new.email,''))
  on conflict (id) do nothing;
  if not exists (select 1 from public.user_roles where role = 'owner') then
    insert into public.user_roles (user_id, role) values (new.id, 'owner');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- log helper
create or replace function public.log_activity(_action text, _entity text, _id uuid, _est uuid, _details jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.activity_log (user_id, action, entity, entity_id, establishment_id, details)
  values (auth.uid(), _action, _entity, _id, _est, coalesce(_details,'{}'::jsonb))
$$;

create or replace function public.vat_split(_ttc integer, _rate numeric)
returns table (ht integer, vat integer) language sql immutable as $$
  select round(_ttc / (1 + _rate/100.0))::integer, _ttc - round(_ttc / (1 + _rate/100.0))::integer
$$;

create or replace function public.current_vat_rate() returns numeric language sql stable security definer set search_path = public as $$
  select case when vat_enabled then vat_rate else 0 end from public.settings where id = 1
$$;

create or replace function public.account_for(_est uuid, _method text) returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.accounts where establishment_id = _est and type =
    case _method when 'card' then 'bank' else _method end
$$;

-- RPC: manual income
create or replace function public.create_income(p_est uuid, p_account uuid, p_date date, p_amount integer,
  p_category uuid, p_method text, p_description text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_rate numeric := public.current_vat_rate(); v_ht int; v_vat int;
begin
  if not public.can_manage_est(auth.uid(), p_est) then raise exception 'Accès refusé à cet établissement'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Le montant doit être supérieur à 0'; end if;
  if not exists (select 1 from public.accounts where id = p_account and establishment_id = p_est) then
    raise exception 'Ce compte n''appartient pas à cet établissement'; end if;
  select ht, vat into v_ht, v_vat from public.vat_split(p_amount, v_rate);
  insert into public.entries (entry_date, kind, establishment_id, account_id, amount, amount_ht, vat_amount, vat_rate,
    category_id, payment_method, description, created_by)
  values (coalesce(p_date, public.dakar_today()), 'income', p_est, p_account, p_amount, v_ht, v_vat, v_rate,
    p_category, p_method, nullif(trim(p_description),''), auth.uid())
  returning id into v_id;
  perform public.log_activity('create','income', v_id, p_est, jsonb_build_object('amount', p_amount));
  return v_id;
end $$;

-- RPC: expense
create or replace function public.create_expense(p_est uuid, p_date date, p_amount integer, p_vat_rate numeric,
  p_vat_deductible boolean, p_category uuid, p_supplier text, p_method text, p_account uuid,
  p_description text, p_receipt_path text, p_status text, p_due_date date)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_ht int; v_vat int; v_rate numeric := coalesce(p_vat_rate, 0);
begin
  if p_est is null then
    if not public.has_role(auth.uid(),'owner') then raise exception 'Les dépenses communes sont réservées au propriétaire'; end if;
  elsif not public.can_manage_est(auth.uid(), p_est) then raise exception 'Accès refusé à cet établissement'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Le montant doit être supérieur à 0'; end if;
  if p_category is null then raise exception 'Choisissez une catégorie'; end if;
  if p_status not in ('paid','due') then raise exception 'Statut invalide'; end if;
  if p_status = 'due' and p_due_date is null then raise exception 'Indiquez l''échéance'; end if;
  if p_status = 'paid' then
    if p_account is null then raise exception 'Choisissez le compte débité'; end if;
    if p_est is not null and not exists (select 1 from public.accounts where id = p_account and establishment_id = p_est) then
      raise exception 'Ce compte n''appartient pas à cet établissement'; end if;
  end if;
  if p_receipt_path is not null and not public.can_access_receipt(auth.uid(), p_receipt_path) then
    raise exception 'Justificatif non autorisé'; end if;
  select ht, vat into v_ht, v_vat from public.vat_split(p_amount, v_rate);
  insert into public.entries (entry_date, kind, establishment_id, account_id, amount, amount_ht, vat_amount, vat_rate,
    vat_deductible, category_id, supplier, payment_method, description, receipt_path, status, due_date, created_by)
  values (coalesce(p_date, public.dakar_today()), 'expense', p_est, case when p_status='paid' then p_account end,
    p_amount, v_ht, v_vat, v_rate, coalesce(p_vat_deductible,false), p_category, nullif(trim(p_supplier),''),
    p_method, nullif(trim(p_description),''), p_receipt_path, p_status, p_due_date, auth.uid())
  returning id into v_id;
  perform public.log_activity('create','expense', v_id, p_est, jsonb_build_object('amount', p_amount, 'status', p_status));
  return v_id;
end $$;

create or replace function public.pay_expense(p_entry uuid, p_account uuid)
returns void language plpgsql security definer set search_path = public as $$
declare e public.entries;
begin
  select * into e from public.entries where id = p_entry for update;
  if e.id is null or e.kind <> 'expense' then raise exception 'Dépense introuvable'; end if;
  if (e.establishment_id is null and not public.has_role(auth.uid(),'owner'))
     or (e.establishment_id is not null and not public.can_manage_est(auth.uid(), e.establishment_id)) then
    raise exception 'Accès refusé'; end if;
  if e.status = 'paid' then raise exception 'Cette dépense est déjà payée'; end if;
  if e.establishment_id is not null and not exists (select 1 from public.accounts where id = p_account and establishment_id = e.establishment_id) then
    raise exception 'Ce compte n''appartient pas à cet établissement'; end if;
  update public.entries set status = 'paid', account_id = p_account where id = p_entry;
  perform public.log_activity('pay','expense', p_entry, e.establishment_id, jsonb_build_object('account', p_account));
end $$;

-- RPC: collection (encaissement)
create or replace function public.create_collection(p_est uuid, p_amount integer, p_delivery_fee integer,
  p_method text, p_ref text, p_order_ref text, p_personal boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_role text; v_rate numeric := public.current_vat_rate(); v_ht int; v_vat int;
  v_to_remit boolean; v_acc uuid; v_ref text := nullif(trim(p_ref),'');
begin
  if public.can_manage_est(auth.uid(), p_est) then v_role := case when public.has_role(auth.uid(),'owner') then 'owner' else 'accountant' end;
  elsif public.is_cashier_of(auth.uid(), p_est) then v_role := 'cashier';
  elsif public.is_driver_of(auth.uid(), p_est) then v_role := 'driver';
  else raise exception 'Accès refusé à cet établissement'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Le montant doit être supérieur à 0'; end if;
  if coalesce(p_delivery_fee,0) < 0 or coalesce(p_delivery_fee,0) > p_amount then raise exception 'Frais de livraison invalides'; end if;
  if p_method not in ('cash','wave','orange_money','card') then raise exception 'Mode de paiement invalide'; end if;
  if p_method in ('wave','orange_money') then
    if v_ref is null then raise exception 'La référence de transaction est obligatoire'; end if;
    if exists (select 1 from public.entries where lower(transaction_ref) = lower(v_ref) and reverses_id is null) then
      raise exception 'Cette référence de transaction a déjà été enregistrée'; end if;
  end if;
  v_to_remit := (p_method in ('wave','orange_money') and coalesce(p_personal,false))
             or (p_method = 'cash' and v_role = 'driver');
  if not v_to_remit then v_acc := public.account_for(p_est, p_method); end if;
  select ht, vat into v_ht, v_vat from public.vat_split(p_amount, v_rate);
  insert into public.entries (kind, establishment_id, account_id, amount, amount_ht, vat_amount, vat_rate,
    delivery_fee, payment_method, transaction_ref, order_ref, collector_id, collector_role, to_remit, created_by)
  values ('collection', p_est, v_acc, p_amount, v_ht, v_vat, v_rate, coalesce(p_delivery_fee,0), p_method,
    v_ref, nullif(trim(p_order_ref),''), auth.uid(), v_role, v_to_remit, auth.uid())
  returning id into v_id;
  perform public.log_activity('create','collection', v_id, p_est, jsonb_build_object('amount', p_amount, 'method', p_method, 'to_remit', v_to_remit));
  return v_id;
end $$;

create or replace function public.remit_collection(p_entry uuid)
returns void language plpgsql security definer set search_path = public as $$
declare e public.entries;
begin
  select * into e from public.entries where id = p_entry for update;
  if e.id is null or e.kind <> 'collection' then raise exception 'Encaissement introuvable'; end if;
  if not (public.can_manage_est(auth.uid(), e.establishment_id) or public.is_cashier_of(auth.uid(), e.establishment_id)) then
    raise exception 'Accès refusé'; end if;
  if not e.to_remit or e.remitted_at is not null then raise exception 'Rien à reverser pour cet encaissement'; end if;
  if e.reverses_id is not null or exists (select 1 from public.entries where reverses_id = e.id) then
    raise exception 'Encaissement annulé'; end if;
  update public.entries set account_id = public.account_for(e.establishment_id, e.payment_method),
    remitted_at = now(), remitted_by = auth.uid() where id = p_entry;
  perform public.log_activity('remit','collection', p_entry, e.establishment_id, jsonb_build_object('amount', e.amount));
end $$;

-- RPC: transfer
create or replace function public.create_transfer(p_from uuid, p_to uuid, p_amount integer, p_date date, p_description text)
returns uuid language plpgsql security definer set search_path = public as $$
declare a1 public.accounts; a2 public.accounts; c1 public.city; c2 public.city; v_id uuid;
begin
  select * into a1 from public.accounts where id = p_from;
  select * into a2 from public.accounts where id = p_to;
  if a1.id is null or a2.id is null then raise exception 'Compte introuvable'; end if;
  if p_from = p_to then raise exception 'Choisissez deux comptes différents'; end if;
  if not public.can_manage_est(auth.uid(), a1.establishment_id) or not public.can_manage_est(auth.uid(), a2.establishment_id) then
    raise exception 'Accès refusé'; end if;
  select city into c1 from public.establishments where id = a1.establishment_id;
  select city into c2 from public.establishments where id = a2.establishment_id;
  if c1 <> c2 then raise exception 'Les transferts se font entre comptes d''une même ville'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Le montant doit être supérieur à 0'; end if;
  insert into public.entries (entry_date, kind, establishment_id, account_id, to_account_id, amount, description, created_by)
  values (coalesce(p_date, public.dakar_today()), 'transfer', a1.establishment_id, p_from, p_to, p_amount, nullif(trim(p_description),''), auth.uid())
  returning id into v_id;
  perform public.log_activity('create','transfer', v_id, a1.establishment_id, jsonb_build_object('amount', p_amount, 'to', p_to));
  return v_id;
end $$;

-- RPC: reversal (annulation)
create or replace function public.reverse_entry(p_entry uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare e public.entries; v_id uuid;
begin
  select * into e from public.entries where id = p_entry for update;
  if e.id is null then raise exception 'Écriture introuvable'; end if;
  if (e.establishment_id is null and not public.has_role(auth.uid(),'owner'))
     or (e.establishment_id is not null and not public.can_manage_est(auth.uid(), e.establishment_id)) then
    raise exception 'Accès refusé'; end if;
  if e.reverses_id is not null then raise exception 'Une annulation ne peut pas être annulée'; end if;
  if exists (select 1 from public.entries where reverses_id = e.id) then raise exception 'Cette écriture est déjà annulée'; end if;
  if nullif(trim(p_reason),'') is null then raise exception 'Indiquez le motif de l''annulation'; end if;
  insert into public.entries (entry_date, kind, establishment_id, account_id, to_account_id, amount, amount_ht, vat_amount,
    vat_rate, vat_deductible, delivery_fee, category_id, supplier, payment_method, description, status, order_ref,
    transaction_ref, collector_id, collector_role, to_remit, remitted_at, reverses_id, created_by)
  values (public.dakar_today(), e.kind, e.establishment_id, e.account_id, e.to_account_id, -e.amount, -e.amount_ht, -e.vat_amount,
    e.vat_rate, e.vat_deductible, -e.delivery_fee, e.category_id, e.supplier, e.payment_method,
    'Annulation : ' || trim(p_reason), e.status, e.order_ref, e.transaction_ref, e.collector_id, e.collector_role,
    false, e.remitted_at, e.id, auth.uid())
  returning id into v_id;
  perform public.log_activity('reverse', e.kind, e.id, e.establishment_id, jsonb_build_object('reason', p_reason, 'reversal', v_id));
  return v_id;
end $$;

create or replace function public.set_opening_balance(p_account uuid, p_amount integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(),'owner') then raise exception 'Réservé au propriétaire'; end if;
  update public.accounts set opening_balance = coalesce(p_amount,0) where id = p_account;
  perform public.log_activity('update','account', p_account, (select establishment_id from public.accounts where id = p_account), jsonb_build_object('opening_balance', p_amount));
end $$;

-- balances view (respects RLS of caller)
create view public.account_balances with (security_invoker = true) as
select a.id, a.establishment_id, a.name, a.type, a.opening_balance,
  a.opening_balance
  + coalesce((select sum(e.amount) from public.entries e where e.account_id = a.id and e.kind in ('income','collection')),0)
  - coalesce((select sum(e.amount) from public.entries e where e.account_id = a.id and e.kind = 'expense' and e.status = 'paid'),0)
  - coalesce((select sum(e.amount) from public.entries e where e.account_id = a.id and e.kind = 'transfer'),0)
  + coalesce((select sum(e.amount) from public.entries e where e.to_account_id = a.id and e.kind = 'transfer'),0)
  as balance
from public.accounts a;
grant select on public.account_balances to authenticated;

-- lock down function execution
revoke execute on function public.create_income, public.create_expense, public.pay_expense, public.create_collection,
  public.remit_collection, public.create_transfer, public.reverse_entry, public.set_opening_balance,
  public.log_activity, public.can_manage_est, public.is_cashier_of, public.is_driver_of, public.can_access_receipt,
  public.account_for, public.current_vat_rate from public, anon;
grant execute on function public.create_income, public.create_expense, public.pay_expense, public.create_collection,
  public.remit_collection, public.create_transfer, public.reverse_entry, public.set_opening_balance,
  public.can_manage_est, public.is_cashier_of, public.is_driver_of, public.can_access_receipt,
  public.account_for, public.current_vat_rate to authenticated, service_role;
revoke execute on function public.log_activity from authenticated;
do $$
begin
  if exists (select 1 from pg_policies where roles && array['public', 'anon']::name[] and concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') then
    raise exception 'a policy that calls has_role still applies to anon';
  end if;
end $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- seed (idempotent)
insert into public.settings (id) values (1) on conflict do nothing;
insert into public.establishments (id, name, concept, city) values
 ('10000000-0000-0000-0000-000000000001','SOMUST Dakar','SOMUST','dakar'),
 ('10000000-0000-0000-0000-000000000002','SO ICY Dakar','SO ICY','dakar'),
 ('10000000-0000-0000-0000-000000000003','SOMUST Saly','SOMUST','saly'),
 ('10000000-0000-0000-0000-000000000004','SO ICY Saly','SO ICY','saly')
on conflict (id) do nothing;
insert into public.accounts (establishment_id, name, type)
select e.id, e.name || ' · ' || t.label, t.type from public.establishments e
cross join (values ('cash','Caisse espèces'),('wave','Wave'),('orange_money','Orange Money'),('bank','Banque')) as t(type,label)
on conflict (establishment_id, type) do nothing;
insert into public.categories (name, kind) values
 ('Matières premières','expense'),('Emballages','expense'),('Salaires et primes','expense'),('Loyer','expense'),
 ('Électricité','expense'),('Eau','expense'),('Gaz','expense'),('Internet et téléphone','expense'),
 ('Carburant et transport de livraison','expense'),('Entretien','expense'),('Marketing','expense'),('Matériel','expense'),
 ('Impôts et taxes','expense'),('Frais Wave / Orange Money / bancaires','expense'),('Divers','expense'),
 ('Ventes sur place','income'),('Apport de fonds','income'),('Autres recettes','income')
on conflict (name, kind) do nothing;
