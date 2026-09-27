# Budget App: Starter Data Model

**Status:** Draft; PostgreSQL-flavored SQL. This is a normalized starting point, not a migration contract.

## Modeling Choices

- `financial_item` is the reusable definition. A lookup type identifies a subscription, utility, loan, paycheck, groceries estimate, and so on; `flow_direction` determines whether its amount adds to or subtracts from cash.
- `recurrence_rule` is optional and one-to-one with an item. No rule means one-time. Occurrences are materialized for the forecast window so a specific month's due date, amount, and completion state can be managed independently.
- `occurrence.scheduled_date` is the original recurrence date and remains stable. An optional `occurrence_override` stores only per-instance changes, including the effective date. This preserves the series when one instance moves.
- Debt-only fields live in an optional extension table instead of adding nullable loan columns to every item. The app validates that the item type supports those details.
- The forecast uses the checking account balance snapshot. Savings tracking is deferred from the initial prototype.
- The forecast starts from one selected account's latest balance snapshot (checking by default). Do not store a duplicate user-level forecast balance or sum accounts implicitly.
- Amounts are positive magnitudes; the item type's direction controls whether the forecast adds or subtracts them.
- All user-owned tables are owner-scoped directly or through their parent. Occurrences inherit ownership through `financial_item`.

## PostgreSQL Starter Schema

```sql
CREATE TABLE currency (
    code char(3) PRIMARY KEY,
    name text NOT NULL
);

CREATE TABLE app_user (
    id uuid PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE user_profile (
    user_id uuid PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE,
    display_name text,
    locale text NOT NULL,
    time_zone text NOT NULL DEFAULT 'UTC',
    default_currency_code char(3) NOT NULL REFERENCES currency(code)
);

-- The managed identity provider owns credentials and provider-specific tokens.
CREATE TABLE auth_identity (
    provider text NOT NULL CHECK (provider IN ('email_password', 'google', 'apple')),
    provider_subject text NOT NULL,
    user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (provider, provider_subject)
);

CREATE TABLE financial_item_type (
    code text PRIMARY KEY,
    label text NOT NULL,
    list_group text NOT NULL CHECK (list_group IN ('bill', 'expense', 'income')),
    flow_direction text NOT NULL CHECK (flow_direction IN ('inflow', 'outflow'))
);

INSERT INTO financial_item_type (code, label, list_group, flow_direction) VALUES
    ('subscription', 'Subscription', 'bill', 'outflow'),
    ('utility', 'Utility', 'bill', 'outflow'),
    ('credit_card', 'Credit Card', 'bill', 'outflow'),
    ('personal_loan', 'Personal Loan', 'bill', 'outflow'),
    ('auto_loan', 'Auto Loan', 'bill', 'outflow'),
    ('home_loan', 'Home Loan', 'bill', 'outflow'),
    ('insurance', 'Insurance', 'bill', 'outflow'),
    ('other_bill', 'Other Bill', 'bill', 'outflow'),
    ('groceries', 'Groceries', 'expense', 'outflow'),
    ('fuel', 'Gas', 'expense', 'outflow'),
    ('discretionary', 'Discretionary Spending', 'expense', 'outflow'),
    ('other_expense', 'Other Expense', 'expense', 'outflow'),
    ('paycheck', 'Paycheck', 'income', 'inflow'),
    ('other_income', 'Other Income', 'income', 'inflow');

CREATE TABLE financial_account_type (
    code text PRIMARY KEY,
    label text NOT NULL
);

INSERT INTO financial_account_type (code, label) VALUES
    ('checking', 'Checking'),
    ('cash', 'Cash'),
    ('credit', 'Credit');

CREATE TABLE financial_account (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    account_type_code text NOT NULL REFERENCES financial_account_type(code),
    name text NOT NULL,
    currency_code char(3) NOT NULL REFERENCES currency(code),
    archived_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, user_id)
);

CREATE TABLE financial_item (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    item_type_code text NOT NULL REFERENCES financial_item_type(code),
    name text NOT NULL,
    planned_amount numeric(14, 2) NOT NULL CHECK (planned_amount >= 0),
    currency_code char(3) NOT NULL REFERENCES currency(code),
    starts_on date NOT NULL,
    ends_on date,
    notes text,
    reminder_days_before smallint CHECK (reminder_days_before BETWEEN 0 AND 365),
    archived_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (ends_on IS NULL OR ends_on >= starts_on)
);

CREATE TABLE recurrence_rule (
    financial_item_id uuid PRIMARY KEY
        REFERENCES financial_item(id) ON DELETE CASCADE,
    frequency text NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly')),
    interval_count smallint NOT NULL DEFAULT 1 CHECK (interval_count > 0),
    day_of_month smallint CHECK (day_of_month BETWEEN 1 AND 31),
    day_of_week smallint CHECK (day_of_week BETWEEN 1 AND 7),
    ordinal_in_month smallint CHECK (ordinal_in_month IN (-1, 1, 2, 3, 4)),
    month_of_year smallint CHECK (month_of_year BETWEEN 1 AND 12),
    -- App validation enforces a valid combination for the selected frequency.
    CHECK (ordinal_in_month IS NULL OR day_of_week IS NOT NULL)
);

CREATE TABLE financial_item_debt_detail (
    financial_item_id uuid PRIMARY KEY
        REFERENCES financial_item(id) ON DELETE CASCADE,
    current_balance numeric(14, 2) CHECK (current_balance >= 0),
    apr_percent numeric(7, 4) CHECK (apr_percent >= 0),
    credit_limit numeric(14, 2) CHECK (credit_limit >= 0),
    lender_name text,
    original_principal numeric(14, 2) CHECK (original_principal >= 0),
    maturity_date date
);

CREATE TABLE occurrence (
    id uuid PRIMARY KEY,
    financial_item_id uuid NOT NULL
        REFERENCES financial_item(id) ON DELETE CASCADE,
    scheduled_date date NOT NULL,
    planned_amount numeric(14, 2) NOT NULL CHECK (planned_amount >= 0),
    status text NOT NULL DEFAULT 'planned'
        CHECK (status IN ('planned', 'paid', 'skipped', 'cancelled')),
    paid_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (financial_item_id, scheduled_date),
    CHECK ((status = 'paid' AND paid_at IS NOT NULL)
        OR (status <> 'paid' AND paid_at IS NULL))
);

CREATE TABLE occurrence_override (
    occurrence_id uuid PRIMARY KEY
        REFERENCES occurrence(id) ON DELETE CASCADE,
    effective_date date,
    planned_amount numeric(14, 2) CHECK (planned_amount >= 0),
    CHECK (effective_date IS NOT NULL OR planned_amount IS NOT NULL)
);

CREATE TABLE account_balance_snapshot (
    id uuid PRIMARY KEY,
    account_id uuid NOT NULL
        REFERENCES financial_account(id) ON DELETE CASCADE,
    balance numeric(14, 2) NOT NULL,
    as_of_date date NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX financial_item_owner_group_idx
    ON financial_item (user_id, item_type_code);
CREATE INDEX occurrence_item_date_idx
    ON occurrence (financial_item_id, scheduled_date);
CREATE INDEX balance_snapshot_account_date_idx
    ON account_balance_snapshot (account_id, as_of_date DESC);
```

