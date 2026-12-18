import { box, test, expect, ready, type Page } from './base';
import { answer } from '../tests/testing/openMeteoFixture';

async function answerOpenMeteo(page: Page): Promise<string[]> {
  const asked: string[] = [];
  await page.route(/open-meteo\.com/, async (route) => {
    const req = route.request();
    asked.push(req.url());
    const u = new URL(req.url());
    let body: unknown;
    if (u.pathname === '/v1/elevation') {
      const longitudes = u.searchParams.get('longitude')!.split(',').map(Number);
      body = { elevation: longitudes.map((lon) => 3 + (lon + 80.6) * 500) };
    } else {
      const elevation = Number(u.searchParams.get('elevation') ?? 0);
      body = answer(elevation, { start: Math.floor(Date.now() / 1000 / 3600) * 3600 - 24 * 3600, hours: 96 });
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(body),
    });
  });
  return asked;
}

async function estimate(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Estimate landing' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Estimate landing' }).click();
}

test('a wide pane holds the form, the map and the results side by side, with nothing to scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await answerOpenMeteo(page);
  await ready(page);
  await page.getByRole('navigation', { name: 'Workbench' }).getByRole('button', { name: 'Tools', exact: true }).click();
  await page.getByRole('radio', { name: 'Dual' }).check();
  await estimate(page);
  const map = page.getByRole('img', { name: /^Landing estimate seen from above/ });
  const table = page.getByRole('table').filter({ hasText: 'Bearing from the pad' });
  await expect(table).toBeVisible();
  const pane = page.getByRole('tabpanel', { name: 'Landing estimator' });
  await expect.poll(() => pane.evaluate((e) => e.scrollHeight - e.clientHeight)).toBe(0);
  const form = await box(page.getByRole('button', { name: 'Estimate landing' }));
  const drawn = await box(map);
  expect(form.x + form.width).toBeLessThan(drawn.x);
  expect(drawn.x + drawn.width).toBeLessThan((await box(table)).x);
  expect(drawn.width).toBeGreaterThan(700);
});

test('estimates a landing from the Tools tab', async ({ page }) => {
  const asked = await answerOpenMeteo(page);
  await ready(page);
  await page.getByRole('navigation', { name: 'Workbench' }).getByRole('button', { name: 'Tools', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Landing estimator' })).toBeVisible();

  await page.getByRole('radio', { name: 'Dual' }).check();
  await estimate(page);

  await expect(page.getByRole('img', { name: /^Landing estimate seen from above/ })).toBeVisible();
  await expect(page.getByText('Lands at')).toBeVisible();
  await expect(page.getByText(/^An estimate from typed descent rates\. The zone covers \d+ descents/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'CC BY 4.0', exact: true })).toBeVisible();
  const map = page.getByRole('img', { name: /^Landing estimate seen from above/ });
  const flat = await box(map);
  await page.getByRole('button', { name: '3D', exact: true }).click();
  const view = page.locator('canvas');
  await expect(view).toBeVisible();
  await expect.poll(async () => (await box(view)).height).toBeCloseTo(flat.height, 0);
  // Two columns here, not three, so the view is wide enough to keep its panels open.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(async () => (await box(view)).width).toBeGreaterThan(640);
  await expect(page.getByRole('button', { name: 'Layers', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Satellite', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '1×', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('checkbox', { name: 'Landings by hour' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Landing zone and hazards' })).toBeChecked();
  expect(asked.some((u) => u.includes('/v1/forecast'))).toBe(true);
  expect(asked.some((u) => u.includes('/v1/elevation') && u.split(',').length > 50)).toBe(true);
});
