import { expect, test } from "@playwright/test";
import { privatePlaceMentions } from "../helpers/private-places";

/**
 * Finitions de lancement (02/12/2026) : textes juridiques publics sans annotation de travail,
 * identité de l'éditeur, logo BETA, langues de l'interface, AdSense préparé.
 */
const DOCS = ["notice", "terms", "employer-terms", "privacy", "cookies", "applications"];
const DRAFT = /\[\s*À\s+(COMPLÉTER|VALIDER|CONFIRMER)|projet de document|à faire valider|validé juridiquement|draft document|legally validated|\{\{/i;

for (const locale of ["fr", "en"]) {
  test(`legal pages (${locale}): no draft banner or working note, dated, readable on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    for (const doc of DOCS) {
      await page.goto(`/${locale}/legal/${doc}`);
      const article = page.locator("article");
      await expect(article.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("main")).not.toContainText(DRAFT);
      await expect(article).toContainText(locale === "fr" ? "Dernière mise à jour : 2 décembre 2026" : "Last updated: 2 December 2026");
      // No horizontal page scroll on a 360 px screen (wide tables scroll inside their own frame).
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${locale}/${doc}`).toBeLessThanOrEqual(0);
    }
  });
}

test("legal notice: Tamurt Services LLC with its Albuquerque mailing address, Iglao as host, no private address", async ({ page }) => {
  await page.goto("/fr/legal/notice");
  const main = page.locator("main");
  await expect(main).toContainText("Tamurt Services LLC");
  await expect(main).toContainText("500 4th St NW, Suite 102 #1994");
  await expect(main).toContainText("Albuquerque, NM 87102");
  await expect(main).toContainText("Iglao, service exploité par ATM");
  await expect(main).toContainText("F85 Quartier Le Pont, 07580 Saint-Pons, France");
  // Official contact address of Tamurt Jobs, also reachable from the footer of every page.
  await expect(main).toContainText("kabylesolidepro@gmail.com");
  await expect(page.locator("footer").getByRole("link", { name: "Nous contacter" })).toHaveAttribute("href", "mailto:kabylesolidepro@gmail.com");
  await expect(main).not.toContainText(/SS-4/i);
  expect(privatePlaceMentions(await main.innerText())).toBe(0);
  // Internal links of the legal pages lead to existing pages.
  for (const href of await main.locator('a[href^="/fr/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) {
    const res = await page.request.get(href.replace(/#.*$/, ""));
    expect(res.status(), href).toBe(200);
  }
});

test("logo: the yellow BETA mention under Jobs, from a single drawing, in the header and the footer, light and dark", async ({ page, request }) => {
  for (const file of ["wordmark.svg", "wordmark-sombre.svg"]) {
    const svg = await (await request.get(`/brand/${file}`)).text();
    expect(svg).toContain("<title>Tamurt Jobs BETA</title>");
    expect(svg).toMatch(/<path id="beta" fill="#(EAB308|F6C445)" d="M/);
    expect(svg).not.toMatch(/BÊTA|Bêta/);
  }
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/fr");
    const header = page.locator("header").getByRole("img", { name: "Tamurt Jobs BETA" }).first();
    await expect(header).toBeVisible();
    const box = (await header.boundingBox())!;
    // TAMURT and Jobs keep their size: the drawing is 225/207 taller than before (28 or 32 px).
    expect(Math.round(box.height)).toBe(width < 380 ? 30 : 35);
    await expect(page.locator("footer").getByRole("img", { name: "Tamurt Jobs BETA" })).toBeVisible();
  }
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/fr");
  await expect(page.locator("header img[src='/brand/wordmark-sombre.svg']")).toBeVisible();
});

test("interface languages: German, Italian, Portuguese and Belgian Dutch, legal texts in English with a notice", async ({ page }) => {
  const cases = [
    { locale: "de", lang: "de", search: "Job finden" },
    { locale: "it", lang: "it", search: "Trova lavoro" },
    { locale: "pt", lang: "pt-PT", search: "Encontrar emprego" },
    { locale: "nl", lang: "nl-BE", search: "Werk zoeken" },
  ];
  for (const c of cases) {
    await page.goto(`/${c.locale}/jobs`);
    await expect(page.locator("html")).toHaveAttribute("lang", c.lang);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(c.search);
    await page.goto(`/${c.locale}/legal/privacy`);
    await expect(page.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
  }
  // The menu lists the ten languages under their public names.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/fr");
  await page.getByRole("button", { name: /Changer de langue/ }).click();
  for (const name of ["Français", "English", "Español", "Deutsch", "Italiano", "Português", "Nederlands (België)", "العربية", "Tamazight", "ⵜⴰⵎⴰⵣⵉⵖⵜ"]) {
    await expect(page.getByRole("menuitem", { name, exact: true })).toBeVisible();
  }
});

test("AdSense prepared: ads.txt and ownership tag for ca-pub-4180830143130482, no Google code in placeholder mode", async ({ page, request }) => {
  const adsTxt = await request.get("/ads.txt");
  expect(adsTxt.status()).toBe(200);
  expect(await adsTxt.text()).toBe("google.com, pub-4180830143130482, DIRECT, f08c47fec0942fa0\n");
  const googleRequests: string[] = [];
  page.on("request", (r) => {
    if (/googlesyndication|doubleclick|adtrafficquality/.test(r.url())) googleRequests.push(r.url());
  });
  await page.goto("/fr");
  await expect(page.locator('meta[name="google-adsense-account"]')).toHaveAttribute("content", "ca-pub-4180830143130482");
  await page.waitForLoadState("networkidle");
  expect(googleRequests).toEqual([]);
});
