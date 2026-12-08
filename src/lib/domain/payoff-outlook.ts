import type { MoneyMinor, PlanProjection, YearMonth } from './calculator.types';
import { addMonths, daysInCalendarMonth, monthsBetween, parseCalendarDate } from './dates';

export type PromotionStatus = 'no-promotion' | 'on-track' | 'will-miss';

export interface DebtPayoffOutlook {
  debtId: string;
  name: string;
  payoffMonth: YearMonth;
  /** Month containing the 0% end date, or null when the debt has no promotion. */
  promotionEndsMonth: YearMonth | null;
  status: PromotionStatus;
  /** Months between the last fully 0% month and the payoff month; 0 unless `will-miss`. */
  monthsLate: number;
  /** Projected balance when the 0% rate stops applying; 0 unless `will-miss`. */
  balanceAtExpiryMinor: MoneyMinor;
}

/** Last simulated month whose interest is entirely covered by the 0% rate. */
function lastFullPromotionMonth(promotionalAprEndsOn: string): YearMonth {
  const expiry = parseCalendarDate(promotionalAprEndsOn, 'promotionalAprEndsOn');
  const expiryMonth = promotionalAprEndsOn.slice(0, 7);
  return expiry.day === daysInCalendarMonth(expiry.year, expiry.month)
    ? expiryMonth
    : addMonths(expiryMonth, -1);
}

/**
 * Per-debt payoff month and 0% promotion status, in payoff order.
 * The calculator's `PromotionImpact.atRisk` is authoritative for whether a promotion is missed.
 */
export function debtPayoffOutlook(
  projection: Pick<PlanProjection, 'milestones' | 'promotionImpacts'>
): DebtPayoffOutlook[] {
  const impacts = new Map(projection.promotionImpacts.map((impact) => [impact.debtId, impact]));

  return projection.milestones.map((milestone) => {
    const impact = impacts.get(milestone.debtId);
    if (!impact) {
      return {
        debtId: milestone.debtId,
        name: milestone.name,
        payoffMonth: milestone.payoffMonth,
        promotionEndsMonth: null,
        status: 'no-promotion',
        monthsLate: 0,
        balanceAtExpiryMinor: 0
      };
    }

    const promotionEndsMonth = impact.promotionalAprEndsOn.slice(0, 7);
    if (!impact.atRisk) {
      return {
        debtId: milestone.debtId,
        name: milestone.name,
        payoffMonth: milestone.payoffMonth,
        promotionEndsMonth,
        status: 'on-track',
        monthsLate: 0,
        balanceAtExpiryMinor: 0
      };
    }

    return {
      debtId: milestone.debtId,
      name: milestone.name,
      payoffMonth: milestone.payoffMonth,
      promotionEndsMonth,
      status: 'will-miss',
      monthsLate: Math.max(
        1,
        monthsBetween(lastFullPromotionMonth(impact.promotionalAprEndsOn), milestone.payoffMonth)
      ),
      balanceAtExpiryMinor: impact.balanceAtExpiryMinor
    };
  });
}
