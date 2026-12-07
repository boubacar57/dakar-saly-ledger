-- =====================================================================
-- Module « Journal quotidien et Analyse financière »
-- Migrations additives uniquement : aucun DROP de table ni de colonne,
-- aucun renommage, aucune donnée réécrite.
-- Retour arrière : supprimer les 3 nouvelles tables, les 3 colonnes
-- ajoutées à establishments, et retirer 'coffre' de accounts_type_check.
-- =====================================================================

-- 0. Le coffre devient un type de compte possible
alter table public.accounts drop constraint if exists accounts_type_check;
alter table public.accounts add constraint accounts_type_check
  check (type in ('cash','wave','orange_money','bank','coffre'));

-- 1. Paramètres d'établissement : gérante, direction, seuil de rentabilité
alter table public.establishments
  add column if not exists manager_name text not null default 'Hawa Déme',
  add column if not exists director_name text not null default 'Harouna Sarr',
  add column if not exists break_even_threshold integer not null default 170000;

comment on column public.establishments.manager_name is 'Gérante affichée dans l''en-tête du journal quotidien';
comment on column public.establishments.director_name is 'Direction affichée dans l''en-tête du journal quotidien';
comment on column public.establishments.break_even_threshold is 'Seuil de rentabilité quotidien en FCFA, paramétrable par établissement';

-- 2. Fiche journal quotidien : une seule par établissement et par date
create table public.daily_journals (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id),
  journal_date date not null,
  status text not null default 'draft',
  previous_balance integer not null default 0,
  manager_visa_at timestamptz,
  manager_visa_by uuid,
  manager_signature text,
  director_visa_at timestamptz,
  director_visa_by uuid,
  director_signature text,
  reopen_reason text,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_journals_unique_date unique (establishment_id, journal_date),
  constraint daily_journals_status check (status in ('draft','submitted','visa_manager','visa_director'))
);

grant select on public.daily_journals to authenticated;
grant all on public.daily_journals to service_role;

alter table public.daily_journals enable row level security;

create policy "daily_journals read" on public.daily_journals
  for select to authenticated
  using (
    public.can_manage_est(auth.uid(), establishment_id)
    or public.is_cashier_of(auth.uid(), establishment_id)
    or public.is_driver_of(auth.uid(), establishment_id)
  );

-- 3. Helper : un utilisateur peut-il lire ce journal ?
create or replace function public.can_read_journal(_uid uuid, _journal uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.daily_journals j
    where j.id = _journal
      and (public.can_manage_est(_uid, j.establishment_id)
           or public.is_cashier_of(_uid, j.establishment_id)
           or public.is_driver_of(_uid, j.establishment_id))
  )
$$;

revoke execute on function public.can_read_journal(uuid, uuid) from public, anon;
grant execute on function public.can_read_journal(uuid, uuid) to authenticated, service_role;

-- 4. Services de la journée
create table public.journal_services (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.daily_journals(id) on delete cascade,
  service_position integer not null default 1,
  name text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  opener_name text,
  closer_name text,
  gross_sales integer not null default 0,
  discounts integer not null default 0,
  ch_cash integer not null default 0,
  ch_wave integer not null default 0,
  ch_om integer not null default 0,
  ch_card integer not null default 0,
  cash_start integer not null default 0,
  cash_start_reason text,
  cash_counted integer,
  pos_out_total integer not null default 0,
  constraint journal_services_unique_position unique (journal_id, service_position),
  constraint journal_services_non_negative check (
    gross_sales >= 0 and discounts >= 0 and discounts <= gross_sales
    and ch_cash >= 0 and ch_wave >= 0 and ch_om >= 0 and ch_card >= 0
    and cash_start >= 0 and pos_out_total >= 0
  )
);

grant select on public.journal_services to authenticated;
grant all on public.journal_services to service_role;

alter table public.journal_services enable row level security;

create policy "journal_services read" on public.journal_services
  for select to authenticated
  using (public.can_read_journal(auth.uid(), journal_id));

