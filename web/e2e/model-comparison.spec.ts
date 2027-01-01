import { nsKey } from '../src/services/storage/storageKeys';
import { test, expect, openTab, ready } from './base';

// Only the Astra engine flies more than one aerodynamic model.
test.beforeEach(({ page }) => page.addInitScript((key) => localStorage.setItem(key, 'astra'), nsKey('engine')));

test('flies one simulation with every model and compares them in Summary', async ({ page }, info) => {
  await ready(page);
  await openTab(page, 'Simulations');
  const sims = await page.getByRole('row').count();
  // The top bar's; the other is under the Simulations tab's Run button.
  await page.locator('header').getByRole('button', { name: 'Run all models', exact: true }).click();

  const table = page.getByRole('region', { name: 'Aerodynamic models' });
  await expect(table).toBeVisible({ timeout: 60_000 });
  // A line for each model, in two cards, each in as many bands of figures as the width needs.
  await expect(table.getByRole('heading')).toHaveText(['Aerodynamic models', 'Launch and landing']);
  const bands = table.getByRole('table');
  await expect(bands).toHaveCount(4);
  await expect(bands.first().getByRole('row')).toHaveCount(3);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 2500, height: size.height });
  await expect(bands).toHaveCount(2);
  await page.screenshot({ path: info.outputPath('wide.png') });
  await page.setViewportSize({ width: 1200, height: size.height });
  await expect(bands).toHaveCount(7);
  await page.screenshot({ path: info.outputPath('narrow.png') });
  await page.setViewportSize(size);
  await expect(bands).toHaveCount(4);
  // MMRocket gives fins more drag at every speed, so it flies lower.
  const apogee = bands.filter({ has: page.getByRole('columnheader', { name: 'Apogee', exact: true }) });
  await expect(
    apogee
      .getByRole('row', { name: /^MMRocket/ })
      .getByRole('cell')
      .first(),
  ).toHaveText(/\([-−][\d.,]+\)/);
  // Its Columns menu leaves a figure out.
  await expect(table.getByRole('columnheader', { name: 'Cd at Max-Q' })).toBeVisible();
  await expect(table.getByRole('columnheader', { name: /^M(in|ax) margin in boost/ })).toHaveCount(2);
  await table.locator('summary', { hasText: 'Columns' }).click();
  await page.screenshot({ path: info.outputPath('menu.png') });
  await table.getByRole('checkbox', { name: 'Max roll rate' }).uncheck();
  await expect(table.getByRole('columnheader', { name: 'Max roll rate' })).toHaveCount(0);
  await table.getByRole('checkbox', { name: 'Max roll rate' }).check();
  await page.keyboard.press('Escape');
  await expect(table.getByRole('columnheader', { name: 'Max roll rate' })).toBeVisible();
  // The safety card stays first.
  const safety = page.getByText('Before you fly').first();
  expect((await safety.boundingBox())!.y).toBeLessThan((await table.boundingBox())!.y);
  await expect(page.getByRole('region', { name: /^Flight events · MMRocket/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('models.png') });
  // The cards' verdicts, in the table that stands in for them.
  await expect(bands.filter({ hasText: 'Static margin' }).getByRole('row', { name: /^MMRocket/ })).toContainText(
    /Stable|Marginal|Unstable/,
  );
  const compared = page.getByRole('region', { name: 'Flight events compared' });
  // A line for each model under the event.
  const apogees = compared.getByRole('rowgroup').filter({ hasText: /^Apogee/ });
  await expect(apogees.getByRole('row')).toHaveCount(2);
  await expect(apogees.getByRole('row').nth(1)).toHaveText(/^MMRocket/);
  await compared.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('events.png') });
  await page.getByRole('region', { name: /^Flight events · OpenRocket/ }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('per-model.png') });

  await openTab(page, 'Simulations');
  await expect(page.getByRole('row')).toHaveCount(sims);
});

