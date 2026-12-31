import { expect, neck, tab, test } from './fixtures';
import type { Page } from '@playwright/test';

/** How many of the notes drawn on the neck are wholly inside the part of it on screen. */
const notes = (page: Page) =>
  neck(page).evaluate((svg) => {
    const view = svg.parentElement!.getBoundingClientRect();
    const boxes = [...svg.querySelectorAll('.dot:not(.ghost) circle:first-of-type')].map((c) => c.getBoundingClientRect());
    return { all: boxes.length, seen: boxes.filter((b) => b.left >= view.left - 1 && b.right <= view.right + 1).length };
  });
const allSeen = async (page: Page) => {
  await expect.poll(async () => { const n = await notes(page); return n.all > 0 && n.seen === n.all; }).toBe(true);
};
const scrolled = (page: Page) => neck(page).evaluate((svg) => svg.parentElement!.scrollLeft);

test.beforeEach(async ({ app }) => {
  await app.setViewportSize({ width: 390, height: 844 });
  await app.reload();
});

for (const hand of ['right', 'left']) {
  test(`on a phone the neck follows the position and the voicing, ${hand}-handed`, async ({ app }) => {
    if (hand === 'left') await app.getByRole('checkbox', { name: 'Left-handed neck' }).check();
    await allSeen(app);
    const up = app.getByRole('button', { name: 'higher frets' });
    for (let i = 0; i < 12; i++) {
      await up.click();
      await allSeen(app);
    }
    await tab(app, 'chord').click();
    await allSeen(app);
    // One more than there are shapes, so back to the first or staying at the last.
    for (let i = 0; i < 9; i++) {
      await app.getByRole('button', { name: 'Next', exact: true }).click();
      await allSeen(app);
    }
  });
}

test('on a phone every question of "Name the note" is in view', async ({ app }) => {
  await tab(app, 'practice').click();
  await app.getByRole('button', { name: '0–24' }).click();
  const answer = app.getByRole('group', { name: 'Your answer' }).getByRole('button').first();
  const next = app.getByRole('button', { name: 'Next', exact: true });
  const message = app.getByRole('status').filter({ hasText: /^Which note/ });
  for (let i = 0; i < 8; i++) {
    await expect(message).toBeVisible();
    await allSeen(app);
    await answer.click();
    // A right answer goes on by itself.
    await expect(message).toBeHidden();
    if (await next.isVisible()) await next.click();
  }
});

test('on a phone the neck stays where the player scrolled it, until the shape changes', async ({ app }) => {
  const scrollTo = (left: number) => neck(app).evaluate((svg, left) => { svg.parentElement!.scrollLeft = left; }, left);
  await scrollTo(600);
  await app.getByRole('button', { name: 'degrees', exact: true }).click();
  await expect(app.getByRole('button', { name: 'degrees', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await scrolled(app)).toBe(600);
  await app.getByRole('button', { name: 'higher frets' }).click();
  await allSeen(app);
  // Notes all along the neck, in Progression: another chord moves nothing.
  await tab(app, 'progression').click();
  await scrollTo(300);
  await app.getByRole('button', { name: /^V7 G7/ }).click();
  await expect(app.getByRole('button', { name: 'Play G7', exact: true })).toBeVisible();
  expect(await scrolled(app)).toBe(300);
  // Identify: the neck does not move from under the pointer.
  await tab(app, 'identify').click();
  await scrollTo(200);
  await app.getByLabel('String 1 fret', { exact: true }).selectOption('12');
  await expect(app.getByRole('heading', { name: 'x-3-2-0-1-12' })).toBeVisible();
  expect(await scrolled(app)).toBe(200);
});

test('every label of an open string stands out from its dot, in light and dark theme', async ({ app }) => {
  await tab(app, 'progression').click();
  for (const colorScheme of ['light', 'dark'] as const) {
    await app.emulateMedia({ colorScheme });
    const contrasts = await neck(app).evaluate((svg) => {
      const light = (color: string) => {
        const [r, g, b] = color.match(/[\d.]+/g)!.slice(0, 3).map((v) => {
          const c = Number(v) / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return [...svg.querySelectorAll('.dot[aria-label*="open string"]')].map((d) => {
        const [a, b] = ['text', 'circle'].map((t) => light(getComputedStyle(d.querySelector(t)!).fill)).sort((p, q) => q - p);
        return { faded: d.classList.contains('faded'), contrast: (a + 0.05) / (b + 0.05) };
      });
    });
    expect(contrasts.some((c) => c.faded)).toBe(true);
    for (const { contrast } of contrasts) expect(contrast, colorScheme).toBeGreaterThan(4.5);
  }
});