create index journal_services_journal_idx on public.journal_services (journal_id);

-- 5. Lignes d'achats, charges, salaires et fournisseurs de stock
create table public.journal_lines (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.daily_journals(id) on delete cascade,
  service_id uuid references public.journal_services(id) on delete set null,
  line_type text not null,
  beneficiary text not null,
  piece_ref text,
  support text not null,
  designation text not null,
  amount_ttc integer not null,
  vat_amount integer not null default 0,
  amount_ht integer not null,
  order_ref text,
  due_date date,
  pay_status text not null default 'paid',
  created_at timestamptz not null default now(),
  constraint journal_lines_type check (line_type in ('salary','charge','purchase','stock_supplier')),
  constraint journal_lines_support check (support in ('coffre','cash','wave','orange_money','card','bank')),
  constraint journal_lines_pay_status check (pay_status in ('paid','partial','due')),
  constraint journal_lines_amount check (amount_ttc > 0)
);

grant select on public.journal_lines to authenticated;
grant all on public.journal_lines to service_role;

alter table public.journal_lines enable row level security;

create policy "journal_lines read" on public.journal_lines
  for select to authenticated
  using (public.can_read_journal(auth.uid(), journal_id));

create index journal_lines_journal_idx on public.journal_lines (journal_id);
create index journal_lines_service_idx on public.journal_lines (service_id);

-- 6. Calculs dans la base -------------------------------------------------

create or replace function public.journal_net_global(p_journal uuid)
returns integer
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce((select sum(gross_sales - discounts) from public.journal_services where journal_id = p_journal), 0)
       - coalesce((select sum(case when line_type = 'stock_supplier' then amount_ht else amount_ttc end)
                   from public.journal_lines where journal_id = p_journal), 0)
$$;

create or replace function public.journal_carry_balance(p_est uuid, p_date date)
returns integer
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(
    (select j.previous_balance + public.journal_net_global(j.id)
       from public.daily_journals j
       where j.establishment_id = p_est and j.journal_date < p_date
       order by j.journal_date desc
       limit 1),
    0)
$$;

