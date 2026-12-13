-- =============================================================================
-- Seed 10: projects P1–P3, budgets, crew leaders of P1, the worker of P2
-- (PA4 TD-01; PA4C §1.2–1.3). Runs after 00_accounts.sql: projects.owner_id
-- references profiles, which the accounts seed creates.
-- The trigger projects_seed_categories gives every project its 4 default
-- categories, so none are inserted here.
-- =============================================================================

-- P1: Thu Duc 3-floor house (owner1). Baseline = Seed A (no stages) + Seed C0
-- (no budget, the 4 default categories created by projects_seed_categories).
insert into public.projects (id, owner_id, name, construction_type, floor_count, floor_area_m2, target_start_date)
values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1',
        'Thu Duc 3-floor house', 'new_build', 3, 180, '2026-11-02');

-- P2: Binh Thanh townhouse (owner2).
-- construction_type is not given in PA4C; 'renovation' assumed.
insert into public.projects (id, owner_id, name, construction_type)
values ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a2',
        'Binh Thanh townhouse', 'renovation');

-- P3: Go Vap renovation (owner1). Demo data is in 20_p3_demo_data.sql.
insert into public.projects (id, owner_id, name, construction_type)
values ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a1',
        'Go Vap renovation', 'renovation');

-- Budgets: P2 = 2,740,000,000, P3 = 1,850,000,000. P1 has no budget (Seed C0).
insert into public.project_budgets (project_id, total_planned_amount)
values ('00000000-0000-0000-0000-0000000000b2', 2740000000),
       ('00000000-0000-0000-0000-0000000000b3', 1850000000);

-- Crew leaders of P1 (active members). Stage assignments for crew1 (S2) and
-- crew3 (S3) are in variants/seed_b.sql, because stages exist only in Seed B.
insert into public.project_members
    (project_id, user_id, status, can_record_attendance, can_update_assigned_stages, accepted_at)
values
    ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c1', 'active', true,  true,  now()),  -- crew1: attendance + stage
    ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c2', 'active', true,  false, now()),  -- crew2: attendance only
    ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c3', 'active', false, true,  now()),  -- crew3: stage only
    ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c4', 'active', false, false, now());  -- crew4: neither

-- P2's worker, used to prove owner1 never sees owner2's data.
-- PA4C gives only the name and phone; trade and rate are assumed.
insert into public.workers (project_id, full_name, phone, trade, rate_type, agreed_rate)
values ('00000000-0000-0000-0000-0000000000b2', 'Lê Thị Khác', '0933444555', 'Mason', 'daily', 1000000);
