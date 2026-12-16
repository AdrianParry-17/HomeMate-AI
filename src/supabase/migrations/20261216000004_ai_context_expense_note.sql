-- -----------------------------------------------------------------------------
-- Two additions to the AI project context (ADR-004, ADR-006):
--
-- 1. Expense notes. get_ai_project_context returned only the item name of the
--    10 latest expenses; owners write useful details in the note, so it is now
--    included. Notes are free text and may contain phone numbers or e-mail
--    addresses: the Edge Functions run PiiSanitizer on every string of this
--    snapshot before it reaches the AI (ADR-006 layer 2).
-- 2. The unit of labour. "units" mixed days (daily workers) and hours (hourly
--    workers), so the AI could not tell 26.5 days from 208 hours. Each labour
--    row now has "unit": "days" or "hours", taken from the rate type captured
--    on the attendance records. Rows are listed in alias order (Worker_01 first).
-- -----------------------------------------------------------------------------
create or replace function public.get_ai_project_context(p_project_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  ctx jsonb;
begin
  if not private.is_project_owner(p_project_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  with w as (
    select id, trade,
           'Worker_' || lpad(row_number() over (order by created_at, id)::text, 2, '0') as alias
    from public.workers where project_id = p_project_id
  )
  select jsonb_build_object(
    'project', (select jsonb_build_object(
                  'type', construction_type, 'floors', floor_count, 'area_m2', floor_area_m2,
                  'target_start', target_start_date, 'target_end', target_end_date)
                from public.projects where id = p_project_id),
    'budget', (select to_jsonb(s) - 'project_id'
               from public.v_project_financial_summary s where s.project_id = p_project_id),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object(
                     'name', name, 'planned', planned_amount, 'spent', actual_spent,
                     'state', threshold_state) order by sort_order), '[]'::jsonb)
                   from public.v_category_spending where project_id = p_project_id),
    'stages', (select coalesce(jsonb_agg(jsonb_build_object(
                 'order', sequence_order, 'name', name, 'status', status,
                 'planned_start', planned_start_date, 'planned_end', planned_end_date)
                 order by sequence_order), '[]'::jsonb)
               from public.stages where project_id = p_project_id),
    'recent_expenses', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
                          select e.item_name, c.name as category, e.line_total, e.transaction_date, e.note
                          from public.expenses e
                          join public.budget_categories c on c.id = e.category_id
                          where e.project_id = p_project_id
                          order by e.transaction_date desc, e.created_at desc
                          limit 10) x),
    'labour_last_30_days', (select coalesce(jsonb_agg(jsonb_build_object(
                              'worker', w.alias || ' (' || w.trade || ')',
                              'units', t.units,
                              'unit', case t.rate_type_snapshot when 'hourly' then 'hours' else 'days' end,
                              'estimated_wage', t.wage) order by w.alias), '[]'::jsonb)
                            from (select worker_id, rate_type_snapshot, sum(units) as units,
                                         sum(round(units * captured_rate))::bigint as wage
                                  from public.attendance_records
                                  where project_id = p_project_id
                                    and work_date >= (now() at time zone 'Asia/Ho_Chi_Minh')::date - 30
                                  group by worker_id, rate_type_snapshot) t
                            join w on w.id = t.worker_id),
    'recent_chat', (select coalesce(jsonb_agg(jsonb_build_object('role', role, 'content', content)
                      order by created_at), '[]'::jsonb)
                    from (select role, content, created_at from public.ai_chat_messages
                          where project_id = p_project_id
                          order by created_at desc limit 6) h)
  ) into ctx;
  return ctx;
end $$;
