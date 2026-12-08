# 0002. Derive payoff outlook from the plan projection

- Status: Accepted
- Date: 2026-12-08

## Context

Home and `/plan` need, per debt: the projected payoff month, the 0% end month, and whether the debt clears before the promotion ends. If it doesn't, they also need how many months late and the balance left at expiry.

`calculatePlan` already produces `milestones` (payoff month per debt) and `promotionImpacts` (`atRisk`, `balanceAtExpiryMinor`). `atRisk` is derived from interest-bearing days in the simulated schedule, which handles mid-month expiry dates and month-end expiry dates.

## Decision

Add `debtPayoffOutlook(projection)` in `src/lib/domain/payoff-outlook.ts`. It is pure and takes `Pick<PlanProjection, 'milestones' | 'promotionImpacts'>`. It returns one `DebtPayoffOutlook` per milestone, in payoff order:

- `status`: `'no-promotion' | 'on-track' | 'will-miss'`. `will-miss` exactly when `PromotionImpact.atRisk` is true, so the badge agrees with the existing warning and the Promotion impact panel.
- `monthsLate`: months from the last fully 0% month to the payoff month, at least 1 when missed. If the expiry is the last day of a month, that month is the last full 0% month. Otherwise the month before it is.
- `balanceAtExpiryMinor`: copied from `PromotionImpact`.

It is not part of `PlanProjection`, and the calculator does not change. The UI renders it through `components/plans/PromotionStatusBadge.svelte`.

## Consequences

- No second deadline algorithm. A change to promotion interest rules in the calculator flows into the badge.
- Outlook is derived on each render and never persisted, which matches the "projections are derived" invariant.
- Debts with a zero balance have no milestone and therefore no outlook. Home shows them as "Paid off".