Seed `currency` with supported ISO 4217 codes during setup. Initialize `user_profile.locale`, `time_zone`, and `default_currency_code` from the device's locale/time zone, using the locale's region to suggest currency. Keep currency editable because locale is only a default. The schema deliberately has no app-owned password table. The identity provider's stable user ID maps to `app_user.id`, or `auth_identity` maps its provider subject to that app user.

## Occurrence Generation and Forecast

1. On item creation, create its single occurrence if it is one-time. For recurring items, materialize the current month and next 12 months (and extend the horizon if navigation later expands).
2. Generate occurrences in a transaction and use `(financial_item_id, scheduled_date)` as the idempotency key. A retry must not reset status or remove an existing override or cancellation.
3. Copy the template amount into `occurrence.planned_amount` when creating an occurrence. This is a dated plan snapshot; later template changes should explicitly update only eligible future occurrences, never paid/skipped or instance-overridden rows.
4. For monthly rules whose configured day does not exist in a month, use that month's final day. Preserve the configured recurrence rule so a February occurrence on the 28th does not shift future occurrences away from (for example) the 31st.
5. The effective date and amount are `COALESCE(occurrence_override.effective_date, occurrence.scheduled_date)` and `COALESCE(occurrence_override.planned_amount, occurrence.planned_amount)`.
6. Begin with the selected account's latest `account_balance_snapshot` in the forecast currency. In effective-date order, every `planned` occurrence adds an inflow or subtracts an outflow, including occurrences whose effective date is before the snapshot's as-of date. Such past-due items are treated as still outstanding until marked paid or skipped. Paid, skipped, and cancelled occurrences do not affect the projection. The as-of date describes the freshness of the account balance; it is not a cutoff for planned occurrences. Forecast one selected account at a time and never add account balances implicitly.
7. Deleting an occurrence sets its status to `cancelled`; do not physically delete its row. The retained row and unique key prevent recurrence generation from recreating that one occurrence. Other dates in the series remain unchanged.
8. The selected account's balance snapshot is the sole starting balance source. Never combine unlike currencies implicitly.

The forecast may need an `actual_transaction` table later if users need reconciliation, imports, or spending reports. A paid checkbox alone is intentionally not modeled as a bank transaction.

## Normalization and Ownership Notes

- Lookup labels/directions live once in type tables rather than being repeated as free text on every item.
- User profile, identity, item, account, schedule, occurrence, override, and balance snapshot facts have separate keys and dependencies. Optional debt attributes are separated from general item fields.
- An occurrence does not repeat `user_id`; its owner is determined by its financial item. This avoids inconsistent ownership values.
- In production, enable row-level security or equivalent authorization. Items must be restricted by `user_id`; occurrences and recurrence rules by ownership of their parent item; account snapshots by ownership of their account. Validate cross-table owner access in policies, not only in client code. This owner-scoped design supports many independent users without mixing their records.
- Treat the mobile app and any future website as clients of the same authenticated backend. Keep recurrence generation and forecast calculations in shared services, and derive the acting user from the verified auth session rather than trusting a client-supplied `user_id`.
- The database constraints above cannot by themselves guarantee that debt details only attach to debt item types or that recurrence fields match their frequency. Enforce these rules in the service layer, or add database constraints/triggers once the backend is chosen.
