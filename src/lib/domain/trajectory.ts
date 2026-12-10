import type { MoneyMinor, ScenarioDebtInput, YearMonth } from './calculator.types';
import { addMonths, compareYearMonths } from './dates';
import {
  calculateMonthlyInterestForPeriod,
  capPayment,
  checkedAdd,
  checkedSubtract,
  roundHalfUpRatio,
  sumMoney
} from './money';

/** Number of complete calendar months averaged before the current month. */
export const TRAJECTORY_WINDOW_MONTHS = 3;
const DEFAULT_MAXIMUM_MONTHS = 1_200;

export interface TrajectoryPaymentInput {
  debtId: string;
  amountMinor: MoneyMinor;
  /** `YYYY-MM-DD`. */
  paidOn: string;
}

export interface CurrentTrajectoryInput {
  /** First projected month; the averaging window is the three months before it. */
  currentMonth: YearMonth;
  debts: readonly ScenarioDebtInput[];
  payments: readonly TrajectoryPaymentInput[];
  maximumMonths?: number;
}

export type TrajectoryPaymentBasis = 'recent-average' | 'minimum';

export interface TrajectoryDebt {
  debtId: string;
  name: string;
  monthlyPaymentMinor: MoneyMinor;
  basis: TrajectoryPaymentBasis;
  /** Null when the monthly payment never clears the balance. */
  payoffMonth: YearMonth | null;
}

interface TrajectoryBase {
  startMonth: YearMonth;
  windowStartMonth: YearMonth;
  windowEndMonth: YearMonth;
  debts: TrajectoryDebt[];
}

export interface ConvergingTrajectory extends TrajectoryBase {
  status: 'converging';
  debtFreeMonth: YearMonth;
  durationMonths: number;
  totalInterestMinor: MoneyMinor;
}

export interface NonConvergingTrajectory extends TrajectoryBase {
  status: 'non-converging';
  nonConvergingDebtIds: string[];
}

export type CurrentTrajectory = ConvergingTrajectory | NonConvergingTrajectory;

interface DebtPayoff {
  durationMonths: number;
  interestMinor: MoneyMinor;
}

/** True while a 0% promotion can still change the debt's interest in a later month. */
function promotionPending(debt: ScenarioDebtInput, month: YearMonth): boolean {
  return Boolean(
    debt.promotionalAprEndsOn &&
    compareYearMonths(month, debt.promotionalAprEndsOn.slice(0, 7)) <= 0
  );
}

function simulateDebt(
  debt: ScenarioDebtInput,
  monthlyPaymentMinor: MoneyMinor,
  startMonth: YearMonth,
  maximumMonths: number
): DebtPayoff | null {
  let balanceMinor = debt.balanceMinor;
  let interestMinor = 0;

  for (let monthIndex = 0; monthIndex < maximumMonths; monthIndex += 1) {
    const month = addMonths(startMonth, monthIndex);
    const monthInterestMinor = calculateMonthlyInterestForPeriod(
      balanceMinor,
      debt.aprBasisPoints ?? 0,
      month,
      debt.promotionalAprEndsOn
    );
    const balanceAfterInterest = checkedAdd(balanceMinor, monthInterestMinor);
    const paymentMinor = capPayment(monthlyPaymentMinor, balanceAfterInterest);
    const closingBalanceMinor = checkedSubtract(balanceAfterInterest, paymentMinor);
    interestMinor = checkedAdd(interestMinor, monthInterestMinor);

    if (closingBalanceMinor === 0) return { durationMonths: monthIndex + 1, interestMinor };
    // With a fixed rate, a balance that did not fall this month never falls.
    if (closingBalanceMinor >= balanceMinor && !promotionPending(debt, month)) return null;
    balanceMinor = closingBalanceMinor;
  }

  return null;
}

/**
 * Projects payoff if each debt keeps receiving its average payment over the last
 * three complete calendar months (months without a payment count as 0). Debts with
 * no payment in that window use their minimum. Payments never roll over between debts.
 * Returns null when no debt has a positive balance.
 */
export function projectCurrentTrajectory(input: CurrentTrajectoryInput): CurrentTrajectory | null {
  const debts = input.debts.filter((debt) => debt.balanceMinor > 0);
  if (debts.length === 0) return null;

  const maximumMonths = input.maximumMonths ?? DEFAULT_MAXIMUM_MONTHS;
  const windowStartMonth = addMonths(input.currentMonth, -TRAJECTORY_WINDOW_MONTHS);
  const windowEndMonth = addMonths(input.currentMonth, -1);
  const paidInWindow = new Map<string, MoneyMinor[]>();
  for (const payment of input.payments) {
    const month = payment.paidOn.slice(0, 7);
    if (
      compareYearMonths(month, windowStartMonth) < 0 ||
      compareYearMonths(month, windowEndMonth) > 0
    ) {
      continue;
    }
    const amounts = paidInWindow.get(payment.debtId) ?? [];
    amounts.push(payment.amountMinor);
    paidInWindow.set(payment.debtId, amounts);
  }

  const trajectoryDebts: TrajectoryDebt[] = [];
  const nonConvergingDebtIds: string[] = [];
  let durationMonths = 0;
  let totalInterestMinor = 0;

  for (const debt of debts) {
    const windowTotalMinor = sumMoney(paidInWindow.get(debt.debtId) ?? []);
    const basis: TrajectoryPaymentBasis = windowTotalMinor > 0 ? 'recent-average' : 'minimum';
    const monthlyPaymentMinor =
      basis === 'recent-average'
        ? roundHalfUpRatio(windowTotalMinor, TRAJECTORY_WINDOW_MONTHS)
        : debt.minimumPaymentMinor;
    const payoff = simulateDebt(debt, monthlyPaymentMinor, input.currentMonth, maximumMonths);

    trajectoryDebts.push({
      debtId: debt.debtId,
      name: debt.name,
      monthlyPaymentMinor,
      basis,
      payoffMonth: payoff ? addMonths(input.currentMonth, payoff.durationMonths - 1) : null
    });

    if (!payoff) {
      nonConvergingDebtIds.push(debt.debtId);
      continue;
    }
    durationMonths = Math.max(durationMonths, payoff.durationMonths);
    totalInterestMinor = checkedAdd(totalInterestMinor, payoff.interestMinor);
  }

  const base: TrajectoryBase = {
    startMonth: input.currentMonth,
    windowStartMonth,
    windowEndMonth,
    debts: trajectoryDebts
  };

  if (nonConvergingDebtIds.length > 0) {
    return { ...base, status: 'non-converging', nonConvergingDebtIds };
  }

  return {
    ...base,
    status: 'converging',
    debtFreeMonth: addMonths(input.currentMonth, durationMonths - 1),
    durationMonths,
    totalInterestMinor
  };
}
