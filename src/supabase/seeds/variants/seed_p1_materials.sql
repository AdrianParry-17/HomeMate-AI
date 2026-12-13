-- =============================================================================
-- Variant: P1 budget as described in PA4C F02/F04 §1.3
-- ("Budget 500,000,000 VND, one category Materials (planned 500,000,000)").
--
-- Known conflict with the PA3 schema: the trigger projects_seed_categories
-- always creates the 4 default categories, so P1 cannot have only "Materials".
-- This variant adds "Materials" next to the 4 defaults (left at 0) instead of
-- deleting them. To be confirmed with the author of the F02/F04 document.
-- Do not combine with seed_c.sql: both set the P1 budget.
-- =============================================================================

insert into public.project_budgets (project_id, total_planned_amount)
values ('00000000-0000-0000-0000-0000000000b1', 500000000);

insert into public.budget_categories (project_id, name, planned_amount, sort_order)
values ('00000000-0000-0000-0000-0000000000b1', 'Materials', 500000000, 5);
