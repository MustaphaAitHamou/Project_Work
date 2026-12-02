import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectAccessible(page: Page, label: string) {
  await page.waitForLoadState("networkidle");
  const options = { page } as unknown as ConstructorParameters<typeof AxeBuilder>[0];
  const { violations } = await new AxeBuilder(options).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`), label).toEqual([]);
}

test("Tamazight in Latin script: translated interface, left to right", async ({ page }) => {
  await page.goto("/kab");
  await expect(page.locator("html")).toHaveAttribute("lang", "kab");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tazmert d tamezwarut.");
  await expect(page.getByRole("link", { name: "Nadi axeddim" }).first()).toBeVisible();
  // Legal texts stay in French, with a notice in the language of the page.
  await page.goto("/kab/legal/privacy");
  await expect(page.getByText("Arrat-a ur yelli ara yakan s tutlayt-nwen.", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Politique de confidentialité" })).toBeVisible();
});

test("Tamazight in Tifinagh: same interface transcribed, dates in Tifinagh, accessible", async ({ page }) => {
  await page.goto("/kab-tfng");
  await expect(page.locator("html")).toHaveAttribute("lang", "kab-tfng");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ⵜⴰⵣⵎⴻⵔⵜ ⴷ ⵜⴰⵎⴻⵣⵡⴰⵔⵓⵜ.");
  // Brand and acronyms stay in Latin script.
  await expect(page.getByText("Tamurt Jobs").first()).toBeVisible();
  await expectAccessible(page, "/kab-tfng");
});

test("the language menu offers both scripts under public names and keeps the page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/fr/jobs");
  await page.getByRole("button", { name: /Changer de langue/ }).click();
  await expect(page.getByRole("menuitem", { name: "Tamazight — tifinagh" })).toBeVisible();
  await page.getByRole("menuitem", { name: "Tamazight — latin" }).click();
  await expect(page).toHaveURL(/\/kab\/jobs/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nadi axeddim");
  // The button shows the public name, never the technical code.
  const button = page.getByRole("button", { name: /Tamazight — latin/ });
  await expect(button).toBeVisible();
  await expect(page.locator("header")).not.toContainText(/\bKAB\b/i);
  // Small screens: the yaz, still no technical code.
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.locator("header")).not.toContainText(/\bKAB\b/i);
  await expect(page.getByRole("button", { name: /ⵣ/ })).toBeVisible();
});
