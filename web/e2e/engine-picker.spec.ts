import { test, expect, ready, type Locator, type Page } from './base';

// The engine picker in Settings: the choice is stored, the page reloads onto that backend, and the design is kept.
// Each test starts from whichever engine the run uses (E2E_ENGINE), so it passes on every backend.

const ASTRA = 'Astra (beta)';
const AUTO = 'Automatic (OpenRocket)';

// A select's accessible name carries its chosen option after the label's text.
const engineSelect = (dialog: Locator) => dialog.getByRole('combobox', { name: /^Engine/ });

const openEngineSetting = async (page: Page) => {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('menuitem', { name: 'Settings' }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await dialog.getByRole('tab', { name: 'Simulation' }).click();
  return { dialog, select: engineSelect(dialog) };
};

const pickEngine = async (page: Page, option: string) => {
  const { select } = await openEngineSetting(page);
  await select.selectOption({ label: option });
  const ask = page.getByRole('alertdialog', { name: 'Switch the engine?' });
  await expect(ask).toBeVisible();
  await Promise.all([
    page.waitForEvent('load'),
    ask.getByRole('button', { name: 'Switch and reload', exact: true }).click(),
  ]);
  await ready(page);
};

/** The option the run started on: Astra under E2E_ENGINE=astra, otherwise an OpenRocket one, named Automatic here. */
const startedOn = (value: string) => (value === 'astra' ? ASTRA : AUTO);
const otherThan = (option: string) => (option === ASTRA ? AUTO : ASTRA);

// The badge is a button named by its short label; the engine's full name is in the tooltip it points to.
const badge = (page: Page) => page.locator('header').getByRole('button', { name: /^(astra|wasm|js)$/i });

const expectEngine = async (page: Page, option: string) => {
  if (option === ASTRA) {
    await expect(badge(page)).toHaveAccessibleName(/^astra$/i);
    await expect(badge(page)).toHaveAccessibleDescription(/Astra \(beta\)/);
  } else {
    await expect(badge(page)).toHaveText(/^(wasm|js)$/i);
  }
  const { select } = await openEngineSetting(page);
  await expect(select.locator('option:checked')).toHaveText(option);
  await page.keyboard.press('Escape');
};

test('switching the engine reloads onto it, keeps the design, and switching back restores the first', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await ready(page);
  const { select } = await openEngineSetting(page);
  const first = startedOn(await select.inputValue());
  await page.keyboard.press('Escape');
  const other = otherThan(first);
  const name = await page.getByTestId('design-name').textContent();

  await pickEngine(page, other);
  await expectEngine(page, other);
  await expect(page.getByTestId('design-name')).toHaveText(name ?? '');

  await pickEngine(page, first);
  await expectEngine(page, first);
});

test('canceling the switch keeps the engine and the page', async ({ page }) => {
  await ready(page);
  const { dialog, select } = await openEngineSetting(page);
  const before = await select.inputValue();
  await select.selectOption({ label: otherThan(startedOn(before)) });
  const ask = page.getByRole('alertdialog', { name: 'Switch the engine?' });
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await expect(ask).toBeHidden();
  await expect(select).toHaveValue(before);
  await expect(dialog).toBeVisible();
});
