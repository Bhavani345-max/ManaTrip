import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  baseURL: process.env.TEST_BASE_URL || "http://127.0.0.1:3001",
});
test("public demo keeps sample edits in memory and exports only the preview", async ({
  page,
}) => {
  const api: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/trips")) api.push(r.url());
  });
  await page.goto("/login");
  await page.getByRole("link", { name: "Try the interactive demo" }).click();
  await expect(page.getByText("Goa getaway")).toBeVisible();
  await page.getByRole("button", { name: "Food", exact: false }).click();
  await expect(page.locator(".bars>div")).toHaveCount(2);
  await page.getByRole("button", { name: "Expenses", exact: true }).click();
  await page.getByLabel("Expense name").fill("Sunset cruise");
  await page.getByLabel("Amount").fill("130.50");
  await page.getByRole("button", { name: "Add expense" }).click();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator("article")).toContainText("₹18,130.50");
  await page.locator("summary").click();
  const href = await page
    .getByRole("link", { name: "Open WhatsApp" })
    .getAttribute("href");
  const summary = new URL(href!).searchParams.get("text");
  expect(summary).toContain("₹18,130.50");
  expect(summary).not.toContain("Sunset cruise");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Excel" }).click();
  expect(await (await download).failure()).toBeNull();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(page.locator(".totals")).toContainText("₹18,000");
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(360);
  expect(api).toEqual([]);
});
test("private workspace routes redirect guests", async ({ page }) => {
  for (const path of ["/new", "/analytics", "/reports", "/trips", "/explore"]) {
    await page.goto(path);
    expect(new URL(page.url()).pathname).toBe("/login");
    expect(new URL(page.url()).searchParams.get("next")).toBe(path);
  }
});
