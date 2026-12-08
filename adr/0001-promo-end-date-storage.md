# 0001. Reuse the existing promotion end date; no schema v5

- Status: Accepted
- Date: 2026-12-08

## Context

The payoff outlook needs an optional 0% promotion end date (`YYYY-MM-DD`) per debt. The goal allowed a Dexie v5 migration if the field was missing.

The field already exists as `Debt.promotionalAprEndsOn: string | null`:

- `persistence/schemas.ts` validates it, and `migrations.ts` (`DATABASE_VERSION = 4`) already persists it.
- `ScenarioDebtInput.promotionalAprEndsOn` carries it into `calculatePlan`, and `Scenario.debtSnapshot` stores it.
- `BackupService` exports and restores it. Backups that omit it import as `null` (covered by `backup-service.integration.test.ts`, "restores older version-1 backups that omit promotional APR fields").
- `DebtForm.svelte` sets it through the "Currently on a 0% promotion" switch and the "0% ends" date input, and clears it when the switch is turned off.

## Decision

Do not add a new field, Dexie version, Zod schema or backup change. The outlook reads `promotionalAprEndsOn` through the existing projection.

## Consequences

- No migration risk for existing IndexedDB data or backups, and no sync payload change.
- `DATABASE_VERSION` stays at 4.
- Clearing a promotion still means turning the switch off. The date input has no separate clear control.
