-- =============================================================================
-- Seed 00: test accounts (PA4 TD-01; PA4C §1.2 of both test case documents)
--
-- LOCAL / TEST ONLY. Every account shares the password Test@12345.
-- Fixed UUIDs so later seed files and test scripts can refer to each account:
--   owners  ...a1–a3   crew leaders ...c1–c4   unrelated user ...e1
-- newowner@test.local and newcrew@test.local are NOT seeded on purpose:
-- they are used by the sign-up (TC-ACC-01) and invitation (TC-ACC-05) cases.
--
-- Inserting into auth.users fires the trigger on_auth_user_created, which
-- creates the matching public.profiles row from raw_user_meta_data.full_name.
-- Project memberships and stage assignments are created in 10_projects.sql.
-- =============================================================================

with accounts (id, email, full_name) as (
  values
    ('00000000-0000-0000-0000-0000000000a1'::uuid, 'owner1@test.local',   'Owner A'),        -- owns P1 and P3
    ('00000000-0000-0000-0000-0000000000a2'::uuid, 'owner2@test.local',   'Owner B'),        -- owns P2
    ('00000000-0000-0000-0000-0000000000a3'::uuid, 'owner3@test.local',   'Owner C'),        -- 0 projects (TC-ACC-04)
    ('00000000-0000-0000-0000-0000000000c1'::uuid, 'crew1@test.local',    'Crew Leader 1'),  -- P1: stage (S2) + attendance
    ('00000000-0000-0000-0000-0000000000c2'::uuid, 'crew2@test.local',    'Crew Leader 2'),  -- P1: attendance only
    ('00000000-0000-0000-0000-0000000000c3'::uuid, 'crew3@test.local',    'Crew Leader 3'),  -- P1: stage (S3) only
    ('00000000-0000-0000-0000-0000000000c4'::uuid, 'crew4@test.local',    'Crew Leader 4'),  -- P1: no permission
    ('00000000-0000-0000-0000-0000000000e1'::uuid, 'outsider@test.local', 'Outsider')        -- no project, no membership
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  -- GoTrue reads these as strings: NULL breaks sign-in, so use ''
  confirmation_token, recovery_token, email_change_token_new, email_change)
select
  '00000000-0000-0000-0000-000000000000', a.id, 'authenticated', 'authenticated', a.email,
  extensions.crypt('Test@12345', extensions.gen_salt('bf')),   -- bcrypt, as Supabase stores it
  now(),                                                        -- email already verified
  '{"provider":"email","providers":["email"]}',
  jsonb_build_object('full_name', a.full_name),
  now(), now(), '', '', '', ''
from accounts a;

-- One e-mail identity per user; without it the account cannot sign in.
insert into auth.identities (provider_id, user_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       now(), now(), now()
from auth.users u
where u.email like '%@test.local';
