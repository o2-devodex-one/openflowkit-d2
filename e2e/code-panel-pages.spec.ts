// The code panel follows the page on screen, and ⌘V takes any diagram text the panel can draw.
import { doc, openCanvas } from './helpers';
import { expect, test, type Page } from './test';

const WORKSPACE = 'alice: Alice\nshop.web: Web\nalice -> shop.web';

const paste = (page: Page, text: string) => page.evaluate((value) => {
  const data = new DataTransfer();
  data.setData('text/plain', value);
  document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
}, text);

test('live D2 sync never rewrites a page the panel was not opened on @gate', async ({ page }) => {
  await openCanvas(page);
  await page.getByRole('toolbar', { name: 'Workspace', exact: true }).getByRole('button', { name: 'Diagram as code' }).click();
  const source = page.getByRole('textbox', { name: 'D2 diagram source' });
  await source.fill('One -> Two');
  await expect.poll(async () => (await doc(page))!.pages[0]!.nodes.length, { timeout: 15_000 }).toBe(2);
  const firstPage = (await doc(page))!.pages[0]!;

  await page.getByRole('button', { name: /^Pages/ }).click();
  await page.getByRole('button', { name: 'Add page' }).click();
  await expect.poll(async () => (await doc(page))!.pages.length).toBe(2);
  // The new page is empty: the panel no longer shows the other page's source.
  await expect(source).not.toHaveValue(/One -> Two/);

  await source.fill(WORKSPACE);
  await expect.poll(async () => (await doc(page))!.pages[1]!.nodes.length, { timeout: 15_000 }).toBeGreaterThan(0);
  const pages = (await doc(page))!.pages;
  expect(pages[0]).toEqual(firstPage);
});

test('⌘V of D2 opens the code panel and draws; plain text says why not', async ({ page }) => {
  await openCanvas(page);
  await paste(page, 'Pay -> Ship');
  await expect(page.getByRole('textbox', { name: 'D2 diagram source' })).toBeVisible();
  await expect.poll(async () => (await doc(page))!.pages[0]!.nodes.length, { timeout: 15_000 }).toBe(2);
  await paste(page, 'Remember to add the fraud check');
  await expect(page.getByText(/open Diagram as code/)).toBeVisible();
});