test('draws a line for each model in every flight view', async ({ page }, info) => {
  test.setTimeout(90_000);
  await ready(page);
  await openTab(page, 'Simulations');
  await page.getByLabel('Speed', { exact: true }).fill('5');
  await page.getByRole('button', { name: 'Run all models', exact: true }).last().click();
  await expect(page.getByRole('rowheader', { name: /^MMRocket/ }).first()).toBeVisible({ timeout: 60_000 });
  const view = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`) });

  await view('Flight Plots');
  await expect(page.getByText('MMRocket: Altitude')).toBeVisible();
  // A model keeps one color across the stacked panels.
  await view('Stacked');
  // Only the toolbar's button; the view itself has a color key.
  const mmrocket = page.getByRole('button', { name: /^MMRocket/ });
  await expect(mmrocket).toHaveCount(1);
  await expect(page.getByRole('listitem').filter({ hasText: /^MMRocket/ })).toBeVisible();
  await expect(page.locator('svg path[stroke*="series-2"]').first()).toBeAttached();
  await expect(page.getByRole('region', { name: /^Simulation results · MMRocket/ })).toBeAttached();
  await page.getByRole('heading', { name: /^MMRocket/ }).scrollIntoViewIfNeeded();
  await shot('flight');

  await view('Ground track');
  const ground = page.getByRole('img', { name: /over the ground/i });
  const edge = ground.locator('polyline[stroke="#ffffff"]');
  await expect(edge).toHaveCount(1);
  await expect(page.getByText(/^MMRocket.* lands at/)).toBeVisible();
  await expect(page.getByRole('group', { name: /^MMRocket/ }).getByText('Boost')).toBeVisible();
  await shot('ground');
  await mmrocket.click();
  await expect(edge).toHaveCount(0);
  await mmrocket.click();

  await view('Landing');
  await expect(page.getByText(/^MMRocket.* lands at/)).toBeVisible();
  await expect(page.locator('svg polyline[stroke*="series-2"]')).toBeAttached();
  await shot('landing');

  await view('3D path');
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(page.getByRole('group', { name: /^MMRocket/ }).getByText('Boost')).toBeVisible();
  await shot('path');
});

test('the model buttons pick which models every view shows', async ({ page }, info) => {
  test.setTimeout(90_000);
  await ready(page);
  await openTab(page, 'Simulations');
  await page.getByLabel('Speed', { exact: true }).fill('5');
  await page.getByRole('button', { name: 'Run all models', exact: true }).last().click();
  const models = page.getByRole('group', { name: 'Aerodynamic models' });
  const own = models.getByRole('button', { name: /^OpenRocket/ });
  const other = models.getByRole('button', { name: /^MMRocket/ });
  await expect(own).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  await expect(other).toHaveAttribute('aria-pressed', 'true');
  const view = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`) });
  const table = page.getByRole('region', { name: 'Aerodynamic models' });
  const events = (name: RegExp) => page.getByRole('region', { name });

  await expect(table).toBeVisible();
  const width = (await models.boundingBox())!.width;
  await shot('both');
  await own.click();
  await expect(own).toHaveAttribute('aria-pressed', 'false');
  await expect(other).toHaveAttribute('aria-disabled', 'true');
  expect((await models.boundingBox())!.width).toBe(width);
  await expect(table).toHaveCount(0);
  await expect(events(/^Flight events compared/)).toHaveCount(0);
  await expect(events(/^Flight events · MMRocket/)).toBeVisible();
  await expect(events(/^Flight events · OpenRocket/)).toHaveCount(0);
  // Its cards, here and in the side panel.
  await expect(page.getByRole('region', { name: /^Simulation results · MMRocket/ })).toHaveCount(2);
  await shot('one-summary');

  await view('Flight Plots');
  await view('Stacked');
  await expect(page.locator('svg path[stroke*="series-2"]').first()).toBeAttached();
  await expect(page.locator('svg path[stroke*="series-1"]')).toHaveCount(0);
  await shot('one-flight');
  await view('Ground track');
  const edge = page.getByRole('img', { name: /over the ground/i }).locator('polyline[stroke="#ffffff"]');
  await expect(edge).toHaveCount(1);
  await expect(page.getByText(/^OpenRocket.* lands at/)).toHaveCount(0);
  await shot('one-ground');
  await view('Landing');
  await expect(page.getByText(/^MMRocket.* lands at/)).toBeVisible();
  await shot('one-landing');
  await view('3D path');
  await expect(page.getByRole('group', { name: /^MMRocket/ }).getByText('Boost')).toBeVisible();
  await expect(page.getByRole('group', { name: /^OpenRocket/ })).toHaveCount(0);
  await shot('one-path');

  await own.click();
  await expect(page.getByRole('group', { name: /^OpenRocket/ })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const box = (await models.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await shot('phone');
});
