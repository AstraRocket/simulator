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
