import type { Locator, Page } from "@playwright/test";

export const card = (page: Page, name: string) =>
  page.getByTestId("deal-card").filter({ hasText: name });
export const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
export const columnNames = async (page: Page, stage: string) =>
  (await column(page, stage).getByTestId("deal-card").locator("a").allInnerTexts()).map((t) =>
    t.trim(),
  );

/** Drag a card with the mouse and drop it just above or just below the target card. */
export async function dragTo(
  page: Page,
  source: Locator,
  target: Locator,
  where: "above" | "below" = "above",
) {
  const a = (await source.boundingBox())!;
  const b0 = (await target.boundingBox())!;
  const aim = (b: { x: number; y: number; width: number; height: number }) => ({
    x: b.x + b.width / 2,
    y: where === "above" ? b.y + 4 : b.y + b.height - 4,
  });
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 4 });
  const first = aim(b0);
  await page.mouse.move(first.x, first.y, { steps: 20 });
  // The board scrolls sideways when a card nears its edge, so aim again once it has settled.
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(400);
    const b = (await target.boundingBox())!;
    const p = aim(b);
    await page.mouse.move(p.x, p.y, { steps: 3 });
  }
  await page.waitForTimeout(150);
  await page.mouse.up();
}

export async function pipelineTotals(page: Page) {
  return {
    value: (await page.getByTestId("open-value").innerText()).replace(/\s+/g, " "),
    expected: (await page.getByTestId("open-expected").innerText()).replace(/\s+/g, " "),
    count: (await page.getByTestId("open-count").innerText()).trim(),
  };
}

export async function fillDeal(
  page: Page,
  f: { name: string; org: string; value: string; stage?: string },
) {
  await page.getByLabel("Name").fill(f.name);
  await page.getByLabel("Organization").selectOption({ label: f.org });
  if (f.stage) await page.getByLabel("Stage").selectOption({ label: f.stage });
  await page.getByLabel("Value (USD)").fill(f.value);
}
