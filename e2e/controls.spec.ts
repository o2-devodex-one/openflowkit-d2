// Headed @gate: contracts every toolbar control keeps.
import { expect, test, type Page } from './test';
import { emptyPoint, openCanvas } from './helpers';

interface Control {
  readonly toolbar: string;
  readonly name: string;
  readonly popup: string | null;
  readonly text: string;
  readonly disabled: boolean;
}

const controls = (page: Page): Promise<Control[]> => page.evaluate(() =>
  [...document.querySelectorAll<HTMLButtonElement>('[role="toolbar"] button')]
    .filter((el) => el.getClientRects().length > 0)
    .map((el) => ({
      toolbar: el.closest('[role="toolbar"]')?.getAttribute('aria-label') ?? '',
      name: el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '',
      popup: el.getAttribute('aria-haspopup'),
      text: el.textContent?.trim() ?? '',
      disabled: el.disabled,
    })));

const button = (page: Page, { toolbar, name }: Control) =>
  page.getByRole('toolbar', { name: toolbar, exact: true }).getByRole('button', { name, exact: true });

test.beforeEach(async ({ page }) => {
  await openCanvas(page);
});

test('every popover trigger opens, and closes on a second click, Escape and an outside click @gate', async ({ page }) => {
  const triggers = (await controls(page)).filter(({ popup }) => popup);
  expect(triggers.length, 'discovery found the triggers').toBeGreaterThanOrEqual(7);
  for (const control of triggers) {
    const { name } = control;
    const trigger = button(page, control);
    await trigger.click();
    await expect(trigger, `${name}: click opens`).toHaveAttribute('aria-expanded', 'true');
    await trigger.click();
    await expect(trigger, `${name}: second click closes`).toHaveAttribute('aria-expanded', 'false');

    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(trigger, `${name}: Escape closes`).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger, `${name}: Escape returns focus`).toBeFocused();

    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const away = await emptyPoint(page, 640, 360);
    await page.mouse.click(away.x, away.y);
    await expect(trigger, `${name}: outside click closes`).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('v');
  }
});

async function pressEvery(page: Page, floor: number, only?: string): Promise<void> {
  const all = (await controls(page)).filter(({ disabled, toolbar }) => !disabled && (only === undefined || toolbar === only));
  expect(all.length, 'discovery found the toolbars').toBeGreaterThanOrEqual(floor);
  const layers = page.locator('.ofk-popover:not([data-passive]), [role="dialog"][aria-modal="true"]');
  for (const control of all) {
    const { name } = control;
    const target = button(page, control);
    const pressed = await target.getAttribute('aria-pressed');
    await target.click();
    for (let i = 0; i < 3 && (await layers.count()); i++) await page.keyboard.press('Escape');
    await expect(layers, `${name}: Escape leaves no layer open`).toHaveCount(0);
    if (pressed !== null && (await target.getAttribute('aria-pressed')) !== pressed) await target.click();
    await page.keyboard.press('v');
  }
}

test('every toolbar button presses without an error and Escape backs out of it @gate', async ({ page }) => {
  await pressEvery(page, 14);
});

async function tooltipEvery(page: Page, floor: number, only?: string): Promise<void> {
  const iconOnly = (await controls(page)).filter(({ text, toolbar }) => !text && (only === undefined || toolbar === only));
  expect(iconOnly.length, 'discovery found icon buttons').toBeGreaterThanOrEqual(floor);
  await expect(page.locator('.ofk-tooltip-anchor [title]'), 'custom tooltips own every visible hint').toHaveCount(0);
  const tip = page.getByRole('tooltip');
  for (const control of iconOnly) {
    const { name } = control;
    await button(page, control).hover();
    await expect(tip, `${name}: tooltip`).toBeVisible();
    await expect(tip, `${name}: tooltip text`).not.toHaveText('');
    await expect(button(page, control), `${name}: no native title`).not.toHaveAttribute('title');
  }
}

test('every icon-only toolbar button names itself in a tooltip @gate', async ({ page }) => {
  await tooltipEvery(page, 11);
});
