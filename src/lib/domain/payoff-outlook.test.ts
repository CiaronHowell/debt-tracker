import { describe, expect, it } from 'vitest';
import { calculatePlan } from './calculator';
import type { PlanProjection, ScenarioDebtInput } from './calculator.types';
import { debtPayoffOutlook } from './payoff-outlook';

function debt(
  debtId: string,
  balanceMinor: number,
  promotionalAprEndsOn: string | null = null
): ScenarioDebtInput {
  return {
    debtId,
    name: `Debt ${debtId}`,
    balanceMinor,
    aprBasisPoints: 0,
    promotionalAprEndsOn,
    minimumPaymentMinor: 100,
    createdAt: '2026-01-01T00:00:00.000Z'
  };
}

function project(debts: ScenarioDebtInput[]): PlanProjection {
  const result = calculatePlan({
    currency: 'GBP',
    startMonth: '2026-01',
    monthlyBudgetMinor: 1_000,
    debts
  });
  if (result.status !== 'success') throw new Error(`Expected success, received ${result.code}`);
  return result;
}

describe('debtPayoffOutlook', () => {
  it('reports no promotion for debts without a 0% end date', () => {
    expect(debtPayoffOutlook(project([debt('plain', 1_500)]))).toEqual([
      {
        debtId: 'plain',
        name: 'Debt plain',
        payoffMonth: '2026-02',
        promotionEndsMonth: null,
        status: 'no-promotion',
        monthsLate: 0,
        balanceAtExpiryMinor: 0
      }
    ]);
  });

  it('is on track when the debt clears before the promotion ends', () => {
    expect(debtPayoffOutlook(project([debt('promo', 1_500, '2026-03-31')]))).toEqual([
      expect.objectContaining({
        payoffMonth: '2026-02',
        promotionEndsMonth: '2026-03',
        status: 'on-track',
        monthsLate: 0,
        balanceAtExpiryMinor: 0
      })
    ]);
  });

  it('is on track when payoff lands in a promotion month that ends on its last day', () => {
    expect(debtPayoffOutlook(project([debt('promo', 2_400, '2026-03-31')]))).toEqual([
      expect.objectContaining({
        payoffMonth: '2026-03',
        promotionEndsMonth: '2026-03',
        status: 'on-track'
      })
    ]);
  });

  it('misses by one month when payoff lands in the month a mid-month promotion ends', () => {
    expect(debtPayoffOutlook(project([debt('promo', 2_400, '2026-03-15')]))).toEqual([
      expect.objectContaining({
        payoffMonth: '2026-03',
        promotionEndsMonth: '2026-03',
        status: 'will-miss',
        monthsLate: 1,
        balanceAtExpiryMinor: 400
      })
    ]);
  });

  it('reports months late and the balance left when the promotion ends', () => {
    expect(debtPayoffOutlook(project([debt('promo', 5_000, '2026-03-31')]))).toEqual([
      expect.objectContaining({
        payoffMonth: '2026-05',
        promotionEndsMonth: '2026-03',
        status: 'will-miss',
        monthsLate: 2,
        balanceAtExpiryMinor: 2_000
      })
    ]);
  });

  it('lists every debt in payoff order', () => {
    const outlook = debtPayoffOutlook(
      project([debt('promo', 5_000, '2026-03-31'), debt('small', 500)])
    );
    expect(outlook.map(({ debtId, status }) => ({ debtId, status }))).toEqual([
      { debtId: 'small', status: 'no-promotion' },
      { debtId: 'promo', status: 'will-miss' }
    ]);
  });
});
