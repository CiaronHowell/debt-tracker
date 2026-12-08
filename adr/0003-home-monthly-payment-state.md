# 0003. Hide "Also this month" from recorded payments

- Status: Accepted
- Date: 2026-12-08

## Context

Home's "Also this month" section lists minimum payments for every debt except the recommended target in the current plan month. Once those payments are made, the section is noise.

The app has no "payment due" or "paid" state per month. The only evidence of a payment is a `Payment` record with a `paidOn` calendar date.

## Decision

A debt counts as paid for the month when at least one `Payment` for it has `paidOn` in the current local `YYYY-MM`, whatever the amount. The section is hidden when it lists at least one debt and every listed debt is paid.

- `PaymentRepository.inMonth(month)` queries the existing `paidOn` index with `startsWith('YYYY-MM-')`.
- `PaymentService.paidDebtIdsInMonth(month)` returns the set of debt ids.
- Home loads the set alongside its other data and reloads it after each payment.

## Consequences

- No new persisted state and no schema change.
- A partial payment hides the debt's entry. Comparing amounts against the minimum would break once balances are reconciled mid-month, so the decision uses presence only.
- If the plan month has no other minimums, the section still shows its existing empty message.
