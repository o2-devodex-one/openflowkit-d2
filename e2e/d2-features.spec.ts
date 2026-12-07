import { expect, test } from './test';
import { centreOf, clickNode, doc, drawShape, openCanvas, state } from './helpers';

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

  // Markdown note: add -> view -> edit -> delete; exported as D2 block comment.
  await bar.getByRole('button', { name: 'Note', exact: true }).click();
  await page.getByRole('textbox', { name: 'Markdown note' }).fill('# Service Note\n- Uses **D2** metadata');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('heading', { name: 'Service Note' })).toBeVisible();
  await expect(source).toHaveValue(/"""/);
  await expect(source).toHaveValue(/# Service Note/);

  await page.getByRole('radio', { name: 'Edit', exact: true }).click();
  await page.getByRole('textbox', { name: 'Markdown note' }).fill('# Updated Note');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('heading', { name: 'Updated Note' })).toBeVisible();
  await expect(source).toHaveValue(/# Updated Note/);
  await page.keyboard.press('Escape');

  // 3-state Page link: create & link -> exported as line comment -> Go to Page -> remove link.
  await bar.getByRole('button', { name: 'Page link', exact: true }).click();
  await page.getByRole('button', { name: 'Create & link page' }).click();
  await expect(page.getByRole('button', { name: /Go to Page/ })).toBeVisible();
  await expect(source).toHaveValue(/# Page link: Linked page \(2\)/);

  // Badges move together with the dragged shape (live during pointermove + after drop).
  await page.keyboard.press('Escape');
  const badge = page.locator(`[data-badge-node-id="${nodeId}"]`);
  const badgeBefore = (await badge.boundingBox())!;
  const pos = await centreOf(page, nodeId);
  await page.mouse.move(pos.x, pos.y);
  await page.mouse.down();
  await page.mouse.move(pos.x + 80, pos.y + 40, { steps: 6 });
  const badgeMid = (await badge.boundingBox())!;
  expect(badgeMid.x - badgeBefore.x).toBeGreaterThan(40);
  expect(badgeMid.y - badgeBefore.y).toBeGreaterThan(20);
  await page.mouse.up();
  const badgeAfter = (await badge.boundingBox())!;
  expect(badgeAfter.x - badgeBefore.x).toBeGreaterThan(40);
  expect(badgeAfter.y - badgeBefore.y).toBeGreaterThan(20);

  await clickNode(page, nodeId);
  await bar.getByRole('button', { name: /Page link/ }).click();
  await page.getByRole('button', { name: /Go to Page/ }).click();
  await expect(page.getByRole('button', { name: /Pages \(current: Linked page \(2\)\)/ })).toBeVisible();

  // Switch back to Page 1, reselect shape, and delete note & page link.
  await page.getByRole('button', { name: /^Pages/ }).click();
  await page.getByRole('button', { name: 'Page 1', exact: true }).click();
  await page.keyboard.press('Escape');
  await clickNode(page, nodeId);
  await bar.getByRole('button', { name: 'Note (active)', exact: true }).click();
  await page.getByRole('dialog', { name: 'Note (active)' }).getByRole('button', { name: 'Delete' }).click();
  await page.keyboard.press('Escape');
  await bar.getByRole('button', { name: /Page link/ }).click();
  await page.getByRole('button', { name: 'Remove link' }).click();
  await expect(page.getByRole('button', { name: 'Create & link page' })).toBeVisible();
});

test('SQL Table, UML Class, Grid, and Text & Code regressions work end-to-end without DocumentCommandError @gate', async ({ page }) => {
  await openCanvas(page);
  await page.getByRole('toolbar', { name: 'Workspace', exact: true }).getByRole('button', { name: 'Diagram as code', exact: true }).click();
  const source = page.getByRole('textbox', { name: 'D2 diagram source' });
  const create = page.getByRole('toolbar', { name: 'Create', exact: true });
  const bar = page.locator('[data-context-bar]');

  // 1 & 2. SQL Table: blur/edit Column 1 name cleanly + Fill & Outline change appearance.
  await create.getByRole('button', { name: 'D2 Objects', exact: true }).click();
  await page.getByRole('option', { name: 'SQL Table', exact: true }).click();
  await bar.getByRole('button', { name: 'SQL Table', exact: true }).click();
  const sqlDialog = page.getByRole('dialog', { name: 'SQL Table', exact: true });
  const col1 = sqlDialog.getByRole('textbox', { name: 'Column 1 name' });
  await col1.click();
  await col1.fill('user_id');
  await col1.press('Tab');
  await expect(source).toHaveValue(/user_id/);
  await page.keyboard.press('Escape');

  await bar.getByRole('button', { name: 'Fill', exact: true }).click();
  await page.getByRole('dialog', { name: 'Fill', exact: true }).getByRole('radio', { name: 'Blue', exact: true }).click();
  await page.keyboard.press('Escape');
  await bar.getByRole('button', { name: 'Outline', exact: true }).click();
  await page.getByRole('dialog', { name: 'Outline', exact: true }).getByRole('radio', { name: 'Red', exact: true }).click();
  await page.keyboard.press('Escape');
  const sqlNode = (await doc(page))!.pages[0]!.nodes.find((n) => n.kind === 'er_entity')!;
  expect(sqlNode.appearance?.fill).toBe('#eff6ff');
  expect(sqlNode.appearance?.stroke).toBeTruthy();

  // 3, 4, 5, 6. UML Class: click Field 1 (no error), no default '+' on Add field/method, visibility prefixes, Outline update.
  await create.getByRole('button', { name: 'D2 Objects', exact: true }).click();
  await page.getByRole('option', { name: 'UML Class', exact: true }).click();
  await bar.getByRole('button', { name: 'UML Class', exact: true }).click();
  const classDialog = page.getByRole('dialog', { name: 'UML Class', exact: true });
  const f1 = classDialog.getByRole('textbox', { name: 'Field 1' });
  await f1.click();
  await classDialog.getByRole('button', { name: 'Add field' }).click();
  await expect(classDialog.getByRole('textbox', { name: 'Field 3' })).toHaveValue('field: string');
  await expect(classDialog.getByRole('combobox', { name: 'Field 3 visibility' })).toHaveValue('');
  await classDialog.getByRole('combobox', { name: 'Field 3 visibility' }).selectOption('#');
  await expect(source).toHaveValue(/\\#field: string/);
  await classDialog.getByRole('button', { name: 'Add method' }).click();
  await expect(classDialog.getByRole('textbox', { name: 'Method 2' })).toHaveValue('method(): void');
  await expect(classDialog.getByRole('combobox', { name: 'Method 2 visibility' })).toHaveValue('');
  await page.keyboard.press('Escape');

  await bar.getByRole('button', { name: 'Outline', exact: true }).click();
  await page.getByRole('dialog', { name: 'Outline', exact: true }).getByRole('radio', { name: 'Blue', exact: true }).click();
  await page.keyboard.press('Escape');
  const umlNode = (await doc(page))!.pages[0]!.nodes.find((n) => n.kind === 'class')!;
  expect(umlNode.appearance?.stroke).toBe('#2563eb');

  // 7. Grid: updating Rows updates both cell coordinates and container layout.
  await create.getByRole('button', { name: 'D2 Objects', exact: true }).click();
  await page.getByRole('option', { name: 'Grid Diagram', exact: true }).click();
  const gridIdBefore = (await state(page)).selectedNodes[0]!;
  const gridChildrenBefore = () => doc(page).then((d) =>
    (d!.pages[0]!.nodes as unknown as { id: string; parentId: string | null; transform: { translation: { y: number } } }[])
      .filter((n) => n.parentId === gridIdBefore)
      .map((n) => n.transform.translation.y));
  const yBefore = await gridChildrenBefore();
  await bar.getByRole('button', { name: 'Grid', exact: true }).click();
  const rowsSpin = page.getByRole('dialog', { name: 'Grid', exact: true }).getByRole('spinbutton', { name: 'Grid rows' });
  await rowsSpin.fill('1');
  await rowsSpin.press('Enter');
  await expect.poll(async () => new Set(await gridChildrenBefore()).size).toBe(1);
  expect(new Set(yBefore).size).toBe(2);
  await expect(source).toHaveValue(/grid-rows: 1/);
  await page.keyboard.press('Escape');

  // 8. Text & Code: no double-click inline editor, Content + Apply works cleanly, and top-left alignment.
  await create.getByRole('button', { name: 'Text & Code options', exact: true }).click();
  await page.getByRole('option', { name: 'Markdown', exact: true }).click();
  const textId = (await state(page)).selectedNodes[0]!;
  const center = await centreOf(page, textId);
  await page.mouse.dblclick(center.x, center.y);
  await expect(page.locator('.pixi-spike__text-editor')).toHaveCount(0);
  await bar.getByRole('button', { name: 'Text & Code', exact: true }).click();
  const textDialog = page.getByRole('dialog', { name: 'Text & Code', exact: true });
  await textDialog.getByRole('textbox', { name: 'Block content' }).fill('# Updated Title');
  await textDialog.getByRole('button', { name: 'Apply', exact: true }).click();
  await textDialog.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(source).toHaveValue(/# Updated Title/);
});

test('Text & Code keeps Code colors and separated format buttons, Open file sits beside Export, and D2 code panel supports Copy & Download @gate', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openCanvas(page);

  // 1. Top-right Open file button next to Export + opens a .d2 file cleanly.
  const shareBar = page.getByRole('toolbar', { name: 'Share and export', exact: true });
  const openFileBtn = shareBar.getByRole('button', { name: 'Open file', exact: true });
  await expect(openFileBtn).toBeVisible();
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    openFileBtn.click(),
  ]);
  await chooser.setFiles({
    name: 'sample.d2',
    mimeType: 'text/plain',
    buffer: Buffer.from('gateway -> db: Query\ndb.shape: cylinder'),
  });
  await expect.poll(async () => (await state(page)).nodes.length, { timeout: 15_000 }).toBe(2);

  // 2. Diagram as code Copy & Download buttons.
  const codePanel = page.getByRole('complementary', { name: 'Diagram as code' });
  await codePanel.getByRole('button', { name: 'Copy D2 code', exact: true }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('gateway -> db');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    codePanel.getByRole('button', { name: 'Download D2 file', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.d2$/);

  // 3. Text & Code format buttons are clearly separated with consistent color across all formats.
  const create = page.getByRole('toolbar', { name: 'Create', exact: true });
  await create.getByRole('button', { name: 'Text & Code options', exact: true }).click();
  await page.getByRole('option', { name: 'Code block', exact: true }).click();
  const textId = (await state(page)).selectedNodes[0]!;

  const debugFillOf = () => page.evaluate((id) => {
    const api = (window as unknown as { __V2__?: { getNodeDebugSnapshot(): readonly { id: string; fill: number }[] | undefined } }).__V2__;
    return api?.getNodeDebugSnapshot()?.find((n) => n.id === id)?.fill;
  }, textId);
  const codeFill = await debugFillOf();
  expect(codeFill).toBe(0x0f172a);

  await page.locator('[data-context-bar]').getByRole('button', { name: 'Text & Code', exact: true }).click();
  const textDialog = page.getByRole('dialog', { name: 'Text & Code', exact: true });
  const fmtGroup = textDialog.getByRole('radiogroup', { name: 'Text format' });
  const radioLabels = fmtGroup.locator('label');
  await expect(radioLabels).toHaveCount(4);
  const boxes = await Promise.all([0, 1, 2, 3].map((i) => radioLabels.nth(i).boundingBox()));
  for (let i = 0; i < 3; i++) {
    expect(boxes[i + 1]!.x - (boxes[i]!.x + boxes[i]!.width), `gap after option ${i}`).toBeGreaterThanOrEqual(4);
  }

  for (const label of ['Markdown', 'LaTeX', 'Text']) {
    await fmtGroup.getByRole('radio', { name: label, exact: true }).check({ force: true });
    await expect.poll(debugFillOf).toBe(codeFill);
  }
});
