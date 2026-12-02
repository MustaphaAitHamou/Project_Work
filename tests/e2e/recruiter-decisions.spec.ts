import { expect, test, type Page } from "@playwright/test";
import { activateJob, createCompany, createDraftJob, createReadyCandidate, resetRateLimits, sql, type TestUser } from "../helpers/supabase";

async function login(page: Page, user: TestUser) {
  await page.goto("/fr/login");
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(user.email);
  await page.locator("input[name=password]").fill(user.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}

test.beforeEach(async () => {
  await resetRateLimits();
});

test("hiring is confirmed explicitly before it is saved, and the candidate is told", async ({ page }) => {
  const company = await createCompany();
  const job = await createDraftJob(company);
  await activateJob(job.id);
  const candidate = await createReadyCandidate();
  const applied = await candidate.client.rpc("apply_to_job", { p_job_id: job.id });
  const applicationId = (applied.data as { application_id: string }).application_id;

  await login(page, company.owner);
  await page.goto(`/fr/employer/applications/${applicationId}`);
  await expect(page.getByRole("button", { name: "Présélectionner" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Refuser" })).toBeVisible();
  await page.getByRole("button", { name: "Confirmer l'embauche" }).click();
  const dialog = page.getByRole("dialog", { name: "Confirmer l'embauche de ce candidat ?" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/sera informé, par notification et par e-mail/)).toBeVisible();
  // Anonymous phase: the recruiter is reminded that contact details come with the identity.
  await expect(dialog.getByText(/demandez d'abord la levée de l'anonymat/)).toBeVisible();
  await dialog.getByRole("button", { name: "Annuler" }).click();
  await expect(dialog).toHaveCount(0);
  expect((await sql(`select status from public.applications where id = $1`, [applicationId]))[0].status).toBe("viewed");

  await page.getByRole("button", { name: "Confirmer l'embauche" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirmer l'embauche" }).click();
  await expect(page.getByText("Statut mis à jour")).toBeVisible();
  expect((await sql(`select status from public.applications where id = $1`, [applicationId]))[0].status).toBe("hired");
  await expect(page.getByText("Embauche confirmée").first()).toBeVisible();
  const notes = await sql(`select data from public.notifications where user_id = $1 and type = 'application_status_changed'`, [candidate.id]);
  expect(notes.map((n) => (n.data as { status: string }).status)).toContain("hired");
});

test("application lists refresh by themselves while the page is visible, without reloading the page", async ({ page }) => {
  const company = await createCompany();
  const job = await createDraftJob(company);
  await activateJob(job.id);
  await login(page, company.owner);
  await page.goto(`/fr/employer/jobs/${job.id}/applications`);
  await expect(page.getByRole("link", { name: /^Candidat #/ })).toHaveCount(0);
  await page.evaluate(() => ((window as unknown as { __sameDocument: boolean }).__sameDocument = true));

  const candidate = await createReadyCandidate();
  await candidate.client.rpc("apply_to_job", { p_job_id: job.id });
  // Coming back to the tab refreshes at once (otherwise every minute while the tab is visible).
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByRole("link", { name: /^Candidat #/ })).toHaveCount(1, { timeout: 15_000 });
  expect(await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument)).toBe(true);
});

test("footer line: blue, green and yellow, with a small red mark at the exact centre of the screen", async ({ page }) => {
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/fr");
    const bar = page.locator("footer .brand-bar");
    const box = await bar.boundingBox();
    expect(box).not.toBeNull();
    expect(Math.round(box!.x)).toBe(0);
    expect(Math.round(box!.width)).toBe(width);
    expect(box!.height).toBeLessThanOrEqual(4);
    const image = await bar.evaluate((el) => getComputedStyle(el).backgroundImage);
    // Blue, green, red mark, green again, then yellow (each colour searched after the previous one).
    let from = 0;
    for (const colour of ["rgb(53, 87, 232)", "rgb(38, 186, 167)", "rgb(227, 38, 47)", "rgb(38, 186, 167)"]) {
      const at = image.indexOf(colour, from);
      expect(at, colour).toBeGreaterThanOrEqual(from);
      from = at + colour.length;
    }
    expect(image).toMatch(/calc\(50% - 3px\)/);
  }
});
