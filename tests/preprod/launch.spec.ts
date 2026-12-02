import { privatePlaceMentions } from "../helpers/private-places";
import { expect, test } from "./access";

/**
 * Pre-production after a deployment: launch finishing touches of 02/12/2026 as a visitor sees
 * them (legal texts without working notes, publisher identity, BETA logo, languages, AdSense
 * prepared without any request to Google). Read-only: nothing is created or sent.
 */
const DOCS = ["notice", "terms", "employer-terms", "privacy", "cookies", "applications"];
const DRAFT = /\[\s*À\s+(COMPLÉTER|VALIDER|CONFIRMER)|projet de document|à faire valider|validé juridiquement|draft document|legally validated|\{\{/i;

test("legal pages: final texts dated 2 December 2026, publisher's Albuquerque mailing address, no private place", async ({ preprod: page }) => {
  for (const locale of ["fr", "en"]) {
    for (const doc of DOCS) {
      const res = await page.goto(`/${locale}/legal/${doc}`);
      expect(res?.status(), `${locale}/${doc}`).toBe(200);
      const main = page.locator("main");
      await expect(main).not.toContainText(DRAFT);
      await expect(main).toContainText(locale === "fr" ? "Dernière mise à jour : 2 décembre 2026" : "Last updated: 2 December 2026");
      expect(privatePlaceMentions(await main.innerText()), `${locale}/${doc}`).toBe(0);
    }
  }
  await page.goto("/fr/legal/notice");
  const main = page.locator("main");
  await expect(main).toContainText("Tamurt Services LLC");
  await expect(main).toContainText("500 4th St NW, Suite 102 #1994");
  await expect(main).toContainText("Albuquerque, NM 87102");
  await expect(main).toContainText("Iglao, service exploité par ATM");
  await expect(main).not.toContainText(/SS-4/i);
});

test("BETA logo, footer bar centred (48 px red mark), language menu with public names, official contact address", async ({ preprod: page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/fr");
  await expect(page.locator("header").getByRole("img", { name: "Tamurt Jobs BETA" }).first()).toBeVisible();
  await expect(page.locator("footer").getByRole("img", { name: "Tamurt Jobs BETA" })).toBeVisible();
  const mark = await page.locator(".brand-bar").first().evaluate((el) => {
    const s = getComputedStyle(el, "::after");
    const r = el.getBoundingClientRect();
    return { width: s.width, left: r.left, barWidth: r.width, viewport: document.documentElement.clientWidth };
  });
  expect(mark.width).toBe("48px");
  expect(Math.abs(mark.left + mark.barWidth / 2 - mark.viewport / 2)).toBeLessThanOrEqual(1);
  // Checked before opening the language menu: an open menu hides the rest of the page from assistive technologies.
  await expect(page.locator("footer").getByRole("link", { name: "Nous contacter" })).toHaveAttribute("href", "mailto:kabylesolidepro@gmail.com");
  await page.getByRole("button", { name: /Changer de langue/ }).click();
  for (const name of ["Deutsch", "Italiano", "Português", "Nederlands (België)", "Tamazight", "ⵜⴰⵎⴰⵣⵉⵖⵜ"]) {
    await expect(page.getByRole("menuitem", { name, exact: true })).toBeVisible();
  }
  await expect(page.locator("header")).not.toContainText(/\bKAB\b/);
});

test("AdSense prepared: ads.txt and ownership tag, no request to Google", async ({ preprod: page }) => {
  const google: string[] = [];
  page.on("request", (r) => {
    if (/googlesyndication|doubleclick|adtrafficquality/.test(r.url())) google.push(r.url());
  });
  const ads = await page.goto("/ads.txt");
  expect(ads?.status()).toBe(200);
  expect(await ads!.text()).toBe("google.com, pub-4180830143130482, DIRECT, f08c47fec0942fa0\n");
  await page.goto("/fr/jobs");
  await expect(page.locator('meta[name="google-adsense-account"]')).toHaveAttribute("content", "ca-pub-4180830143130482");
  await page.waitForLoadState("networkidle");
  expect(google).toEqual([]);
});
