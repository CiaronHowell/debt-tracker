<script lang="ts">
  import type { Currency, CurrentTrajectory, YearMonth } from '$lib/domain';
  import { formatYearMonth } from '$lib/utils/dates';
  import { formatMoney } from '$lib/utils/money';

  let {
    trajectory,
    planDebtFreeMonth,
    planInterestMinor,
    currency
  }: {
    trajectory: CurrentTrajectory;
    planDebtFreeMonth: YearMonth;
    planInterestMinor: number;
    currency: Currency;
  } = $props();

  let windowLabel = $derived(
    `${formatYearMonth(trajectory.windowStartMonth)} to ${formatYearMonth(trajectory.windowEndMonth)}`
  );
  let stuckNames = $derived(
    trajectory.status === 'non-converging'
      ? trajectory.debts
          .filter((debt) => trajectory.nonConvergingDebtIds.includes(debt.debtId))
          .map((debt) => debt.name)
          .join(', ')
      : ''
  );
</script>

<div
  class="trajectory-comparison"
  role="group"
  aria-label="Recommended plan and current trajectory"
>
  <dl>
    <div>
      <dt>Recommended plan</dt>
      <dd>
        <span>Debt-free {formatYearMonth(planDebtFreeMonth)}</span>
        <span>{formatMoney(planInterestMinor, currency)} interest</span>
      </dd>
    </div>
    <div>
      <dt>Current trajectory</dt>
      <dd>
        {#if trajectory.status === 'converging'}
          <span>Debt-free {formatYearMonth(trajectory.debtFreeMonth)}</span>
          <span>{formatMoney(trajectory.totalInterestMinor, currency)} interest</span>
        {:else}
          <span>Not debt-free at this rate</span>
          <span>{stuckNames} never paid off</span>
        {/if}
      </dd>
    </div>
  </dl>
  <p>
    Current trajectory repeats each debt’s average monthly payment from {windowLabel}. Debts with no
    payments in that time use their minimum payment.
  </p>
</div>
