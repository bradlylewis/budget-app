# Budget App: Product and Screen Starter

**Status:** Draft for MVP planning

## Product Goal

Help each user plan expected cash flow, see bills and other planned income/expenses together, and mark individual occurrences as paid or complete. The Home dashboard is the landing view, with detail work available in the Forecast, Bills, and Debt tabs.

## Core Concepts

- A **financial item** is a reusable definition such as rent, a paycheck, groceries, or a loan payment. Its type determines whether it is income, a bill, or another expense.
- A financial item can be one-time or recurring. A one-time item has one occurrence; a recurring item has a recurrence rule that produces dated occurrences.
- An **occurrence** is one dated instance of an item. Its completion state and optional date/amount override belong to that occurrence, not the recurring definition.
- An **account** represents a checking, savings, credit, or other balance-bearing account. A dated balance snapshot records a manually entered account balance.
- The monthly forecast has one manually entered starting balance per user and currency. Account balances remain separate and are not automatically summed into it.
- Sign-in credentials belong to a managed identity provider. The app stores the provider-to-app-user association, not password hashes.

## Screen 1: Bills and Planned Items

Show a searchable list of active bills and recurring expenses. In the All view, group rows under type categories such as Loans & Cards, Subscriptions, Utilities, Insurance, Food, Transport, Personal Spending, and Other. Keep category filters available. Each compact row shows the item name, type badge, recurrence and day, and planned amount; do not repeat a separate next-due line. Different types may expose different optional fields on the detail screen; they do not need separate list layouts.

The list can initially focus on bills. Keep planned income and variable expenses in the same underlying item model, but give them their own list filters or entry points later so a paycheck is not mistaken for a bill.

## Screen 2: Item Details and Editing

Selecting a list row opens details: name, type, amount, recurrence, active state, and relevant type-specific information. Debt types can show optional balance and APR; a credit card may also show a credit limit. Provide Edit and Save in this view, plus a way to pause/archive an item.

Editing the definition changes the recurring plan. Editing a row from the monthly forecast changes only that occurrence by default. Make that scope visible before saving; never silently change the whole series when the user intended to move one payment.

## Screen 3: Monthly Cash-Flow Forecast

- Provide month navigation from the current month through the next 12 months, with a vertical list grouped under readable day/date headings. Use left/right arrows; start on the current month and do not navigate into past months.
- Show an underlined, live-editable checking balance field labeled Starting Balance directly on Forecast. There is no separate Accounts screen in the initial prototype. Savings is deferred.
- Each occurrence row shows a checkbox/status, item name/type, planned amount, and projected remaining balance after that row. Income adds to the running amount; outflows subtract. Sort by effective date, then a stable tie-breaker.
- Include income and variable expenses (for example paycheck, groceries, gas, and discretionary spending), not only fixed bills. One-time and recurring items appear in the same timeline.
- Checking an occurrence marks that instance paid/completed. Paid occurrences stop affecting the projected balance; this does not edit or stop the recurring definition. Tapping an occurrence opens its details, where its date and amount can be overridden for that month only.
- Use the selected account balance and as-of date as the forecast anchor. Every planned, unchecked occurrence in the visible timeline affects the running balance in date order, including past-due items; this treats an unchecked past item as still outstanding. Mark items paid if they have already cleared, so they stop affecting the projection. Keep the account balance and payment statuses current to avoid counting settled items twice. Other accounts are not silently added to the forecast.
- For a monthly recurrence scheduled on a date that does not exist in a month (such as the 31st in February), schedule that occurrence on the month's final day.
- Let the user delete an occurrence from its details. Deleting suppresses only that dated instance; the recurring definition and other months remain unchanged.

## Screen 4: Useful Follow-On Screens

1. **Savings tracking:** savings accounts and goals are deferred until after the initial Forecast, Bills, Debt, and Settings flows.
2. **Income:** paycheck and other income sources, with their own recurring/one-time schedule.
3. **Spending overview:** actual versus planned spending by month and category. This will be more meaningful after transaction import or manual transaction entry exists.
4. **Debt overview:** total credit-card and personal-loan debt by default, with controls to include auto and home loans. Show balances, APRs, and minimum payments where available; keep the scope to personal debt, not investments.
5. **Settings:** profile, locale-derived currency and local time zone, linked email/Google/Apple sign-in methods, data export, and account deletion.

