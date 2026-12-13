-- =============================================================================
-- Variant Seed C: P1 total budget 20,000,000 VND split over the 4 default
-- categories, no expenses (PA4C F01/F03 §1.3). Used by the budget cases.
-- Without this file P1 has no budget and 4 categories at 0, which is Seed C0.
-- Do not combine with seed_p1_materials.sql: both set the P1 budget.
-- =============================================================================

insert into public.project_budgets (project_id, total_planned_amount)
values ('00000000-0000-0000-0000-0000000000b1', 20000000);

update public.budget_categories c
set planned_amount = v.planned
from (values ('Rough Construction', 10000000),
             ('Finishing',           6000000),
             ('Labour',              3000000),
             ('Contingency',         1000000)) as v (name, planned)
where c.project_id = '00000000-0000-0000-0000-0000000000b1' and c.name = v.name;
