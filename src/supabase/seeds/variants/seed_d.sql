-- =============================================================================
-- Variant Seed D: workers W1–W4 in P1 (PA4C F01/F03 §1.3). Used by the
-- workforce cases TC-F03-xx. Worker ids are fixed (...f1 to ...f4).
-- W2 (hourly, 50,000) is also the worker "CN01" of test data TD-03.
-- =============================================================================

-- W3 is created active first: the trigger snapshot_attendance_rate refuses
-- attendance for inactive workers (FR-18), and the trigger also copies the
-- 400,000 rate into captured_rate.
insert into public.workers (id, project_id, full_name, phone, trade, rate_type, agreed_rate, is_active)
values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 'Nguyễn Văn Ba', '0901111222', 'Mason',       'daily',  500000, true),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000b1', 'Trần Thị Bốn',  null,         'Helper',      'hourly',  50000, true),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000b1', 'Lê Văn Năm',    '0902333444', 'Electrician', 'daily',  400000, true),
  ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-0000000000b1', 'Bùi Văn Tám',   null,         'Labourer',    'daily',  300000, true);

insert into public.attendance_records (project_id, worker_id, work_date, status, units, recorded_by)
values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f3', '2026-11-20', 'full_day', 1,   '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f3', '2026-11-21', 'half_day', 0.5, '00000000-0000-0000-0000-0000000000a1');

-- Then deactivate W3 (soft deactivation, FR-18).
update public.workers set is_active = false
where id = '00000000-0000-0000-0000-0000000000f3';
