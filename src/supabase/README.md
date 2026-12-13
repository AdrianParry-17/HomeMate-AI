# Supabase (local development)

Database migrations, seed data and local configuration for HomeMate AI.
Design sources: `docs/design/data` (PA3) and the PA4 test documents in `docs/test`.

## Requirements

- Docker Desktop running
- **Supabase CLI v3 or later.** `config.jsonc` is the v3 config format; CLI v2 ignores it and
  will not find this project (`brew upgrade supabase`).

## Start

```bash
cd src
supabase start      # first run downloads the Docker images
supabase db reset   # recreate the database: migrations, then the baseline seed
```

Studio: http://127.0.0.1:54323 · Test mailbox (Mailpit): http://127.0.0.1:54324

## Seed data

**Local and test environments only. Never run these files against a cloud project.**
Every test account uses the password `Test@12345`.

`supabase db reset` loads the baseline in `seeds/*.sql` (in file name order):

| File | Content |
|---|---|
| `00_accounts.sql` | 8 accounts: owner1–3, crew1–4, outsider (`@test.local`). `newowner` and `newcrew` are not registered on purpose. |
| `10_projects.sql` | P1 (owner1), P2 (owner2), P3 (owner1); budgets of P2/P3; crew1–4 as active members of P1; one worker in P2 |
| `20_p3_demo_data.sql` | P3: 100 expenses ("Materials" = 412,500,000 VND), 20 workers, 30 days of attendance up to today |

In the baseline P1 has no stages (**Seed A**) and no budget, with the 4 default categories at 0 (**Seed C0**).

### Variants for P1

Load a variant on top of a fresh baseline:

```bash
supabase db reset && supabase/scripts/load-variant.sh seed_b seed_d
```

| Variant | Content | Used by |
|---|---|---|
| `seed_b` | 5 stages S1–S5; crew1 assigned to S2, crew3 to S3 | TC-F02-08 to 12 |
| `seed_c` | Budget 20,000,000 VND over the 4 default categories | TC-F01-xx |
| `seed_d` | Workers W1–W4; W3 inactive with 2 attendance days | TC-F03-xx |
| `seed_p1_materials` | Budget 500,000,000 VND + category "Materials" | F02/F04 cases |

`seed_c` and `seed_p1_materials` both set the P1 budget, so load only one of them.
Run `supabase db reset` to go back to the baseline.

### Mapping to the PA4 test data

| Test plan | Covered by |
|---|---|
| TD-01 Access | `00_accounts`, `10_projects` |
| TD-02 Costs | `seed_c` (the test cases document uses 20,000,000 VND instead of 10,000,000) |
| TD-03 Attendance | `seed_d`, worker W2 (50,000 VND per hour) |
| TD-04 Boundaries | No seed: the values are test inputs |
| TD-05 AI | Seed A (baseline) + the mock AI provider |

### Fixed ids

| Prefix (last 2 hex digits) | Rows |
|---|---|
| `a1`–`a3` | owner1–owner3 |
| `c1`–`c4` | crew1–crew4 |
| `e1` | outsider |
| `b1`–`b3` | P1–P3 |
| `d1`–`d5` | Seed B stages S1–S5 |
| `f1`–`f4` | Seed D workers W1–W4 |

All ids have the form `00000000-0000-0000-0000-0000000000XX`.

### Known conflict

PA4C F02/F04 describes P1 with **one** category "Materials", but the PA3 trigger
`projects_seed_categories` always creates the 4 default categories. `seed_p1_materials`
adds "Materials" next to them. To be confirmed with the author of that document.
