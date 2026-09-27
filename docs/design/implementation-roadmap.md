# Budget App: Implementation Roadmap

**Goal:** Get a useful dashboard and core mobile flows working quickly with mock data, then replace the mock data source with a secure backend without throwing away the UI.

This roadmap complements [the product and screen brief](product-and-screens.md) and [the starter data model](data-model.md). The website remains a later client of the shared backend, not a launch dependency.

## Phase 0: Choose the App Foundation

Make only the decisions needed to start the UI:

- Select a cross-platform mobile framework for iOS and Android. Expo with React Native is a good candidate to evaluate, especially if compatible over-the-air fixes may be useful later; it is not a settled requirement.
- Choose the navigation and UI component approach, and confirm the minimum supported iOS/Android versions.
- Keep the backend provider choice open until the database phase, while retaining PostgreSQL and managed authentication as the design target.

**Exit check:** The app can launch on an iOS simulator and Android emulator, or the chosen framework's equivalent test devices. Do not block mock UI work on production accounts or backend setup.

## Phase 1: Build the Mock-Backed App

Create the app shell and screens using local fixtures only. Do not connect a production database or require sign-in yet.

- Define typed app models for financial items, recurrence rules, dated occurrences, forecast balance, accounts, debt details, locale, and currency.
- Put data access behind a `FinanceRepository`-style interface. Implement a mock repository that returns realistic sample items and supports create, edit, occurrence override, mark-paid, and cancel operations in memory.
- Keep screens independent of fixture files and database/API details. Model asynchronous loading and error states at the repository boundary so replacing the mock later does not force a screen rewrite.
- Build the bill list and detail/edit flow for subscriptions, utilities, credit cards, personal loans, auto loans, home loans, insurance, and other bills. Show type-specific optional debt fields where relevant.
- Build Home as the landing dashboard with account balance, month outlook, upcoming bills, debt snapshot, and quick actions, all derived from the same mock repository.
- Build the current-plus-12-month forecast with grouped dates, an account-sourced balance, income and outflows, and remaining balance after each unpaid occurrence.
- Make occurrence actions real in mock state: marking paid removes that occurrence's effect from the projection; moving or changing an occurrence affects only that instance; cancelling hides only that instance and does not cancel its recurring definition.
- Include month-end scheduling for monthly dates that do not exist in a month, such as the 31st in February.
- Add mock-backed Accounts and Savings, Debt Overview, and Settings views. Keep savings goals out of this first pass. Debt totals include credit cards and personal loans by default, with auto/home loan inclusion controls.
- Seed examples for income, fixed bills, variable expenses, savings/checking balances, and debt so each screen has meaningful states.

**Exit check:** A user can navigate through and exercise the designed flows without a network connection. Reloading may reset mock changes; this is a prototype limitation, not user-data storage.

## Phase 2: Verify the Prototype Behaviors

Before connecting real data, make the mock implementation a reliable behavioral reference.

- Test forecast arithmetic: inflows add, unpaid outflows subtract, and paid/skipped/cancelled occurrences do not affect the projected balance.
- Test recurrence generation across month boundaries, including month-end dates, and ensure generation does not duplicate an occurrence.
- Test that an occurrence date/amount override and cancellation never alter other occurrences or the recurring definition.
- Test locale-based currency defaults while allowing the user to change currency.
- Review the core flows on small and large phone screens, including empty, loading, validation, and error states.

**Exit check:** These behavior tests pass against the mock repository, and the screens match the agreed behavior in the design brief.

## Phase 3: Implement the Backend and Database

Build the production data layer against the normalized starter schema. Use migrations; do not create the production schema manually in a dashboard.

- Choose the managed PostgreSQL/auth hosting provider and configure separate development, staging, and production environments.
- Implement the schema, reference data, recurrence generation, forecast calculations, and API/service methods. Preserve the unique item/scheduled-date key and cancelled-occurrence tombstones.
- Enforce per-user ownership in the backend with row-level security or equivalent authorization. Derive the user from a verified auth session; never trust a client-supplied owner ID.
- Add automated migration, authorization, recurrence, forecast, and multi-user isolation tests. Add indexes based on real query patterns and inspect query plans as data volume grows.
- Use backward-compatible migrations and keep the API compatible with already released app versions where practical.

**Exit check:** Staging has a working schema and API; automated tests prove one user's data cannot be read or changed by another user.

## Phase 4: Replace the Mock Repository

Connect the existing screens to the real service by implementing the same repository interface. Keep the mock implementation available for UI previews and tests.

- Configure managed sign-in for email/password, Google, and Apple, plus sign-out and session restoration.
- Create the app profile from device locale and time zone, suggest a currency from locale, and allow the user to change that preference.
- Connect item definitions, recurrence, occurrences, overrides, completion/cancellation, forecast balance snapshots, account snapshots, and debt details.
- Add real loading, offline/network failure, empty, validation, and retry behavior. Never show a successful save until the backend confirms it.
- Compare backend forecast results with the Phase 2 fixtures and expected outputs before removing mock data from the normal app flow.

**Exit check:** All core screens work for a signed-in user on staging, and the mock-versus-backend behavior cases agree.

## Phase 5: Prepare and Publish the Mobile App

Treat personal financial data and account access as launch-critical.

- Add privacy policy, support contact, in-app account deletion, data export, and clear handling of user data. Review store-specific requirements before submission.
- Add production backups, monitoring, crash/error reporting, rate limits, secrets management, and an incident/restore procedure.
- Test accessibility, time zones, daylight-saving transitions, currency formatting, offline behavior, and 12-month/year-boundary navigation on physical devices.
- Build release binaries through CI. Distribute to internal testers first, then closed/beta tracks such as TestFlight and Google Play testing, then use staged/phased production rollouts.
- Keep backend releases and mobile binary releases independent. Use Expo EAS Update only if Expo is selected and only for compatible updates permitted by platform policies; native changes still require a store build.

**Exit check:** Store review builds use production-like services, have no mock-only data paths enabled for users, and pass the release checklist on both platforms.

## Phase 6: Grow After Launch

Prioritize from user feedback and usage, not from speculative infrastructure work.

- Add savings goals and richer savings tracking if users ask for them.
- Add actual transactions, reconciliation, and spending reports only when the product needs to compare planned versus real activity.
- Expand debt payoff tools while keeping this focused on personal debt, not investments.
- Build a website as a separate frontend using the same authenticated backend and business rules. No database redesign should be necessary for a second client.

## Keep This Boundary Throughout

The mock repository is disposable; the screen contract and behavior tests are not. Keep data access out of screen components, define behavior in testable domain/service functions, and keep authorization and production financial calculations on the backend once it exists.
