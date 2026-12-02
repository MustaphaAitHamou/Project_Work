import { expect, test, type Page } from "@playwright/test";
import { createCompany, createDraftJob, resetRateLimits } from "../helpers/supabase";

/**
 * Bêta publique avant Stripe live : le site de production, sans clé live, ne propose aucun
 * paiement. Aucun bouton de souscription, une information exacte, aucune impasse.
 *
 * Skipped unless E2E_PRODUCTION_BETA=1, with the server started in production mode and without
 * any Stripe key (APP_ENV is read at run time):
 *   APP_ENV=production STRIPE_SECRET_KEY= npm run start -- --port 3000
 *   E2E_PRODUCTION_BETA=1 E2E_BASE_URL=http://localhost:3000 npx playwright test tests/e2e/production-beta.spec.ts
 */
test.skip(process.env.E2E_PRODUCTION_BETA !== "1", "Start the server with APP_ENV=production and no Stripe key, then set E2E_PRODUCTION_BETA=1.");

async function login(page: Page, email: string, password: string) {
  await page.goto("/fr/login");
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}

test("a free advert during the launch offer: no subscribe button, the recruiter is told payment is not open yet", async ({ page, request }) => {
  await resetRateLimits();
  const company = await createCompany({ verified: true });
  const draft = await createDraftJob(company, { title: "Assistant administratif" });
  const submitted = await company.owner.client.rpc("submit_job", { p_job_id: draft.id });
  expect(submitted.error).toBeNull();
  expect(submitted.data).toMatchObject({ status: "active" }); // published for free

  await login(page, company.owner.email, company.owner.password);
  await page.goto(`/fr/employer/jobs/${draft.id}`);
  await expect(page.getByTestId("free-active")).toContainText("La souscription en ligne n'est pas encore ouverte");
  await expect(page.getByTestId("free-active")).not.toContainText("souscrivez");
  await expect(page.getByRole("link", { name: "Garder en ligne après l'offre" })).toHaveCount(0);

  // Even typed by hand, the payment page has no form: an explanation and a way back.
  await page.goto(`/fr/employer/checkout/${draft.id}`);
  await expect(page.getByTestId("payments-not-open")).toBeVisible();
  await expect(page.getByRole("button", { name: /Souscrire l'abonnement|Payer et publier/ })).toHaveCount(0);
  await page.getByRole("link", { name: "Retour à l'annonce" }).click();
  await expect(page).toHaveURL(new RegExp(`/fr/employer/jobs/${draft.id}$`));

  // The public health check tells nothing about the configuration, only the state and the build.
  const health = (await (await request.get("/api/health")).json()) as Record<string, unknown>;
  expect(Object.keys(health).sort()).toEqual(["database", "release", "status"]);
});