create or replace function public.journal_analysis(p_journal uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
with j as (
  select id, establishment_id, journal_date, previous_balance from public.daily_journals where id = p_journal
),
s as (
  select
    coalesce(sum(gross_sales),0) as gross,
    coalesce(sum(discounts),0) as disc,
    coalesce(sum(ch_cash),0) as cash,
    coalesce(sum(ch_wave),0) as wave,
    coalesce(sum(ch_om),0) as om,
    coalesce(sum(ch_card),0) as card,
    coalesce(sum(cash_start),0) as cash_start,
    coalesce(sum(coalesce(cash_counted,0)),0) as cash_counted,
    coalesce(sum(pos_out_total),0) as pos_out
  from public.journal_services where journal_id = p_journal
),
l as (
  select
    coalesce(sum(case when line_type in ('charge','purchase') then amount_ttc end),0) as purchases_charges,
    coalesce(sum(case when line_type = 'salary' then amount_ttc end),0) as salaries,
    coalesce(sum(case when line_type = 'stock_supplier' then amount_ht end),0) as stock_ht,
    coalesce(sum(case when support = 'cash' then amount_ttc end),0) as cash_out
  from public.journal_lines where journal_id = p_journal
),
e as (
  select break_even_threshold from public.establishments where id = (select establishment_id from j)
),
r as (
  select coalesce(sum(amount),0) as recorded
  from public.entries
  where establishment_id = (select establishment_id from j)
    and entry_date = (select journal_date from j)
    and kind in ('income','collection')
)
select jsonb_build_object(
  'gross_sales', s.gross,
  'discounts', s.disc,
  'discount_rate', case when s.gross > 0 then round(s.disc * 100.0 / s.gross, 1) else 0 end,
  'net_sales', s.gross - s.disc,
  'channels', jsonb_build_array(
    jsonb_build_object('channel','cash','amount',s.cash,'pct', case when s.gross - s.disc > 0 then round(s.cash * 100.0 / (s.gross - s.disc), 1) else 0 end),
    jsonb_build_object('channel','wave','amount',s.wave,'pct', case when s.gross - s.disc > 0 then round(s.wave * 100.0 / (s.gross - s.disc), 1) else 0 end),
    jsonb_build_object('channel','orange_money','amount',s.om,'pct', case when s.gross - s.disc > 0 then round(s.om * 100.0 / (s.gross - s.disc), 1) else 0 end),
    jsonb_build_object('channel','card','amount',s.card,'pct', case when s.gross - s.disc > 0 then round(s.card * 100.0 / (s.gross - s.disc), 1) else 0 end)
  ),
  'channel_total', s.cash + s.wave + s.om + s.card,
  'channel_gap', (s.cash + s.wave + s.om + s.card) - (s.gross - s.disc),
  'break_even', coalesce(e.break_even_threshold,0),
  'break_even_reached', (s.gross - s.disc) >= coalesce(e.break_even_threshold,0),
  'break_even_gap_pct', case when coalesce(e.break_even_threshold,0) > 0
      then round(((s.gross - s.disc) - e.break_even_threshold) * 100.0 / e.break_even_threshold, 1) else 0 end,
  'purchases_charges', l.purchases_charges,
  'purchases_charges_pct', case when s.gross - s.disc > 0 then round(l.purchases_charges * 100.0 / (s.gross - s.disc), 1) else 0 end,
  'salaries', l.salaries,
  'day_subtotal', l.purchases_charges + l.salaries,
  'stock_ht', l.stock_ht,
  'total_disbursements', l.purchases_charges + l.salaries + l.stock_ht,
  'net_day', (s.gross - s.disc) - (l.purchases_charges + l.salaries),
  'net_global', (s.gross - s.disc) - (l.purchases_charges + l.salaries) - l.stock_ht,
  'previous_balance', coalesce(j.previous_balance,0),
  'cumulative', coalesce(j.previous_balance,0) + (s.gross - s.disc) - (l.purchases_charges + l.salaries) - l.stock_ht,
  'cash_start', s.cash_start,
  'cash_out', l.cash_out,
  'cash_expected', s.cash_start + s.cash - l.cash_out,
  'cash_counted', s.cash_counted,
  'cash_variance', s.cash_counted - (s.cash_start + s.cash - l.cash_out),
  'pos_out', s.pos_out,
  'pos_unjustified', s.pos_out - l.cash_out,
  'recorded_income', coalesce(r.recorded,0),
  'income_gap', (s.gross - s.disc) - coalesce(r.recorded,0)
)
from s, l, e, r, j
$$;

revoke execute on function public.journal_analysis(uuid) from public, anon;
grant execute on function public.journal_analysis(uuid) to authenticated, service_role;
revoke execute on function public.journal_net_global(uuid) from public, anon;
grant execute on function public.journal_net_global(uuid) to authenticated, service_role;
revoke execute on function public.journal_carry_balance(uuid, date) from public, anon;
grant execute on function public.journal_carry_balance(uuid, date) to authenticated, service_role;

-- 7. Écritures sécurisées -------------------------------------------------

create or replace function public.save_journal(p_est uuid, p_date date, p_previous_balance integer)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid; v_status text;
begin
  if not public.can_manage_est(auth.uid(), p_est) and not public.is_cashier_of(auth.uid(), p_est) then
    raise exception 'Accès refusé à cet établissement';
  end if;
  if public.has_role(auth.uid(),'cashier')
     and not public.has_role(auth.uid(),'owner')
     and not public.has_role(auth.uid(),'accountant')
     and coalesce(p_previous_balance,0) <> 0 then
    raise exception 'Le solde antérieur est réservé au comptable et à la direction';
  end if;

  select id, status into v_id, v_status from public.daily_journals
    where establishment_id = p_est and journal_date = p_date;

  if v_id is null then
    insert into public.daily_journals (establishment_id, journal_date, previous_balance, created_by)
    values (p_est, p_date, coalesce(p_previous_balance,0), auth.uid())
    returning id into v_id;
    perform public.log_activity('create','daily_journal', v_id, p_est, jsonb_build_object('date', p_date));
  else
    if v_status = 'visa_director' then
      raise exception 'Journal verrouillé : demandez sa réouverture à la direction';
    end if;
    update public.daily_journals
      set previous_balance = coalesce(p_previous_balance, previous_balance),
          status = 'draft',
          manager_visa_at = null, manager_visa_by = null, manager_signature = null,
          director_visa_at = null, director_visa_by = null, director_signature = null,
          updated_at = now()
      where id = v_id;
    perform public.log_activity('update','daily_journal', v_id, p_est, jsonb_build_object('previous_balance', p_previous_balance));
  end if;
  return v_id;
end
$$;

create or replace function public.save_journal_service(
  p_journal uuid, p_position integer, p_name text,
  p_starts_at timestamptz, p_ends_at timestamptz,
  p_opener text, p_closer text,
  p_gross integer, p_disc integer,
  p_cash integer, p_wave integer, p_om integer, p_card integer,
  p_cash_start integer, p_cash_start_reason text,
  p_cash_counted integer, p_pos_out integer
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_est uuid; v_status text; v_id uuid;
begin
  select establishment_id, status into v_est, v_status from public.daily_journals where id = p_journal;
  if v_est is null then raise exception 'Journal introuvable'; end if;
  if not public.can_manage_est(auth.uid(), v_est) and not public.is_cashier_of(auth.uid(), v_est) then
    raise exception 'Accès refusé à cet établissement';
  end if;
  if v_status = 'visa_director' then
    raise exception 'Journal verrouillé : demandez sa réouverture à la direction';
  end if;
  if p_position is null or p_position < 1 then raise exception 'Numéro de service invalide'; end if;
  if coalesce(p_gross,0) < 0 then raise exception 'Ventes brutes invalides'; end if;
  if coalesce(p_disc,0) < 0 or coalesce(p_disc,0) > coalesce(p_gross,0) then raise exception 'Réductions invalides'; end if;
  if coalesce(p_cash,0) < 0 or coalesce(p_wave,0) < 0 or coalesce(p_om,0) < 0 or coalesce(p_card,0) < 0 then
    raise exception 'Montants par canal invalides';
  end if;

  select id into v_id from public.journal_services
    where journal_id = p_journal and service_position = p_position;

  if v_id is null then
    insert into public.journal_services
      (journal_id, service_position, name, starts_at, ends_at, opener_name, closer_name,
       gross_sales, discounts, ch_cash, ch_wave, ch_om, ch_card,
       cash_start, cash_start_reason, cash_counted, pos_out_total)
    values
      (p_journal, p_position, coalesce(nullif(trim(p_name),''),'Service'), p_starts_at, p_ends_at,
       nullif(trim(coalesce(p_opener,'')),''), nullif(trim(coalesce(p_closer,'')),''),
       coalesce(p_gross,0), coalesce(p_disc,0),
       coalesce(p_cash,0), coalesce(p_wave,0), coalesce(p_om,0), coalesce(p_card,0),
       coalesce(p_cash_start,0), nullif(trim(coalesce(p_cash_start_reason,'')),''),
       p_cash_counted, coalesce(p_pos_out,0))
    returning id into v_id;
    perform public.log_activity('create','journal_service', v_id, v_est, jsonb_build_object('position', p_position));
  else
    update public.journal_services set
      name = coalesce(nullif(trim(p_name),''), name),
      starts_at = p_starts_at, ends_at = p_ends_at,
      opener_name = nullif(trim(coalesce(p_opener,'')),''),
      closer_name = nullif(trim(coalesce(p_closer,'')),''),
      gross_sales = coalesce(p_gross,0), discounts = coalesce(p_disc,0),
      ch_cash = coalesce(p_cash,0), ch_wave = coalesce(p_wave,0),
      ch_om = coalesce(p_om,0), ch_card = coalesce(p_card,0),
      cash_start = coalesce(p_cash_start,0),
      cash_start_reason = nullif(trim(coalesce(p_cash_start_reason,'')),''),
      cash_counted = p_cash_counted, pos_out_total = coalesce(p_pos_out,0)
      where id = v_id;
    perform public.log_activity('update','journal_service', v_id, v_est, jsonb_build_object('position', p_position));
  end if;

  update public.daily_journals set
    status = 'draft',
    manager_visa_at = null, manager_visa_by = null, manager_signature = null,
    director_visa_at = null, director_visa_by = null, director_signature = null,
    updated_at = now()
    where id = p_journal and status <> 'draft';

  return v_id;
end
$$;

create or replace function public.save_journal_line(
  p_journal uuid, p_line uuid, p_service uuid,
  p_type text, p_beneficiary text, p_piece text, p_support text, p_designation text,
  p_amount_ttc integer, p_order_ref text, p_due_date date, p_pay_status text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_est uuid; v_status text; v_id uuid;
        v_rate numeric := public.current_vat_rate();
        v_vat integer; v_ht integer;
begin
  select establishment_id, status into v_est, v_status from public.daily_journals where id = p_journal;
  if v_est is null then raise exception 'Journal introuvable'; end if;
  if not public.can_manage_est(auth.uid(), v_est) then
    raise exception 'Accès refusé : la saisie des achats, charges et salaires est réservée au comptable et à la direction';
  end if;
  if v_status = 'visa_director' then
    raise exception 'Journal verrouillé : demandez sa réouverture à la direction';
  end if;
  if p_type not in ('salary','charge','purchase','stock_supplier') then raise exception 'Type de ligne invalide'; end if;
  if nullif(trim(coalesce(p_support,'')),'') is null then
    raise exception 'Le support de règlement est obligatoire pour chaque ligne';
  end if;
  if p_support not in ('coffre','cash','wave','orange_money','card','bank') then
    raise exception 'Support de règlement invalide';
  end if;
  if nullif(trim(coalesce(p_beneficiary,'')),'') is null then raise exception 'Indiquez le fournisseur ou le bénéficiaire'; end if;
  if nullif(trim(coalesce(p_designation,'')),'') is null then raise exception 'Indiquez la désignation'; end if;
  if p_amount_ttc is null or p_amount_ttc <= 0 then raise exception 'Le montant doit être supérieur à 0'; end if;
  if p_pay_status is null or p_pay_status not in ('paid','partial','due') then p_pay_status := 'paid'; end if;

  if p_type = 'stock_supplier' then
    v_vat := round(p_amount_ttc * v_rate / (100 + v_rate))::integer;
  else
    v_vat := 0;
  end if;
  v_ht := p_amount_ttc - v_vat;

  if p_line is null then
    insert into public.journal_lines
      (journal_id, service_id, line_type, beneficiary, piece_ref, support, designation,
       amount_ttc, vat_amount, amount_ht, order_ref, due_date, pay_status)
    values
      (p_journal, p_service, p_type, trim(p_beneficiary), nullif(trim(coalesce(p_piece,'')),''),
       p_support, trim(p_designation), p_amount_ttc, v_vat, v_ht,
       nullif(trim(coalesce(p_order_ref,'')),''), p_due_date, p_pay_status)
    returning id into v_id;
    perform public.log_activity('create','journal_line', v_id, v_est,
      jsonb_build_object('type', p_type, 'amount_ttc', p_amount_ttc, 'amount_ht', v_ht, 'support', p_support));
  else
    if not exists (select 1 from public.journal_lines where id = p_line and journal_id = p_journal) then
      raise exception 'Ligne introuvable dans ce journal';
    end if;
    update public.journal_lines set
      service_id = p_service, line_type = p_type, beneficiary = trim(p_beneficiary),
      piece_ref = nullif(trim(coalesce(p_piece,'')),''), support = p_support,
      designation = trim(p_designation), amount_ttc = p_amount_ttc,
      vat_amount = v_vat, amount_ht = v_ht,
      order_ref = nullif(trim(coalesce(p_order_ref,'')),''), due_date = p_due_date, pay_status = p_pay_status
      where id = p_line;
    v_id := p_line;
    perform public.log_activity('update','journal_line', v_id, v_est,
      jsonb_build_object('type', p_type, 'amount_ttc', p_amount_ttc, 'amount_ht', v_ht, 'support', p_support));
  end if;

  update public.daily_journals set
    status = 'draft',
    manager_visa_at = null, manager_visa_by = null, manager_signature = null,
    director_visa_at = null, director_visa_by = null, director_signature = null,
    updated_at = now()
    where id = p_journal and status <> 'draft';

  return v_id;
end
$$;

create or replace function public.delete_journal_line(p_line uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_est uuid; v_status text; v_journal uuid;
begin
  select l.journal_id, j.establishment_id, j.status into v_journal, v_est, v_status
    from public.journal_lines l join public.daily_journals j on j.id = l.journal_id
    where l.id = p_line;
  if v_journal is null then raise exception 'Ligne introuvable'; end if;
  if not public.can_manage_est(auth.uid(), v_est) then raise exception 'Accès refusé'; end if;
  if v_status <> 'draft' then raise exception 'Suppression possible uniquement sur un journal brouillon'; end if;
  delete from public.journal_lines where id = p_line;
  perform public.log_activity('delete','journal_line', p_line, v_est, jsonb_build_object('journal', v_journal));
end
$$;

create or replace function public.submit_journal(p_journal uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_est uuid; v_status text; v_rec record; v_net integer; v_sum integer;
begin
  select establishment_id, status into v_est, v_status from public.daily_journals where id = p_journal;
  if v_est is null then raise exception 'Journal introuvable'; end if;
  if not public.can_manage_est(auth.uid(), v_est) then raise exception 'Accès refusé'; end if;
  if v_status not in ('draft','submitted') then raise exception 'Seul un brouillon peut être soumis'; end if;

  if not exists (select 1 from public.journal_services where journal_id = p_journal) then
    raise exception 'Ajoutez au moins un service avant de soumettre';
  end if;

  for v_rec in select * from public.journal_services where journal_id = p_journal order by service_position loop
    v_net := v_rec.gross_sales - v_rec.discounts;
    v_sum := v_rec.ch_cash + v_rec.ch_wave + v_rec.ch_om + v_rec.ch_card;
    if v_sum <> v_net then
      raise exception 'Service % : la somme des canaux (% FCFA) doit égaler les ventes nettes (% FCFA), écart % FCFA',
        v_rec.name, v_sum, v_net, v_sum - v_net;
    end if;
    if v_rec.cash_counted is null then
      raise exception 'Service % : saisissez la caisse réelle comptée', v_rec.name;
    end if;
  end loop;

  update public.daily_journals set status = 'submitted', updated_at = now() where id = p_journal;
  perform public.log_activity('submit','daily_journal', p_journal, v_est, '{}'::jsonb);
end
$$;

create or replace function public.visa_journal(p_journal uuid, p_role text, p_signature text, p_comment text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_est uuid; v_status text; v_pos integer; v_cash_out integer; v_unjustified integer;
begin
  select establishment_id, status into v_est, v_status from public.daily_journals where id = p_journal;
  if v_est is null then raise exception 'Journal introuvable'; end if;
  if nullif(trim(coalesce(p_signature,'')),'') is null then
    raise exception 'La signature est obligatoire pour donner un visa';
  end if;

  if p_role = 'manager' then
    if not public.can_manage_est(auth.uid(), v_est) then raise exception 'Accès refusé'; end if;
    if v_status <> 'submitted' then raise exception 'Le journal doit être soumis avant le visa Gérante'; end if;
    update public.daily_journals set
      status = 'visa_manager', manager_visa_at = now(), manager_visa_by = auth.uid(),
      manager_signature = trim(p_signature), updated_at = now()
      where id = p_journal;
    perform public.log_activity('visa_manager','daily_journal', p_journal, v_est,
      jsonb_build_object('comment', nullif(trim(coalesce(p_comment,'')),'')));
  elsif p_role = 'director' then
    if not public.has_role(auth.uid(),'owner') then raise exception 'Le visa Direction est réservé à la direction'; end if;
    if v_status <> 'visa_manager' then raise exception 'Le visa Gérante doit être donné avant le visa Direction'; end if;
    select coalesce(sum(pos_out_total),0) into v_pos from public.journal_services where journal_id = p_journal;
    select coalesce(sum(case when support = 'cash' then amount_ttc end),0) into v_cash_out
      from public.journal_lines where journal_id = p_journal;
    v_unjustified := v_pos - v_cash_out;
    if v_unjustified > 0 and nullif(trim(coalesce(p_comment,'')),'') is null then
      raise exception 'Un montant de % FCFA reste non justifié : un commentaire est obligatoire pour le visa Direction', v_unjustified;
    end if;
    update public.daily_journals set
      status = 'visa_director', director_visa_at = now(), director_visa_by = auth.uid(),
      director_signature = trim(p_signature), updated_at = now()
      where id = p_journal;
    perform public.log_activity('visa_director','daily_journal', p_journal, v_est,
      jsonb_build_object('comment', nullif(trim(coalesce(p_comment,'')),''), 'unjustified', v_unjustified));
  else
    raise exception 'Rôle de visa invalide';
  end if;
end
$$;

create or replace function public.reopen_journal(p_journal uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_est uuid; v_status text;
begin
  select establishment_id, status into v_est, v_status from public.daily_journals where id = p_journal;
  if v_est is null then raise exception 'Journal introuvable'; end if;
  if not public.has_role(auth.uid(),'owner') then raise exception 'La réouverture est réservée à la direction'; end if;
  if v_status <> 'visa_director' then raise exception 'Seul un journal verrouillé peut être rouvert'; end if;
  if nullif(trim(coalesce(p_reason,'')),'') is null then raise exception 'Indiquez le motif de la réouverture'; end if;
  update public.daily_journals set
    status = 'draft', reopen_reason = trim(p_reason),
    manager_visa_at = null, manager_visa_by = null, manager_signature = null,
    director_visa_at = null, director_visa_by = null, director_signature = null,
    updated_at = now()
    where id = p_journal;
  perform public.log_activity('reopen','daily_journal', p_journal, v_est, jsonb_build_object('reason', trim(p_reason)));
end
$$;

revoke execute on function
  public.save_journal(uuid, date, integer),
  public.save_journal_service(uuid, integer, text, timestamptz, timestamptz, text, text, integer, integer, integer, integer, integer, integer, integer, text, integer, integer),
  public.save_journal_line(uuid, uuid, uuid, text, text, text, text, text, integer, text, date, text),
  public.delete_journal_line(uuid),
  public.submit_journal(uuid),
  public.visa_journal(uuid, text, text, text),
  public.reopen_journal(uuid, text)
from public, anon;

grant execute on function
  public.save_journal(uuid, date, integer),
  public.save_journal_service(uuid, integer, text, timestamptz, timestamptz, text, text, integer, integer, integer, integer, integer, integer, integer, text, integer, integer),
  public.save_journal_line(uuid, uuid, uuid, text, text, text, text, text, integer, text, date, text),
  public.delete_journal_line(uuid),
  public.submit_journal(uuid),
  public.visa_journal(uuid, text, text, text),
  public.reopen_journal(uuid, text)
to authenticated, service_role;

-- 8. Compte « Coffre » par établissement (solde d'ouverture à 0)
insert into public.accounts (establishment_id, name, type, opening_balance)
select e.id, 'Coffre ' || e.name, 'coffre', 0
from public.establishments e
where not exists (
  select 1 from public.accounts a where a.establishment_id = e.id and a.type = 'coffre'
);