The Home dashboard summarizes available balance, projected month-end balance, monthly income/spending, upcoming bills, and payoff debt. Its balance can be edited inline; summary rows link into their corresponding detailed screens.

## MVP Rules and Boundaries

- Support many independent users from the first release. Keep every user's data scoped to that user; household sharing can be added as a separate membership model later. Enforce ownership in the backend, not just in the app.
- Use the device locale to suggest a default currency (for example, USD for a US locale) and the device's local time zone for date behavior. Store these preferences and let the user change currency; locale-derived defaults should not prevent later edits.
- Generate occurrence rows idempotently for the current month and next 12 months. Do not generate a new row twice for the same item and original scheduled date.
- Preserve the original scheduled date as the occurrence identity when the user moves the effective date.
- Store planned/completed state, not bank transactions, in the first version. A checked item is not proof that a bank transaction was imported or reconciled.
- Start with one currency per forecast. Do not add amounts across currencies without an explicit conversion rate.
- Use one selected account balance as the forecast starting point; do not maintain a separate forecast balance or silently combine multiple accounts.

## Implementation Notes

- The data model is PostgreSQL-oriented and supports many users, but the specific hosting and authentication provider remains an implementation choice. Use managed authentication for email/password, Google, and Apple rather than storing credentials in app tables.
- Build the mobile app as the first client of a shared backend. Keep authentication, authorization, recurrence generation, and forecast calculations in backend services/API contracts so a website can reuse them later; a website is not part of the initial release.
- Store monetary values with an explicit currency. A user's locale supplies an initial currency suggestion; the user can change it in Settings.
- Use account balance snapshots as the forecast source. Keep future transaction reconciliation separate so a planned or checked item is not mistaken for a bank transaction.
- Use the supplied palette as the core visual system: deep teal `#092328`, teal `#12544F`, green `#2A835F`, and soft green `#8BBB92`, with restrained neutral surfaces and semantic warning colors.

## Deployment and Updates

Use separate deployment paths for the backend and the installed mobile app. A backend release can change server-side behavior without a Play Store or App Store submission, provided the installed app already supports the API response and workflow. For example, a correction to forecast calculation logic can ship on the server; a brand-new screen or native capability still requires a compatible app update.

| Change | Deployment path | Store submission? |
| --- | --- | --- |
| Backend calculation, recurrence, or API implementation that remains compatible with installed clients | Deploy the backend service | No |
| Compatible copy/content or operational configuration | Deploy content/configuration from the backend; do not use this to deliver executable app code or bypass review | Usually no |
| JavaScript, styling, or bundled assets in a future Expo/React Native app | Optionally use Expo EAS Update for builds with a compatible runtime | Not for that OTA update, but platform policies still apply |
| Native code, permissions, native dependency, or incompatible app behavior | Build and distribute a new app binary | Yes |
| Future website UI | Deploy the website separately; keep using the shared backend | No mobile store submission |

EAS Update is optional and depends on choosing Expo. It is useful for small compatible fixes and asset/UI updates, but cannot replace a native build when native code or permissions change. Apple prohibits downloading or executing code that introduces or changes app features or functionality; Google Play also restricts self-updating and externally downloaded executable code. Do not treat OTA delivery as a way around review. Check current rules before release and route material feature changes through the normal store process.

For reliability, use development/staging/production environments, automated checks, and staged rollouts. Deploy database changes using backward-compatible migrations: add new structures first, deploy code that can work with old and new shapes, migrate data, then remove obsolete structures in a later release. Back up production data and have a rollback plan for both backend and app releases.

References: [Apple App Review Guidelines, 2.5.2](https://developer.apple.com/app-store/review/guidelines/#software-requirements), [Google Play Device and Network Abuse policy](https://support.google.com/googleplay/android-developer/answer/16559646), [Expo EAS Update](https://docs.expo.dev/eas-update/introduction/).
