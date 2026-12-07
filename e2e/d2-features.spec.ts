import { expect, test } from './test';
import { clickNode, drawShape, openCanvas, state } from './helpers';

test('left toolbar exposes only D2 tools and right panel shows only Diagram as code with live sync @gate', async ({ page }) => {
  await openCanvas(page);
  const create = page.getByRole('toolbar', { name: 'Create', exact: true });
  for (const label of ['Shapes', 'Connector', 'Text & Code', 'Icons', 'D2 Objects']) {
    await expect(create.getByRole('button', { name: label, exact: true })).toBeVisible();
  }
  for (const removed of ['Emoji', 'Chart', 'Frame', 'Pen', 'Highlighter', 'Eraser', 'Comment']) {
    await expect(create.getByRole('button', { name: new RegExp(removed, 'i') })).toHaveCount(0);
  }

  const workspace = page.getByRole('toolbar', { name: 'Workspace', exact: true });
  await expect(workspace.getByRole('button', { name: 'Architecture model' })).toHaveCount(0);
  await expect(workspace.getByRole('button', { name: 'AI assistant' })).toHaveCount(0);

  await workspace.getByRole('button', { name: 'Diagram as code', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Diagram as code' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('button', { name: /Generate diagram/i })).toHaveCount(0);

  const source = panel.getByRole('textbox', { name: 'D2 diagram source' });
  await source.fill('gateway -> auth: verify\nauth.shape: hexagon');
  await expect.poll(async () => (await state(page)).nodes.length, { timeout: 15_000 }).toBe(2);

  // Canvas-to-code sync: add another shape on canvas and verify D2 source updates.
  await page.getByTestId('v2-canvas').focus();
  await drawShape(page, 'r', 320, 480);
  await expect.poll(async () => (await state(page)).nodes.length, { timeout: 10_000 }).toBe(3);
  await expect(source).toHaveValue(/gateway -> auth/);
});

test('inserts D2 special objects and edits them via context-sensitive toolboxes @gate', async ({ page }) => {
  await openCanvas(page);
  const workspace = page.getByRole('toolbar', { name: 'Workspace', exact: true });
  await workspace.getByRole('button', { name: 'Diagram as code', exact: true }).click();
  const source = page.getByRole('textbox', { name: 'D2 diagram source' });

  const create = page.getByRole('toolbar', { name: 'Create', exact: true });
  const bar = page.locator('[data-context-bar]');

  // 1. SQL Table
  await create.getByRole('button', { name: 'D2 Objects', exact: true }).click();
  await page.getByRole('option', { name: 'SQL Table', exact: true }).click();
  await bar.getByRole('button', { name: 'SQL Table', exact: true }).click();
  const sqlDialog = page.getByRole('dialog', { name: 'SQL Table', exact: true });
  await sqlDialog.getByRole('textbox', { name: 'Table name' }).fill('orders');
  await sqlDialog.getByRole('button', { name: 'Add column' }).click();
  await expect(source).toHaveValue(/shape: sql_table/);
  await expect(source).toHaveValue(/orders/);
  await page.keyboard.press('Escape');

  // 2. UML Class
  await create.getByRole('button', { name: 'D2 Objects', exact: true }).click();
  await page.getByRole('option', { name: 'UML Class', exact: true }).click();
  await bar.getByRole('button', { name: 'UML Class', exact: true }).click();
  const classDialog = page.getByRole('dialog', { name: 'UML Class', exact: true });
  await classDialog.getByRole('textbox', { name: 'Class name' }).fill('OrderService');
  await classDialog.getByRole('button', { name: 'Add field' }).click();
  await expect(source).toHaveValue(/shape: class/);
  await expect(source).toHaveValue(/OrderService/);
  await page.keyboard.press('Escape');

  // 3. Sequence Diagram
  await create.getByRole('button', { name: 'D2 Objects', exact: true }).click();
  await page.getByRole('option', { name: 'Sequence Diagram', exact: true }).click();
  await expect(bar.getByRole('button', { name: 'Sequence', exact: true })).toBeVisible();
  await expect(source).toHaveValue(/shape: sequence_diagram/);

  // 4. Grid Diagram
  await create.getByRole('button', { name: 'D2 Objects', exact: true }).click();
  await page.getByRole('option', { name: 'Grid Diagram', exact: true }).click();
  await bar.getByRole('button', { name: 'Grid', exact: true }).click();
  await page.getByRole('dialog', { name: 'Grid', exact: true }).getByRole('button', { name: 'Add cell' }).click();
  await expect(source).toHaveValue(/grid-rows/);
});

test('shapes support Markdown notes and 3-state Page links without breaking D2 output @gate', async ({ page }) => {
  await openCanvas(page);
  await page.getByRole('toolbar', { name: 'Workspace', exact: true }).getByRole('button', { name: 'Diagram as code', exact: true }).click();
  const source = page.getByRole('textbox', { name: 'D2 diagram source' });

  await page.getByTestId('v2-canvas').focus();
  const nodeId = await drawShape(page, 'r', 360, 320);
  await clickNode(page, nodeId);
  const bar = page.locator('[data-context-bar]');

  // Markdown note: add -> view -> edit -> delete; never appears in D2 code.
  await bar.getByRole('button', { name: 'Note', exact: true }).click();
  await page.getByRole('textbox', { name: 'Markdown note' }).fill('# Service Note\n- Uses **D2** metadata');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('heading', { name: 'Service Note' })).toBeVisible();
  await expect(source).not.toHaveValue(/Service Note/);

  await page.getByRole('radio', { name: 'Edit', exact: true }).click();
  await page.getByRole('textbox', { name: 'Markdown note' }).fill('# Updated Note');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('heading', { name: 'Updated Note' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Note (active)' }).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('textbox', { name: 'Markdown note' })).toBeVisible();
  await page.keyboard.press('Escape');

  // 3-state Page link: create & link -> Go to Page -> remove link.
  await bar.getByRole('button', { name: 'Page link', exact: true }).click();
  await page.getByRole('button', { name: 'Create & link page' }).click();
  await expect(page.getByRole('button', { name: /Go to Page/ })).toBeVisible();
  await page.getByRole('button', { name: /Go to Page/ }).click();
  await expect(page.getByRole('button', { name: /Pages \(current: Linked page \(2\)\)/ })).toBeVisible();

  // Switch back to Page 1, reselect shape, and remove the page link.
  await page.getByRole('button', { name: /^Pages/ }).click();
  await page.getByRole('button', { name: 'Page 1', exact: true }).click();
  await page.keyboard.press('Escape');
  await clickNode(page, nodeId);
  await bar.getByRole('button', { name: /Page link/ }).click();
  await page.getByRole('button', { name: 'Remove link' }).click();
  await expect(page.getByRole('button', { name: 'Create & link page' })).toBeVisible();
});
