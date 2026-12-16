-- =============================================================================
-- Seed 20: large demo data set for P3 "Go Vap renovation" (owner1)
-- PA4C F02/F04 §1.3; used by NFR-01 (performance) and the AI cases (UC-10).
--
-- Required by the test documents:
--   * 100 expenses; those in category "Materials" total exactly 412,500,000 VND
--   * one expense note "call 0912 345 678 or tho.test@example.com" (PII sanitizer, ADR-006)
--   * 20 workers; Worker_01 = "Trần Văn Thử", Mason, phone 0901 234 567
--   * 30 days of attendance
-- Everything else (planned amounts, other names, rates, item prices) is an
-- assumption chosen to look realistic; tests must not depend on it.
--
-- Dates are relative to current_date so the data always falls inside the
-- 30-day window used by get_ai_project_context.
-- =============================================================================

-- 1. Category plan. The 4 default categories come from projects_seed_categories;
--    "Materials" is added for the test documents. Planned total = 1,850,000,000.
insert into public.budget_categories (project_id, name, planned_amount, sort_order)
values ('00000000-0000-0000-0000-0000000000b3', 'Materials', 600000000, 5);

update public.budget_categories c
set planned_amount = v.planned
from (values ('Rough Construction', 700000000),
             ('Finishing',          350000000),
             ('Labour',             150000000),
             ('Contingency',         50000000)) as v (name, planned)
where c.project_id = '00000000-0000-0000-0000-0000000000b3' and c.name = v.name;

-- 2. Workers. Worker_01 is fixed by the tests; phone stored without spaces
--    because workers.phone must match ^0[0-9]{9}$.
--    get_ai_project_context numbers workers by created_at (then id). The whole
--    seed runs in one transaction, so now() is the same for every row and the
--    aliases would follow the random ids. created_at is therefore set one
--    minute apart, so Worker_01 is always "Trần Văn Thử (Mason)".
insert into public.workers (project_id, full_name, phone, trade, rate_type, agreed_rate, created_at)
values ('00000000-0000-0000-0000-0000000000b3', 'Trần Văn Thử', '0901234567', 'Mason', 'daily', 550000,
        now() - interval '1 day');

-- Workers 02–20: every 4th worker is paid by the hour; every 3rd has no phone.
insert into public.workers (project_id, full_name, phone, trade, rate_type, agreed_rate, created_at)
select '00000000-0000-0000-0000-0000000000b3',
       (array['Nguyễn Văn An', 'Lê Văn Bình', 'Phạm Văn Cường', 'Hoàng Văn Dũng', 'Võ Văn Em',
              'Đặng Văn Phúc', 'Bùi Văn Giang', 'Đỗ Văn Hải', 'Hồ Văn Khoa', 'Ngô Văn Lâm',
              'Dương Văn Minh', 'Lý Văn Nam', 'Trịnh Văn Phong', 'Mai Văn Quang', 'Đinh Văn Sơn',
              'Tạ Văn Tài', 'Lương Văn Uy', 'Châu Văn Vinh', 'Kiều Văn Xuân'])[n - 1],
       case when n % 3 = 0 then null else '09' || lpad(n::text, 8, '0') end,
       (array['Mason', 'Helper', 'Electrician', 'Plumber', 'Carpenter', 'Painter'])[1 + n % 6],
       case when n % 4 = 0 then 'hourly' else 'daily' end::public.rate_type,
       case when n % 4 = 0 then 60000 else 350000 + (n % 5) * 25000 end,
       now() - interval '1 day' + (n - 1) * interval '1 minute'
from generate_series(2, 20) as n;

-- 3. Expenses (100 rows).
-- 3a. 50 "Materials" expenses. unit_price = 825,000 + ((n % 5) - 2) * 25,000 and
--     (n % 5) - 2 sums to 0 over every 5 rows, so the total is exactly
--     50 × 10 × 825,000 = 412,500,000 VND.
insert into public.expenses (project_id, category_id, item_name, quantity, unit, unit_price,
                             transaction_date, created_by)
select '00000000-0000-0000-0000-0000000000b3',
       (select id from public.budget_categories
        where project_id = '00000000-0000-0000-0000-0000000000b3' and name = 'Materials'),
       (array['Cement', 'Steel bar', 'Bricks', 'Sand', 'Ceramic tiles'])[1 + n % 5],
       10,
       (array['bag', 'kg', 'pallet', 'm3', 'box'])[1 + n % 5],
       825000 + ((n % 5) - 2) * 25000,
       current_date - (n % 60),
       '00000000-0000-0000-0000-0000000000a1'
from generate_series(1, 50) as n;

-- 3b. 49 expenses spread over the other four categories.
insert into public.expenses (project_id, category_id, item_name, quantity, unit, unit_price,
                             transaction_date, created_by)
select '00000000-0000-0000-0000-0000000000b3',
       (select id from public.budget_categories
        where project_id = '00000000-0000-0000-0000-0000000000b3'
          and name = (array['Rough Construction', 'Finishing', 'Labour', 'Contingency'])[1 + n % 4]),
       (array['Formwork rental', 'Paint', 'Crew bonus', 'Site cleaning'])[1 + n % 4] || ' #' || n,
       1,
       'lot',
       1000000 + n * 50000,
       current_date - (n % 60),
       '00000000-0000-0000-0000-0000000000a1'
from generate_series(1, 49) as n;

-- 3c. Expense 100: the note keeps the spaces on purpose. It is free text that
--     PiiSanitizer must clean before the prompt is built (ADR-006, layer 2).
insert into public.expenses (project_id, category_id, item_name, quantity, unit, unit_price,
                             transaction_date, note, created_by)
values ('00000000-0000-0000-0000-0000000000b3',
        (select id from public.budget_categories
         where project_id = '00000000-0000-0000-0000-0000000000b3' and name = 'Finishing'),
        'Plumbing fixtures', 1, 'lot', 4500000, current_date - 1,
        'call 0912 345 678 or tho.test@example.com',
        '00000000-0000-0000-0000-0000000000a1');

-- 4. Attendance: every worker, every day from current_date - 29 to current_date.
--    The trigger snapshot_attendance_rate fills rate_type_snapshot and captured_rate.
--    Daily workers: mostly full days, some half days and absences.
--    Hourly workers: 8 hours, or absent.
insert into public.attendance_records (project_id, worker_id, work_date, status, units, recorded_by)
select w.project_id, w.id, current_date - g, s.status, s.units,
       '00000000-0000-0000-0000-0000000000a1'
from public.workers w
cross join generate_series(0, 29) as g
-- pick a status from the day and the worker so the pattern differs per worker
cross join lateral (
  select case
           when (g + length(w.full_name)) % 11 = 0 then 'absent'
           when w.rate_type = 'hourly'              then 'hourly'
           when (g + length(w.full_name)) % 7 = 0  then 'half_day'
           else 'full_day'
         end::public.attendance_status as status
) st
cross join lateral (
  select st.status,
         case st.status when 'absent' then 0 when 'half_day' then 0.5
                        when 'full_day' then 1 else 8 end::numeric as units
) s
where w.project_id = '00000000-0000-0000-0000-0000000000b3';
