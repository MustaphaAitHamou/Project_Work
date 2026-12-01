import { expect, test, type Page } from "@playwright/test";
import { buildPdf } from "../helpers/documents";
import {
  activateJob,
  createCompany,
  createDraftJob,
  createReadyCandidate,
  resetRateLimits,
  serviceClient,
  sql,
  type TestUser,
} from "../helpers/supabase";

/*
 * Recette du 01/12 : un compte fictif importe un CV qui porte une autre identité. Toutes les
 * identités ci-dessous sont inventées.
 */
const OTHER_IDENTITY_CV = [
  "Sofiane AÏT-MEZROUF",
  "Développeur React",
  "sofiane.ait-mezrouf@example.org - 07 00 00 00 00",
  "PROFIL",
  "Sofiane, huit ans d'expérience en interfaces.",
  "EXPÉRIENCES",
  "01/2019-06/2021 Développeur React, Hamounet SAS, Lyon",
  "RÉFÉRENCES",
  "Hélène Tahrouchène, cheffe de projet",
];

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

test("a CV with another identity than the account: masked, checked on the server, previewed as recruiters will read it", async ({ page }) => {
  const candidate = await createReadyCandidate(); // account « Amel Durand », not the CV's identity
  await login(page, candidate);
  await page.goto("/fr/candidate/resumes");
  await page.getByLabel("Importer un CV").first().setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from(buildPdf(OTHER_IDENTITY_CV)) });
  await expect(page).toHaveURL(/\/fr\/candidate\/resumes\/[0-9a-f-]+\/anonymized/);
  const field = page.getByLabel("Texte montré aux recruteurs");
  await expect(field).not.toHaveValue("");
  const draft = await field.inputValue();
  expect(draft).not.toMatch(/sofiane|mezrouf|hélène|tahrouch|example\.org|07 00/i);
  expect(draft).toContain("01/2019-06/2021 Développeur React, Hamounet SAS, Lyon");

  // Preview: the sections of the CV, as the recruiter will read them.
  const preview = page.getByRole("region", { name: "Aperçu : ce que verront les recruteurs" });
  await expect(preview.getByRole("heading", { name: "Profil professionnel" })).toBeVisible();
  await expect(preview.getByRole("heading", { name: "Expériences" })).toBeVisible();
  await expect(preview.getByRole("heading", { name: "Autres informations professionnelles" })).toBeVisible();

  // The CV's own name typed back in, in another case and without accents: masked again by the server.
  await field.fill(`${draft}\nContact : SOFIANE AIT MEZROUF`);
  await expect(preview.getByText("SOFIANE AIT MEZROUF")).toBeVisible(); // live preview
  await page.getByRole("button", { name: "Valider cette version" }).click();
  await expect(page.getByText("Des données personnelles ont encore été détectées et masquées.")).toBeVisible();
  await expect(field).not.toHaveValue(/SOFIANE|MEZROUF/);

  // Something that only looks like a name: validation waits for an explicit confirmation.
  await field.fill(`Sapeur Pompier\n${await field.inputValue()}`);
  await page.getByRole("button", { name: "Valider cette version" }).click();
  await expect(page.getByText("Texte enregistré, pas encore validé : un élément ressemble à un nom de personne.", { exact: false })).toBeVisible();
  await expect(page.getByText("« Sapeur Pompier »", { exact: false })).toBeVisible();
  await page.getByRole("checkbox", { name: /J'ai vérifié l'élément signalé/ }).check();
  await page.getByRole("button", { name: "Valider cette version" }).click();
  await expect(page.getByText("Version anonyme validée : elle sera montrée aux recruteurs pendant la présélection.")).toBeVisible();
  const [row] = await sql(`select anonymized_status, anonymized_check_version, anonymized_confirmed_flags, anonymized_text from public.candidate_resume_versions where user_id = $1 order by created_at desc limit 1`, [candidate.id]);
  expect(row).toMatchObject({ anonymized_status: "approved", anonymized_check_version: 2, anonymized_confirmed_flags: 1 });
  expect(row.anonymized_text).not.toMatch(/sofiane|mezrouf|hélène|tahrouch/i);
});

test("recruiters read the structured CV under a neutral title, and never a version approved before the current checks", async ({ page }) => {
  const company = await createCompany();
  const job = await createDraftJob(company, { title: "Développeur ou développeuse React" });
  await activateJob(job.id);
  const candidate = await createReadyCandidate(); // headline « Développeuse React »
  const text = "[nom masqué]\nDéveloppeuse React\n\nCOMPÉTENCES\nReact\nTypeScript\n\nEXPÉRIENCES\n01/2019-06/2021 — Développeuse React, Hamounet SAS\n• Refonte du design system";
  const approved = await serviceClient.rpc("resume_review_anonymized_text", {
    p_user_id: candidate.id,
    p_version_id: candidate.versionId,
    p_text: text,
    p_approve: true,
    p_engine_version: 2,
    p_confirmed_flags: 0,
  });
  expect(approved.data).toMatchObject({ status: "approved" });
  const applied = await candidate.client.rpc("apply_to_job", { p_job_id: job.id });
  const applicationId = (applied.data as { application_id: string }).application_id;

  await login(page, company.owner);
  await page.goto(`/fr/employer/applications/${applicationId}`);
  // Anonymous phase: the job title does not tell the gender.
  await expect(page.getByText("Développement React", { exact: true })).toBeVisible();
  const cv = page.getByRole("region", { name: "CV anonymisé" });
  // The CV text itself stays in the candidate's own words.
  await expect(cv).toContainText("Développeuse React");
  await expect(cv.getByRole("heading", { name: "Compétences" })).toBeVisible();
  await expect(cv.getByRole("heading", { name: "Expériences" })).toBeVisible();
  await expect(cv.getByText("Refonte du design system")).toBeVisible();

  // Approved with the former checks: hidden until checked again.
  await sql(`update public.candidate_resume_versions set anonymized_check_version = 1 where id = $1`, [candidate.versionId]);
  await page.reload();
  await expect(page.getByText(/fait l'objet d'une nouvelle vérification/)).toBeVisible();
  await expect(page.getByRole("region", { name: "CV anonymisé" })).toHaveCount(0);
});
