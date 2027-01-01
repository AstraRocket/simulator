import { autosaved, box, defined, expect, openTab, ready, runFlight, test } from './base';
import type { Page } from '@playwright/test';

const lines = (page: Page) => page.locator('[data-plot-line]');

async function openPlot(page: Page): Promise<void> {
  await ready(page);
  await runFlight(page);
  await openTab(page, 'Results');
  await page.getByRole('button', { name: 'Flight Plots', exact: true }).click();
  await expect(lines(page)).toHaveCount(3);
}

test('dragging a box zooms the plot, Shift-drag moves it and a double click resets it', async ({ page }) => {
  await openPlot(page);
  const shape = async () => defined(await lines(page).first().getAttribute('d'), 'the line');
  const whole = await shape();
  const reset = page.getByRole('button', { name: 'Reset zoom' });
  await expect(reset).toBeDisabled();
  const at = await box(page.getByRole('group', { name: /Flight charts/ }));
  const point = (x: number, y: number) => [at.x + at.width * x, at.y + at.height * y] as const;
  const drag = async () => {
    await page.mouse.move(...point(0.3, 0.3));
    await page.mouse.down();
    await page.mouse.move(...point(0.6, 0.7), { steps: 4 });
    await page.mouse.up();
  };

  await drag();
  const zoomed = await shape();
  expect(zoomed).not.toBe(whole);
  await expect(reset).toBeEnabled();

  await page.keyboard.down('Shift');
  await drag();
  await page.keyboard.up('Shift');
  expect(await shape()).not.toBe(zoomed);

  await page.mouse.dblclick(...point(0.5, 0.5));
  await expect(reset).toBeDisabled();
});

test('scrolling zooms the plot in and out at the pointer', async ({ page }) => {
  await openPlot(page);
  const reset = page.getByRole('button', { name: 'Reset zoom' });
  const at = await box(page.getByRole('group', { name: /Flight charts/ }));
  await page.mouse.move(at.x + at.width * 0.3, at.y + at.height * 0.5);
  await page.mouse.wheel(0, -100);
  await expect(reset).toBeEnabled();
  await page.mouse.wheel(0, 100);
  await page.mouse.wheel(0, 100);
  await expect(reset).toBeDisabled();
});

test('two fingers zoom the plot in and out', async ({ page }) => {
  await openPlot(page);
  const reset = page.getByRole('button', { name: 'Reset zoom' });
  const at = await box(page.getByRole('group', { name: /Flight charts/ }));
  const cdp = await page.context().newCDPSession(page);
  const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
  const pinch = async (from: number, to: number) => {
    const fingers = (d: number) => [
      { x, y: y - d, id: 0 },
      { x, y: y + d, id: 1 },
    ];
    const [first] = fingers(from);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [defined(first, 'a finger')] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(from) });
    for (let i = 1; i <= 5; i++)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: fingers(from + ((to - from) * i) / 5),
      });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await pinch(40, 120);
  await expect(reset).toBeEnabled();
  await pinch(130, 30);
  await expect(reset).toBeDisabled();
});

test('a preset plots against another variable, and its setup is there after a reload', async ({ page }) => {
  await openPlot(page);
  await page
    .getByRole('combobox', { name: 'Plot preset' })
    .selectOption({ label: 'Drag coefficients vs. Mach number' });
  await expect(lines(page)).toHaveCount(4);
  await page.getByRole('button', { name: 'Plot setup' }).click();
  await expect(page.getByRole('combobox', { name: 'X axis' })).toHaveValue('mach');

  const at = await box(page.getByRole('group', { name: /Flight charts/ }));
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await expect(page.getByText(/^Mach: \d/)).toBeVisible();

  await autosaved(page, '"maxAltitude"');
  await page.reload();
  await openTab(page, 'Results');
  await page.getByRole('button', { name: 'Flight Plots', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'X axis' })).toHaveValue('mach');
});

test('the plot saves as a picture', async ({ page }) => {
  await openPlot(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save the plot as PNG' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.png$/);
  const bytes = Buffer.concat(await (await file.createReadStream()).toArray());
  // The PNG header's own width, which a blank or failed picture would not have.
  expect(bytes.readUInt32BE(16)).toBeGreaterThanOrEqual(1920);
});
