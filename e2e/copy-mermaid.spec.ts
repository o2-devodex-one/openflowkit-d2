// Copy as D2: the export panel puts valid D2 text of the current diagram on the clipboard.
import { expect, test } from './test';
import { openCanvas, state } from './helpers';

test('Copy as D2 puts D2 diagram code on the clipboard @gate', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openCanvas(page);
  await page.getByRole('toolbar', { name: 'Workspace', exact: true }).getByRole('button', { name: 'Diagram as code' }).click();
  const source = page.getByRole('textbox', { name: 'D2 diagram source' });
  await source.fill('client -> api: login\napi -> db: query\ndb.shape: cylinder');
  await expect.poll(async () => (await state(page)).nodes.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(3);
  await page.getByRole('button', { name: 'Close panel' }).click();

  await page.getByRole('button', { name: 'Canvas menu' }).click();
  await page.getByRole('menuitem', { name: 'Export…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Export' });
  await expect(dialog.getByRole('button', { name: 'Copy as Mermaid' })).toHaveCount(0);
  const copy = dialog.getByRole('button', { name: 'Copy as D2' });
  await expect(copy).toBeEnabled();
  await copy.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/as D2$/)).toBeVisible();

  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('client -> api: "login"');
  expect(text).toContain('shape: cylinder');
});
