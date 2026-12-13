-- =============================================================================
-- Variant Seed B: P1 has 5 confirmed stages (PA4C F02/F04 §1.3, "Seed B stages").
-- Used by the schedule editor cases TC-F02-08 to 12. Load after a db reset.
-- Without this file P1 has 0 stages, which is Seed A.
-- Stage ids are fixed (...d1 to ...d5) so test scripts can refer to S1–S5.
-- =============================================================================

insert into public.stages (id, project_id, name, sequence_order, planned_start_date, planned_end_date,
                           actual_start_date, actual_end_date, status)
values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1', 'Site preparation', 1,
   '2026-11-02', '2026-11-08', '2026-11-02', '2026-11-07', 'completed'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000b1', 'Foundation',       2,
   '2026-11-09', '2026-11-29', '2026-11-09', null,         'in_progress'),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000b1', 'Rough structure',  3,
   '2026-11-30', '2027-01-31', null,         null,         'not_started'),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000b1', 'Roof',             4,
   '2027-02-01', '2027-02-20', null,         null,         'not_started'),
  ('00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-0000000000b1', 'Finishing',        5,
   '2027-02-21', '2027-04-30', null,         null,         'not_started');

-- Assignments: crew1 -> S2 (F02/F04 §1.2), crew3 -> S3 (F01/F03 §1.2).
-- member_id is looked up from project_members (created in 10_projects.sql).
insert into public.stage_assignments (project_id, stage_id, member_id)
select m.project_id, a.stage_id, m.id
from (values ('00000000-0000-0000-0000-0000000000d2'::uuid, '00000000-0000-0000-0000-0000000000c1'::uuid),
             ('00000000-0000-0000-0000-0000000000d3'::uuid, '00000000-0000-0000-0000-0000000000c3'::uuid))
       as a (stage_id, user_id)
join public.project_members m
  on m.project_id = '00000000-0000-0000-0000-0000000000b1' and m.user_id = a.user_id;
