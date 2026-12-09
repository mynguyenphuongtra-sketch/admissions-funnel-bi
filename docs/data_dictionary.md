# Data dictionary

All data is synthetic. Dates are stored as text in `YYYY-MM-DD` (SQLite has no separate date type).

## Tables and columns

### `leads` · one row per prospective student

| Column | Type | Meaning |
|---|---|---|
| `lead_id` | INTEGER | Unique lead ID (primary key) |
| `created_date` | TEXT | Date the lead was captured |
| `channel_id` | TEXT | Channel that brought the lead → `channels` |
| `program_id` | TEXT | Programme of interest → `programs` |
| `province` | TEXT | Home province |
| `region` | TEXT | `Nam` (South), `Trung` (Central), `Bac` (North) |
| `school_type` | TEXT | `public`, `gifted`, `private`, `international` |
| `awareness` | TEXT | First heard of the university via `social`, `friends`, `teacher`, `family`, `press` |
| `first_response_hours` | REAL | Hours from lead capture to first contact by a counsellor. Empty (NULL) if never contacted |
| `status` | TEXT | `new` (not contacted yet), `contacted`, `applied`, `lost` |

### `applications` · one row per submitted application

| Column | Type | Meaning |
|---|---|---|
| `app_id` | INTEGER | Unique application ID (primary key) |
| `lead_id` | INTEGER | Lead who applied → `leads` |
| `program_id` | TEXT | Programme applied to → `programs`. About 1 in 10 differs from the programme of interest |
| `submitted_date` | TEXT | Submission date |
| `intake` | TEXT | Intake year |
| `status` | TEXT | `rejected`, `offered` (offer not yet accepted), `enrolled` |

### `programs` · one row per programme

| Column | Type | Meaning |
|---|---|---|
| `program_id` | TEXT | Programme code (primary key) |
| `program_name` | TEXT | Programme name |
| `faculty` | TEXT | `Engineering`, `Business`, `Science` |
| `quota` | INTEGER | Enrolment target for the intake |

### `channels` · one row per recruitment channel

| Column | Type | Meaning |
|---|---|---|
| `channel_id` | TEXT | Channel code (primary key) |
| `channel_name` | TEXT | Channel name |
| `channel_type` | TEXT | `paid`, `organic`, `event`, `partner` |

### `spend` · one row per channel per month

| Column | Type | Meaning |
|---|---|---|
| `channel_id` | TEXT | Channel → `channels` |
| `month` | TEXT | `YYYY-MM` |
| `amount_vnd` | INTEGER | Spend in Vietnamese dong |

## KPI definitions

| KPI | Formula | Note |
|---|---|---|
| Contact rate | contacted leads / leads | Contacted = `first_response_hours IS NOT NULL` |
| Application rate | leads with an application / leads | |
| Offer rate | applications offered or enrolled / applications | |
| Yield | enrolled / offered or enrolled | Share of offers that turn into enrolments |
| Cost per lead (CPL) | channel spend / channel leads | Same period for both. Not defined for the organic website |
| Cost per application (CPA) | channel spend / channel applications | |
| Cost per enrolment | channel spend / channel enrolments | |
| Target attainment | enrolled / `quota`, per programme | By the programme applied to, not the programme of interest |
| Median first response | median of `first_response_hours` | Contacted leads only; NULL is excluded, never treated as 0 |

Ratios are computed with decimals (`* 1.0` or `100.0` in SQLite) to avoid integer division.

## Data quality rules

Each rule is checked on the current data and returns 0 violations.

| Rule | Check |
|---|---|
| Every application belongs to an existing lead | `applications.lead_id` found in `leads` |
| Applied leads and applications match | leads with `status = 'applied'` = distinct `lead_id` in `applications` |
| Never-contacted leads have no response time | `status = 'new'` exactly when `first_response_hours IS NULL` |
| Dates stay in the recruitment window | `created_date` in Jan–Jul 2026, `submitted_date` no later than 2026-08-15 |
