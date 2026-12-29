import { test, expect } from "@playwright/test";
import { signIn } from "./session";

test.use({
  channel: "chrome",
  baseURL: process.env.TEST_BASE_URL || "http://127.0.0.1:3001",
});

const goa = {
  name: "Goa",
  planned_members: 5,
  start_date: "2027-02-01",
  end_date: "2027-02-05",
  budget_paise: 3000000,
};
test("Goa dashboard, keyboard entry and category budgets", async ({
  page,
}, info) => {
  await signIn(page.request);
  const trip = await (
    await page.request.post("/api/trips", { data: goa })
  ).json();
  await page.goto("/trips/" + trip.id);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const metrics = page.locator("dd");
  const amount = page.getByLabel("Amount (₹)");
  const expense = page.getByLabel("Expense name");
  const transport = page.getByLabel("Transport (₹)");
  const plan = page.locator(".plan").filter({ hasText: "Transport" });
  await expect(metrics).toHaveText(["₹30,000", "₹0", "₹30,000"]);
  await expect(page.getByText("0 of 5 members added")).toHaveCount(1);
  await expect(page.getByText("No expenses yet")).toBeVisible();
  await button("Set category budgets").click();
  await transport.fill("3000.001");
  await expect(button("Save budgets")).toBeDisabled();
  await transport.fill("3000");
  await page.getByLabel("Food (₹)").fill("27001");
  await expect(page.getByText(/Reduce allocations by ₹1 /)).toBeVisible();
  await page.getByLabel("Food (₹)").clear();
  await button("Save budgets").click();
  await expect(plan).toContainText("₹3,000 left");
  await page.setViewportSize({ width: 375, height: 730 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("Add expense").focus();
  await page.keyboard.press("Enter");
  await expect(expense).toBeFocused();
  await expect(expense).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expense.fill("Train tickets");
  await page.keyboard.press("Tab");
  await expect(amount).toBeFocused();
  await expect(amount).toHaveCSS("outline-style", "solid");
  await amount.fill("0");
  await button("Save expense").click();
  await expect(page.locator("#expense").getByRole("alert")).toContainText(
    "positive",
  );
  await amount.fill("1200");
  await page.route(
    "**/expenses",
    (route) => route.fulfill({ status: 503, json: { detail: "Try again" } }),
    { times: 1 },
  );
  await button("Save expense").click();
  await expect(page.locator("#expense").getByRole("alert")).toHaveText(
    "Try again",
  );
  await expect(expense).toHaveValue("Train tickets");
  await expect(amount).toHaveValue("1200");
  await button("Save expense").click();
  await expect(plan).toContainText("₹1,800 left");
  await expect(metrics).toHaveText(["₹30,000", "₹1,200", "₹28,800"]);
  await expense.fill("Taxi");
  await amount.fill("2200");
  await button("Save expense").click();
  await expect(plan).toContainText("₹400 over");
  await page.reload();
  await expect(plan).toContainText("₹400 over");
  await expect(metrics).toHaveText(["₹30,000", "₹3,400", "₹26,600"]);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const theme of ["light", "dark"]) {
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await button("Add expense").focus();
      await page.keyboard.press("Tab");
      await expect(button("Edit budgets")).toBeFocused();
      await expect(button("Edit budgets")).toHaveCSS("outline-style", "solid");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.screenshot({
        path: info.outputPath(theme + width + ".png"),
        fullPage: true,
      });
      await page.getByRole("button", { name: /Toggle light/ }).click();
    }
  }
  await button("Edit budgets").click();
  await transport.fill("3400");
  await button("Save budgets").click();
  await expect(plan).toContainText("At budget");
  await button("Edit Taxi").click();
  await expect(amount).toHaveValue("2200");
  await amount.fill("2100.50");
  await button("Save changes").click();
  await expect(plan).toContainText("₹99.50 left");
  await expect(metrics.last()).toHaveText("₹26,699.50");
  await button("Delete Taxi").click();
  await button("Delete expense").click();
  await expect(plan).toContainText("₹2,200 left");
  await expect(metrics.last()).toHaveText("₹28,800");
  await button("Edit budgets").click();
  await button("Clear all").click();
  await button("Save budgets").click();
  await expect(button("Set category budgets")).toBeVisible();
  await page.reload();
  await expect(plan).toContainText("₹1,200 spent");
  await expect(page.locator("li")).toContainText("Train tickets");
  await expect(metrics.last()).toHaveText("₹28,800");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await button("Add expense").click();
  await expect(expense).toBeFocused();
  await expect(expense).toBeInViewport();
});

test("allocations enforce trip access and whole positive paise", async ({
  page,
  browser,
  baseURL,
}) => {
  await signIn(page.request);
  const trip = await (
    await page.request.post("/api/trips", { data: goa })
  ).json();
  const path = "/api/trips/" + trip.id + "/allocations";
  for (const allocations of [
    { Food: -1 },
    { Food: 0 },
    { Food: 1.5 },
    { Unknown: 1 },
    { Transport: 3000000, Stay: 1 },
  ]) {
    expect(
      (await page.request.put(path, { data: { allocations } })).status(),
    ).toBe(422);
  }
  const other = await browser.newContext({ baseURL });
  try {
    const data = { allocations: { Food: 100 } };
    expect((await other.request.put(path, { data })).status()).toBe(401);
    await signIn(other.request);
    expect((await other.request.put(path, { data })).status()).toBe(403);
  } finally {
    await other.close();
  }
});
