-- Retour arrière du module « Journal quotidien » (à exécuter seulement sur décision explicite).
drop function if exists public.journal_service_analysis(uuid);
drop function if exists public.reopen_journal(uuid, text);
drop function if exists public.visa_journal(uuid, text, text, text);
drop function if exists public.submit_journal(uuid);
drop function if exists public.delete_journal_line(uuid);
drop function if exists public.save_journal_line(uuid, uuid, uuid, text, text, text, text, text, integer, text, date, text);
drop function if exists public.save_journal_service(uuid, integer, text, timestamptz, timestamptz, text, text, integer, integer, integer, integer, integer, integer, integer, text, integer, integer);
drop function if exists public.save_journal(uuid, date, integer);
drop function if exists public.journal_analysis(uuid);
drop function if exists public.journal_carry_balance(uuid, date);
drop function if exists public.journal_net_global(uuid);
drop table if exists public.journal_lines;
drop table if exists public.journal_services;
drop table if exists public.daily_journals;
drop function if exists public.can_read_journal(uuid, uuid);
-- Le compte Coffre n'est retiré que s'il n'a aucune écriture.
delete from public.accounts a where a.type = 'coffre'
  and not exists (select 1 from public.entries e where e.account_id = a.id or e.to_account_id = a.id);
alter table public.accounts drop constraint if exists accounts_type_check;
alter table public.accounts add constraint accounts_type_check check (type in ('cash','wave','orange_money','bank'));
alter table public.establishments drop column if exists break_even_threshold,
  drop column if exists director_name, drop column if exists manager_name;
