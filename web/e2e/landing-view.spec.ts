import { answerAltimeterCloud, box, expect, openTab, ready, runFlight, test, type Page } from './base';
import { nsKey } from '../src/services/storage/storageKeys';
import { ensembleAnswer } from '../tests/testing/altimeterCloudFixture';
import { answer } from '../tests/testing/openMeteoFixture';

const HOUR = Math.floor(Date.now() / 3_600_000) * 3600;

async function flyForecast(page: Page): Promise<void> {
  await page.route(/open-meteo\.com/, (route) => {
    const elevation = Number(new URL(route.request().url()).searchParams.get('elevation') ?? 0);
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(answer(elevation, { start: HOUR - 24 * 3600, hours: 96 })),
    });
  });
  await ready(page);
  await openTab(page, 'Simulations');
  await page.getByRole('button', { name: 'Get weather…' }).click();
  await page.getByRole('button', { name: 'Fetch', exact: true }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await runFlight(page);
  await openTab(page, 'Results');
}

test('predicts after asking, sends the key, and draws the map the size of the ground track', async ({ page }) => {
  const keys = new Set<string | undefined>();
  page.on('request', (r) => {
    if (r.url().includes('altimetercloud.com/api/')) keys.add(r.headers()['x-api-key']);
  });
  await answerAltimeterCloud(page, (endpoint) =>
    endpoint === 'weather' ? ensembleAnswer([HOUR], [2, 4, 6, 8]) : { success: false },
  );
  await flyForecast(page);
  await page.evaluate((k) => localStorage.setItem(k, 'test-key-e2e'), nsKey('altimetercloud:apikey'));

  await page.getByRole('button', { name: 'Landing', exact: true }).click();
  await page.getByRole('button', { name: 'Predict the landing zone' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('limited use');
  expect(keys.size).toBe(0);
  await page.getByRole('button', { name: 'Predict', exact: true }).click();
  const map = page.getByRole('img', { name: /seen from above/ });
  await expect(map).toBeVisible({ timeout: 60_000 });
  expect([...keys]).toEqual(['test-key-e2e']);

  const landing = await box(map);
  await page.getByRole('button', { name: 'Ground track', exact: true }).click();
  const track = page.getByRole('img', { name: /over the ground/i });
  // Polled: the map sizes itself to the pane after it is first drawn.
  await expect.poll(async () => (await box(track)).width).toBeCloseTo(landing.width, 0);
  expect(landing.height).toBe(landing.width);
});

test('a wide pane holds the controls, the map and the hours side by side, with nothing to scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await flyForecast(page);
  await page.getByRole('button', { name: 'Landing', exact: true }).click();
  const fly = page.getByRole('button', { name: 'Fly the hours around this forecast' });
  const before = await box(fly);
  await fly.click();
  const table = page.getByRole('table').filter({ hasText: 'Bearing from the pad' });
  await expect(table).toBeVisible({ timeout: 60_000 });
  const map = page.getByRole('img', { name: /seen from above/ });
  const pane = page.getByRole('region', { name: 'Landing', exact: true });
  await expect.poll(() => pane.evaluate((e) => e.scrollHeight - e.clientHeight)).toBe(0);
  const [button, drawn, hours] = [await box(fly), await box(map), await box(table)];
  expect(button).toEqual(before);
  expect(button.x + button.width).toBeLessThan(drawn.x);
  expect(drawn.x + drawn.width).toBeLessThan(hours.x);

  await page.getByRole('button', { name: 'Ground track', exact: true }).click();
  const track = page.getByRole('img', { name: /over the ground/i });
  await expect.poll(async () => (await box(track)).width).toBeCloseTo(drawn.width, 0);
});

test('the view fills the window, with the map in 2D and 3D growing to fit', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await flyForecast(page);
  await page.getByRole('button', { name: 'Landing', exact: true }).click();
  await page.getByRole('button', { name: 'Fly the hours around this forecast' }).click();
  const map = page.getByRole('img', { name: /seen from above/ });
  await expect(map).toBeVisible({ timeout: 60_000 });
  const before = await box(map);

  const fill = page.getByRole('button', { name: 'Fill the window' });
  const filled = page.getByRole('dialog', { name: 'Landing', exact: true });
  await fill.click();
  await expect.poll(() => box(filled)).toMatchObject({ x: 0, y: 0, width: 1600, height: 900 });
  await expect.poll(async () => (await box(map)).height).toBeGreaterThan(before.height + 50);
  const pane = page.getByRole('region', { name: 'Landing', exact: true });
  await expect.poll(() => pane.evaluate((e) => e.scrollHeight - e.clientHeight)).toBe(0);

  const tall = await box(map);
  await page.getByRole('button', { name: '3D', exact: true }).last().click();
  const canvas = filled.locator('canvas').first();
  await expect.poll(async () => (await box(canvas)).height, { timeout: 30_000 }).toBeGreaterThan(tall.height - 5);

  await page.keyboard.press('Escape');
  await expect(filled).toHaveCount(0);
  await expect(fill).toBeFocused();
});
