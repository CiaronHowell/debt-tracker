import { expect, test } from '@playwright/test';

test('shows payoff months against 0% deadlines and hides paid minimums on Home', async ({
  page
}) => {
  await page.clock.setFixedTime(new Date('2026-08-28T09:00:00'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue to debts' }).click();

  await page.getByLabel('Debt type').selectOption('balance-transfer');
  await page.getByLabel('Debt name').fill('Small card');
  await page.getByLabel(/Current balance/).fill('100.00');
  await page.getByLabel('0% ends').fill('2026-12-31');
  await page.getByLabel(/APR after promotion/).fill('20.00');
  await page.getByLabel(/Minimum payment/).fill('25.00');
  await page.getByRole('button', { name: 'Save debt' }).click();

  await page.getByRole('button', { name: 'Add another debt' }).click();
  await page.getByLabel('Debt type').selectOption('balance-transfer');
  await page.getByLabel('Debt name').fill('Transfer card');
  await page.getByLabel(/Current balance/).fill('1000.00');
  await page.getByLabel('0% ends').fill('2026-10-31');
  await page.getByLabel(/APR after promotion/).fill('24.00');
  await page.getByLabel(/Minimum payment/).fill('50.00');
  await page.getByRole('button', { name: 'Save debt' }).click();

  await page.getByRole('button', { name: 'Continue to budget' }).click();
  await page.getByLabel('Plan start month').fill('2026-08');
  await page.getByLabel('Total monthly debt budget').fill('150.00');
  await page.getByRole('button', { name: 'Review my plan' }).click();
  await page.getByRole('button', { name: 'Make this my plan' }).click();

  await expect(page.getByRole('heading', { name: 'Pay £100.00 to Small card' })).toBeVisible();

  const currentDebts = page.getByRole('region', { name: 'Current debts' });
  const smallCard = currentDebts.getByRole('listitem').filter({ hasText: 'Small card' });
  await expect(smallCard).toContainText('£100.00');
  await expect(smallCard).toContainText('Projected paid off August 2026 · 0% ends December 2026');
  await expect(smallCard).toContainText('On track');
  const transferCard = currentDebts.getByRole('listitem').filter({ hasText: 'Transfer card' });
  await expect(transferCard).toContainText('£1,000.00');
  await expect(transferCard).toContainText('0% ends October 2026');
  await expect(transferCard).toContainText(/Will miss by \d+ months, £650\.00 remaining/);

  const otherMinimums = page.getByRole('region', { name: 'Other minimum payments' });
  await expect(otherMinimums).toContainText('Transfer card');
  await page.getByRole('button', { name: 'Record payment' }).click();
  const paymentDialog = page.getByRole('dialog', { name: 'Record a payment' });
  await paymentDialog.getByLabel('Debt').selectOption({ label: 'Transfer card' });
  await paymentDialog.getByLabel(/Payment amount/).fill('50.00');
  await paymentDialog.getByRole('button', { name: 'Record payment' }).click();

  await expect(page.getByRole('region', { name: 'Review your updated plan' })).toBeVisible();
  await expect(otherMinimums).toBeHidden();
  await expect(
    currentDebts.getByRole('listitem').filter({ hasText: 'Transfer card' })
  ).toContainText('£950.00');

  await page.getByRole('link', { name: 'Plan' }).first().click();
  await expect(
    page.getByRole('button', {
      name: /Transfer card.*0% ends October 2026.*Will miss by \d+ months/
    })
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Small card.*0% ends December 2026.*On track/ })
  ).toBeVisible();
});
