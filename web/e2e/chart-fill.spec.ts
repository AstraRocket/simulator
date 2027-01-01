import { expect, openTab, ready, runFlight, test } from './base';
import type { Page } from '@playwright/test';

const isFull = (page: Page) => page.evaluate(() => document.fullscreenElement !== null);
const fillWindow = (page: Page) => page.getByRole('button', { name: 'Fill the window' });
const fullScreen = (page: Page) => page.getByRole('button', { name: 'Full screen', exact: true });

async function expectFilled(page: Page, name: string): Promise<void> {
  const size = await page.evaluate(() => ({ x: 0, y: 0, width: innerWidth, height: innerHeight }));
  await expect.poll(() => page.getByRole('dialog', { name }).boundingBox()).toEqual(size);
}

test('the flight charts fill the window or the screen and come back', async ({ page }) => {
  await ready(page);
  await runFlight(page);
  await openTab(page, 'Results');
  await page.getByRole('button', { name: 'Flight Plots', exact: true }).click();

  await fillWindow(page).click();
  await expectFilled(page, 'Flight Plots');
  await expect.poll(() => isFull(page)).toBe(false);
  await fullScreen(page).click();
  await expect.poll(() => isFull(page)).toBe(true);
  await expectFilled(page, 'Flight Plots');

  // A dialog opened from the chart is above it: this click would be refused if the chart covered it.
  await page.getByRole('button', { name: /CSV/ }).click();
  await page.getByRole('dialog').last().getByLabel('Close', { exact: true }).click();

  await fullScreen(page).click();
  await expect.poll(() => isFull(page)).toBe(false);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // The browser's own way out puts the chart back too.
  await fullScreen(page).click();
  await expect.poll(() => isFull(page)).toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('Escape puts the charts back before it restores a maximized pane', async ({ page }) => {
  await ready(page);
  const wide = page.getByRole('button', { name: 'Expand the drawing to the whole window' });
  await wide.click();
  await page.getByRole('button', { name: 'Aero', exact: true }).click();
  await fillWindow(page).click();
  await expectFilled(page, 'Aerodynamic analysis');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(wide).toHaveAttribute('aria-pressed', 'true');
});

test('the aero charts grow to share the window', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1100 });
  await ready(page);
  await page.getByRole('button', { name: 'Aero', exact: true }).click();
  const chart = page.getByRole('group', { name: /^Drag curves/ }).first();
  const before = (await chart.boundingBox())!.height;
  await fillWindow(page).click();
  await expect.poll(async () => (await chart.boundingBox())!.height).toBeGreaterThan(before + 20);
  await page.setViewportSize({ width: 1400, height: 700 });
  await expect.poll(async () => (await chart.boundingBox())!.height).toBeCloseTo(before, 0);
});

