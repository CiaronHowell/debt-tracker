import { describe, expect, it } from 'vitest';
import type { ScenarioDebtInput } from './calculator.types';
import { projectCurrentTrajectory, type TrajectoryPaymentInput } from './trajectory';

function debt(
  debtId: string,
  balanceMinor: number,
  minimumPaymentMinor: number,
  aprBasisPoints: number | null = 0,
  overrides: Partial<ScenarioDebtInput> = {}
): ScenarioDebtInput {
  return {
    debtId,
    name: `Debt ${debtId}`,
    balanceMinor,
    aprBasisPoints,
    minimumPaymentMinor,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  };
}

function payment(debtId: string, amountMinor: number, paidOn: string): TrajectoryPaymentInput {
  return { debtId, amountMinor, paidOn };
}

describe('projectCurrentTrajectory', () => {
  it('averages payments over the last three complete months, counting empty months as 0', () => {
    const trajectory = projectCurrentTrajectory({
      currentMonth: '2026-06',
      debts: [debt('a', 1_000, 10)],
      payments: [
        payment('a', 200, '2026-03-05'),
        payment('a', 100, '2026-03-20'),
        payment('a', 300, '2026-05-31'),
        // Outside the window: before it, and in the current (incomplete) month.
        payment('a', 5_000, '2026-02-28'),
        payment('a', 5_000, '2026-06-01')
      ]
    });

    expect(trajectory).toMatchObject({
      status: 'converging',
      windowStartMonth: '2026-03',
      windowEndMonth: '2026-05',
      debtFreeMonth: '2026-10',
      durationMonths: 5,
      totalInterestMinor: 0,
      debts: [{ debtId: 'a', monthlyPaymentMinor: 200, basis: 'recent-average' }]
    });
  });

  it('rounds the average half up to whole minor units', () => {
    const trajectory = projectCurrentTrajectory({
      currentMonth: '2026-06',
      debts: [debt('a', 1_000, 10)],
      payments: [payment('a', 100, '2026-04-10'), payment('a', 101, '2026-05-10')]
    });

    expect(trajectory?.debts[0]?.monthlyPaymentMinor).toBe(67);
  });

  it('uses the minimum payment for a debt with no payments in the window', () => {
    const trajectory = projectCurrentTrajectory({
      currentMonth: '2026-06',
      debts: [debt('a', 500, 100), debt('b', 300, 50)],
      payments: [payment('a', 600, '2026-05-01'), payment('b', 999, '2026-01-15')]
    });

    expect(trajectory).toMatchObject({
      status: 'converging',
      debtFreeMonth: '2026-11',
      durationMonths: 6,
      debts: [
        { debtId: 'a', monthlyPaymentMinor: 200, basis: 'recent-average', payoffMonth: '2026-08' },
        { debtId: 'b', monthlyPaymentMinor: 50, basis: 'minimum', payoffMonth: '2026-11' }
      ]
    });
  });

  it('charges interest the same way as the plan calculator', () => {
    // 1,200.00 at 12% APR: 12.00 interest in the first month.
    const trajectory = projectCurrentTrajectory({
      currentMonth: '2026-01',
      debts: [debt('a', 120_000, 1_000, 1_200)],
      payments: [payment('a', 180_000, '2025-12-01')]
    });

    expect(trajectory).toMatchObject({
      status: 'converging',
      debtFreeMonth: '2026-03',
      totalInterestMinor: 1_200 + 612 + 18,
      debts: [{ monthlyPaymentMinor: 60_000 }]
    });
  });

  it('reports a debt whose payment does not cover its interest as never paid off', () => {
    // 1,000.00 at 24% APR accrues 20.00 a month; the recent average is 15.00.
    const trajectory = projectCurrentTrajectory({
      currentMonth: '2026-06',
      debts: [debt('a', 100_000, 1_000, 2_400), debt('b', 1_000, 500)],
      payments: [payment('a', 4_500, '2026-04-01')]
    });

    expect(trajectory).toMatchObject({
      status: 'non-converging',
      nonConvergingDebtIds: ['a'],
      debts: [
        { debtId: 'a', monthlyPaymentMinor: 1_500, payoffMonth: null },
        { debtId: 'b', payoffMonth: '2026-07' }
      ]
    });
  });

  it('does not give up during a 0% promotion that ends before payoff', () => {
    const trajectory = projectCurrentTrajectory({
      currentMonth: '2026-01',
      debts: [debt('a', 10_000, 0, 1_200, { promotionalAprEndsOn: '2026-02-28' })],
      payments: []
    });

    expect(trajectory).toMatchObject({ status: 'non-converging', nonConvergingDebtIds: ['a'] });

    const paying = projectCurrentTrajectory({
      currentMonth: '2026-01',
      debts: [debt('a', 10_000, 2_500, 1_200, { promotionalAprEndsOn: '2026-02-28' })],
      payments: []
    });
    // 0% through February, then 1% a month on the remaining balance (25.50 rounds up).
    expect(paying).toMatchObject({
      status: 'converging',
      debtFreeMonth: '2026-05',
      totalInterestMinor: 50 + 26 + 1
    });
  });

  it('ignores debts that are already paid off', () => {
    const trajectory = projectCurrentTrajectory({
      currentMonth: '2026-06',
      debts: [debt('paid', 0, 100), debt('a', 300, 100)],
      payments: [payment('paid', 900, '2026-05-01')]
    });

    expect(trajectory).toMatchObject({
      status: 'converging',
      debtFreeMonth: '2026-08',
      debts: [{ debtId: 'a', basis: 'minimum' }]
    });
    expect(trajectory?.debts).toHaveLength(1);
  });

  it('returns null when every debt is paid off', () => {
    expect(
      projectCurrentTrajectory({
        currentMonth: '2026-06',
        debts: [debt('a', 0, 100)],
        payments: [payment('a', 100, '2026-05-01')]
      })
    ).toBeNull();
  });
});
