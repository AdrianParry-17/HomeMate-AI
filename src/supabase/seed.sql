-- Test accounts (TD-01 + C1–C3 additions). All use the same test password, recorded in README.
do $$
declare u record;
begin
  for u in select * from (values
    ('00000000-0000-0000-0000-000000000001'::uuid, 'owner1@test.local',   'Owner A'),
    ('00000000-0000-0000-0000-000000000002'::uuid, 'owner2@test.local',   'Owner B'),
    ('00000000-0000-0000-0000-000000000011'::uuid, 'crew1@test.local',    'Crew 1'),
    ('00000000-0000-0000-0000-000000000012'::uuid, 'crew2@test.local',    'Crew 2'),
    ('00000000-0000-0000-0000-000000000013'::uuid, 'crew3@test.local',    'Crew 3'),
    ('00000000-0000-0000-0000-000000000014'::uuid, 'crew4@test.local',    'Crew 4'),
    ('00000000-0000-0000-0000-000000000003'::uuid, 'owner3@test.local',   'Owner C'),
    ('00000000-0000-0000-0000-000000000099'::uuid, 'outsider@test.local', 'Outsider')
  ) as t(id, email, name) loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('<test-password>', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', u.name),
      now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email),
      'email', now(), now(), now());
  end loop;
end $$;

-- Projects: Owner A owns P1 and P3, Owner B owns P2 (TD-01)
insert into public.projects (id, owner_id, name, construction_type, floor_count, floor_area_m2, target_start_date) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Thu Duc 3-floor house', 'new_build', 3, 180, '2026-11-02'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'Go Vap renovation', 'renovation', null, null, null),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'Binh Thanh townhouse', 'new_build', null, null, null);

insert into public.project_budgets (project_id, total_planned_amount) values
  ('10000000-0000-0000-0000-000000000001', 500000000),
  ('10000000-0000-0000-0000-000000000003', 1850000000),
  ('10000000-0000-0000-0000-000000000002', 2740000000);

-- Crew leaders on P1 with their two permissions
insert into public.project_members (project_id, user_id, status, can_record_attendance, can_update_assigned_stages, accepted_at) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000011', 'active', true,  true,  now()),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000012', 'active', true,  false, now()),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000013', 'active', false, true,  now()),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000014', 'active', false, false, now());

-- TODO: Seed B stages for P1, Seed D workers, P3 demo data (100 expenses, 20 workers),
-- following section 1 of the two PA4 test case documents.