test('on a portrait phone the turned aero view fills the screen upright', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Sketch', exact: true }).click();
  await page.getByRole('button', { name: 'Aero', exact: true }).click();
  await fillWindow(page).click();
  await expectFilled(page, 'Aerodynamic analysis');
  await fillWindow(page).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

for (const [device, size, growth] of [
  ['a desktop', { width: 1600, height: 950 }, 50],
  ['a phone', { width: 390, height: 844 }, -1],
] as const) {
  test(`the ground track grows to fill the window on ${device}`, async ({ page }) => {
    await ready(page);
    await runFlight(page);
    await openTab(page, 'Results');
    await page.getByRole('button', { name: 'Ground track', exact: true }).click();
    await page.setViewportSize(size);
    const map = page.getByRole('img', { name: /over the ground/i });
    const before = (await map.boundingBox())!.width;
    await fillWindow(page).click();
    await expectFilled(page, 'Ground track');
    await expect.poll(async () => (await map.boundingBox())!.width).toBeGreaterThan(before + growth);
    await expect(page.getByRole('group', { name: /Where each stage landed/i })).toBeInViewport();

    // Nothing in the map's two top corners overlaps.
    const layers = (await page.getByRole('button', { name: 'Street', exact: true }).boundingBox())!;
    const drift = (await page.getByRole('button', { name: 'Drift' }).boundingBox())!;
    expect(layers.x + layers.width).toBeLessThan(drift.x);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
}

for (const [device, size] of [
  ['a desktop', { width: 1600, height: 950 }],
  ['a phone', { width: 390, height: 844 }],
] as const) {
  test(`the 3D path fills the window on ${device}, and the replay carries on`, async ({ page }) => {
    await ready(page);
    await runFlight(page);
    await openTab(page, 'Results');
    await page.setViewportSize(size);
    await page.getByRole('button', { name: '3D path', exact: true }).click();
    const canvas = page.locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    await canvas.evaluate((c) => c.setAttribute('data-first', ''));
    const before = (await canvas.boundingBox())!;

    await fillWindow(page).click();
    await expectFilled(page, '3D path');
    await expect.poll(async () => (await canvas.boundingBox())!.height).toBeGreaterThan(before.height + 50);
    // The same canvas: a new one would have started the flight again.
    await expect(canvas).toHaveAttribute('data-first', '');

    // The dialogs open above it.
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    await page.getByRole('dialog').last().getByLabel('Close', { exact: true }).first().click();
    await page.getByRole('dialog', { name: '3D path' }).getByRole('button', { name: 'Fill the window' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(fillWindow(page)).toBeFocused();
    await fillWindow(page).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
}

test('the environment charts share a filled window without scrolling', async ({ page }) => {
  await ready(page);
  await runFlight(page);
  await openTab(page, 'Results');
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.getByRole('button', { name: 'Environment', exact: true }).click();
  const charts = page.getByRole('region', { name: 'Environment' }).locator('svg[aria-label]');
  const before = (await charts.first().boundingBox())!;
  await fillWindow(page).click();
  await expectFilled(page, 'Environment');
  await expect.poll(async () => (await charts.first().boundingBox())!.width).toBeGreaterThan(before.width + 50);
  await expect(charts).toHaveCount(4);
  await expect(charts.last()).toBeInViewport({ ratio: 1 });

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(fillWindow(page)).toBeFocused();
  await expect.poll(async () => (await charts.first().boundingBox())!.height).toBeCloseTo(before.height, 0);
});

test('on a phone the filled environment view keeps its chart shape and its way back', async ({ page }) => {
  await ready(page);
  await runFlight(page);
  await openTab(page, 'Results');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Environment', exact: true }).click();
  await fillWindow(page).click();
  await expectFilled(page, 'Environment');
  const chart = (await page
    .getByRole('region', { name: 'Environment' })
    .locator('svg[aria-label]')
    .first()
    .boundingBox())!;
  expect(chart.width / chart.height).toBeCloseTo(4 / 3, 1);
  await page.getByRole('dialog').getByRole('button', { name: 'Fill the window' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('every view has the pair in the same place, beside the toolbar button it is like', async ({ page }) => {
  await ready(page);
  await runFlight(page);
  const wide = page.getByRole('button', { name: 'Expand the drawing to the whole window' });
  const gap = async () => {
    const [a, b] = [(await fullScreen(page).boundingBox())!, (await wide.boundingBox())!];
    return { x: Math.round(b.x - a.x - a.width), y: Math.round(b.y - a.y), height: a.height };
  };
  await openTab(page, 'Design');
  await page.getByRole('button', { name: 'Aero', exact: true }).click();
  const aero = await gap();
  expect(aero.x).toBeLessThan(10);
  await openTab(page, 'Results');
  for (const view of ['Flight Plots', '3D path', 'Ground track', 'Landing', 'Environment']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    await expect(fullScreen(page)).toHaveCount(1);
    await expect.poll(gap).toEqual(aero);
  }
  await page.getByRole('button', { name: 'Summary', exact: true }).click();
  await expect(fullScreen(page)).toHaveCount(0);
});
