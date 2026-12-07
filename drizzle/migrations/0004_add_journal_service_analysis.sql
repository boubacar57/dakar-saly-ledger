create or replace function public.journal_service_analysis(p_journal uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'service_id', s.id,
    'service_position', s.service_position,
    'name', s.name,
    'gross_sales', s.gross_sales,
    'discounts', s.discounts,
    'net_sales', s.gross_sales - s.discounts,
    'ch_cash', s.ch_cash,
    'ch_wave', s.ch_wave,
    'ch_om', s.ch_om,
    'ch_card', s.ch_card,
    'channel_total', s.ch_cash + s.ch_wave + s.ch_om + s.ch_card,
    'channel_gap', (s.ch_cash + s.ch_wave + s.ch_om + s.ch_card) - (s.gross_sales - s.discounts),
    'cash_start', s.cash_start,
    'cash_out', coalesce(l.cash_out, 0),
    'cash_expected', s.cash_start + s.ch_cash - coalesce(l.cash_out, 0),
    'cash_counted', s.cash_counted,
    'cash_variance', coalesce(s.cash_counted, 0) - (s.cash_start + s.ch_cash - coalesce(l.cash_out, 0)),
    'pos_out_total', s.pos_out_total
  ) order by s.service_position), '[]'::jsonb)
  from public.journal_services s
  left join lateral (
    select coalesce(sum(case when ln.support = 'cash' then ln.amount_ttc end), 0) as cash_out
    from public.journal_lines ln
    where ln.service_id = s.id
  ) l on true
  where s.journal_id = p_journal
$$;

revoke execute on function public.journal_service_analysis(uuid) from public, anon;
grant execute on function public.journal_service_analysis(uuid) to authenticated, service_role;