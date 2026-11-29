import { test, expect, ready, type Page } from './base';

// The menu a right-click on a row opens; its items are named with their shortcut after the command.
const menuItem = (page: Page, command: string) =>
  page.getByRole('menu').getByRole('menuitem', { name: new RegExp(`^${command}`) });

// Rows are counted by name: a copy keeps the original's name, as on the desktop.
test('the tree cuts, copies, pastes and duplicates parts from its right-click menu', async ({ page }) => {
  await ready(page);
  const tree = page.getByRole('tree', { name: 'Components' });
  const rows = (name: string) => tree.getByRole('treeitem', { name });
  const run = async (row: string, command: string, nth = 0) => {
    await rows(row).nth(nth).click({ button: 'right' });
    await menuItem(page, command).click();
    await expect(page.getByRole('menu')).toHaveCount(0);
  };

  await rows('Body tube').click({ button: 'right' });
  await expect(menuItem(page, 'Paste')).toBeDisabled();
  await expect(menuItem(page, 'Paste')).toHaveAttribute('title', /Nothing to paste/);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);

  await run('Shock cord', 'Copy');
  await run('Body tube', 'Paste');
  await expect(rows('Shock cord')).toHaveCount(2);
  await expect(tree.getByRole('treeitem', { selected: true })).toHaveAccessibleName(/^Shock cord/);

  await run('Shock cord', 'Duplicate', 1);
  await expect(rows('Shock cord')).toHaveCount(3);

  await run('Shock cord', 'Cut', 2);
  await expect(rows('Shock cord')).toHaveCount(2);

  await rows('Body tube').click();
  await page.keyboard.press('ControlOrMeta+v');
  await expect(rows('Shock cord')).toHaveCount(3);
  await page.keyboard.press('ControlOrMeta+d');
  await expect(rows('Shock cord')).toHaveCount(4);

  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(rows('Shock cord')).toHaveCount(2);

  await run('Trapezoidal fin set', 'Copy');
  await rows('Nose cone').click({ button: 'right' });
  await expect(menuItem(page, 'Paste')).toBeDisabled();
  await expect(menuItem(page, 'Paste')).toHaveAttribute('title', /Trapezoidal fin set can't go in or after Nose cone/);
});

test('dragging a part onto another moves it inside, with what it holds', async ({ page }) => {
  await ready(page);
  const tree = page.getByRole('tree', { name: 'Components' });
  const row = (name: string) => tree.getByRole('treeitem', { name }).first();
  const levelOf = async (name: string) => Number(await row(name).getAttribute('aria-level'));

  const noseLevel = await levelOf('Nose cone');
  await row('Shock cord').dragTo(row('Nose cone'));
  await expect(tree.getByRole('treeitem', { selected: true })).toHaveAccessibleName(/^Shock cord/);
  expect(await levelOf('Shock cord')).toBe(noseLevel + 1);
});
