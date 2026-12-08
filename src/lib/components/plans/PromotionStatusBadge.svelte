<script lang="ts">
  import { AlertTriangle, CheckCircle2 } from '@lucide/svelte';
  import type { Currency, DebtPayoffOutlook } from '$lib/domain';
  import { formatMoney } from '$lib/utils/money';

  let { outlook, currency }: { outlook: DebtPayoffOutlook; currency: Currency } = $props();

  let missLabel = $derived(
    `Will miss by ${outlook.monthsLate} ${outlook.monthsLate === 1 ? 'month' : 'months'}, ${formatMoney(outlook.balanceAtExpiryMinor, currency)} remaining`
  );
</script>

{#if outlook.status === 'on-track'}
  <span class="promotion-impact-status clear">
    <CheckCircle2 size={14} aria-hidden="true" /> On track
  </span>
{:else if outlook.status === 'will-miss'}
  <span class="promotion-impact-status">
    <AlertTriangle size={14} aria-hidden="true" />
    {missLabel}
  </span>
{/if}
