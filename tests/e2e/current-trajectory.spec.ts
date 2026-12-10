import { expect, test } from '@playwright/test';

test('compares the recommended plan with the current trajectory from recent payments', async ({
  page
}) => {
  await page.clock.setFixedTime(new Date('2026-08-28T09:00:00'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue to debts' }).click();

  await page.getByLabel('Debt name').fill('Small card');
  await page.getByLabel(/Current balance/).fill('100.00');
  await page.getByLabel(/APR/).fill('0');
  await page.getByLabel(/Minimum payment/).fill('25.00');
  await page.getByRole('button', { name: 'Save debt' }).click();

  await page.getByRole('button', { name: 'Add another debt' }).click();
  await page.getByLabel('Debt name').fill('Large loan');
  await page.getByLabel(/Current balance/).fill('500.00');
  await page.getByLabel(/APR/).fill('0');
  await page.getByLabel(/Minimum payment/).fill('50.00');
  await page.getByRole('button', { name: 'Save debt' }).click();

  await page.getByRole('button', { name: 'Continue to budget' }).click();
  await page.getByLabel('Plan start month').fill('2026-08');
  await page.getByLabel('Total monthly debt budget').fill('150.00');
  await page.getByRole('button', { name: 'Review my plan' }).click();
  await page.getByRole('button', { name: 'Make this my plan' }).click();

  const outlook = page.getByRole('group', { name: 'Recommended plan and current trajectory' });
  // No payments yet: every debt projects at its minimum, so Large loan takes 10 months.
  await expect(outlook).toContainText(
    /Recommended plan\s*Debt-free November 2026\s*£0\.00 interest/
  );
  await expect(outlook).toContainText(/Current trajectory\s*Debt-free May 2027\s*£0\.00 interest/);
  await expect(outlook).toContainText('average monthly payment from May 2026 to July 2026');

  // £300 in July averages to £100 a month over May–July for Large loan.
  await page.getByRole('button', { name: 'Record payment' }).click();
  const paymentDialog = page.getByRole('dialog', { name: 'Record a payment' });
  await paymentDialog.getByLabel('Debt').selectOption({ label: 'Large loan' });
  await paymentDialog.getByLabel(/Payment amount/).fill('300.00');
  await paymentDialog.getByLabel('Paid on').fill('2026-07-10');
  await paymentDialog.getByRole('button', { name: 'Record payment' }).click();

  await expect(page.getByRole('region', { name: 'Review your updated plan' })).toBeVisible();
  await expect(outlook).toContainText(
    /Recommended plan\s*Debt-free September 2026\s*£0\.00 interest/
  );
  // Large loan clears in September at £100 a month; Small card stays at its £25 minimum.
  await expect(outlook).toContainText(
    /Current trajectory\s*Debt-free November 2026\s*£0\.00 interest/
  );
});
