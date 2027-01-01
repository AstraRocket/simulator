import { autosaved, expect, openTab, ready, runFlight, test } from './base';
import type { Page } from '@playwright/test';

const list = (page: Page) => page.getByRole('combobox', { name: 'Plot preset' });
const setup = (page: Page) => page.getByRole('region', { name: 'Plot setup' });
const shown = (page: Page) => list(page).locator('option:checked');

async function saveAs(page: Page, name: string, place: RegExp): Promise<void> {
  await setup(page).getByRole('button', { name: 'Save plot as…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Save plot as' });
  await dialog.getByRole('textbox').fill(name);
  await dialog.getByRole('radio', { name: place }).check();
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(shown(page)).toHaveText(name);
}

test('plots are saved under names, in the browser and in the design', async ({ page }) => {
  await ready(page);
  await runFlight(page);
  await openTab(page, 'Results');
  await page.getByRole('button', { name: 'Flight Plots', exact: true }).click();
  await page.getByRole('button', { name: 'Plot setup' }).click();
  const axis = setup(page).getByRole('combobox', { name: 'X axis', exact: true });

  // An unsaved plot is still there after a preset.
  await axis.selectOption('mach');
  await expect(shown(page)).toHaveText('Custom');
  await list(page).selectOption('total');
  await list(page).selectOption({ label: 'Custom' });
  await expect(axis).toHaveValue('mach');

  await saveAs(page, 'Everywhere', /This browser/);
  await axis.selectOption('altitude');
  await expect(setup(page).getByText('Changed since it was saved')).toBeVisible();
  await saveAs(page, 'Only here', /This design/);
  await expect(list(page).locator('optgroup')).toHaveCount(3);

  // Leaving a changed plot asks first.
  await axis.selectOption('time');
  await list(page).selectOption({ label: 'Everywhere' });
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(shown(page)).toHaveText('Only here');
  await setup(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(setup(page).getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await list(page).selectOption({ label: 'Everywhere' });
  await expect(axis).toHaveValue('mach');

  await autosaved(page, 'Only here');
  await page.reload();
  await openTab(page, 'Results');
  await page.getByRole('button', { name: 'Flight Plots', exact: true }).click();
  await expect(shown(page)).toHaveText('Everywhere');
  await list(page).selectOption({ label: 'Only here' });
  await expect(axis).toHaveValue('time');

  await setup(page).getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: 'Delete' }).click();
  await expect(list(page).locator('option', { hasText: 'Only here' })).toHaveCount(0);
});
