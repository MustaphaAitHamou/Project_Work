import { expect, test, type Page } from "@playwright/test";
import { createTestUser, resetRateLimits, SUPABASE_URL, uniqueEmail } from "../helpers/supabase";
import { linkFromEmail } from "./helpers";

/**
 * E-mails sent with Supabase's DEFAULT templates ({{ .ConfirmationURL }}), as on a project where
 * the Tamurt templates have not been applied yet: the link goes to Supabase's /auth/v1/verify,
 * which checks the token and sends the visitor to the application with ?code=… (PKCE).
 * The local stack uses the Tamurt templates, so the default link is rebuilt here from the same
 * one-time token, exactly as Supabase writes it. Nothing leaves the machine.
 */
test.use({ locale: "fr-FR" });
test.beforeEach(async () => {
  await resetRateLimits();
});

/** The link Supabase's default template would contain for this e-mail. */
async function defaultTemplateLink(email: string, type: "recovery" | "signup", redirectTo: string) {
  const ours = new URL(await linkFromEmail(email, /auth\/confirm/));
  const token = ours.searchParams.get("token_hash")!;
  return `${SUPABASE_URL}/auth/v1/verify?${new URLSearchParams({ token, type, redirect_to: redirectTo })}`;
}

async function signUp(page: Page, email: string) {
  await page.goto("/fr/signup");
  await page.getByRole("textbox", { name: "Prénom", exact: true }).fill("Dina");
  await page.getByRole("textbox", { name: "Nom", exact: true }).fill("Défaut");
  await page.getByRole("textbox", { name: "Adresse e-mail", exact: true }).fill(email);
  await page.locator("input[name=password]").fill("Str0ngPassw0rd");
  await page.locator("input[name=passwordConfirm]").fill("Str0ngPassw0rd");
  await page.locator("input[name=terms]").check();
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page).toHaveURL(/check-email/);
}

test("password reset with Supabase's default link: one click, new password, sign-in with it", async ({ page, browser, baseURL }) => {
  const user = await createTestUser("candidate", { firstName: "Paula", lastName: "Pkce" });
  await page.goto("/fr/forgot-password");
  await page.getByRole("textbox", { name: /e-mail/i }).first().fill(user.email);
  await page.getByRole("button", { name: "Envoyer le lien" }).click();
  await expect(page.getByText("Si un compte correspond à cette adresse")).toBeVisible();

  await page.goto(await defaultTemplateLink(user.email, "recovery", `${baseURL}/auth/confirm?type=recovery&locale=fr`));
  // Supabase checked the token and handed over a code: the page still asks for one click.
  await expect(page).toHaveURL(/\/fr\/confirm\?code=[0-9a-f-]+&type=recovery/);
  await page.getByRole("button", { name: "Choisir un nouveau mot de passe" }).click();
  await expect(page).toHaveURL(/\/fr\/reset-password/);
  await page.locator("input[name=password]").fill("Nouveau-Mot-De-Passe-9");
  await page.locator("input[name=confirm]").fill("Nouveau-Mot-De-Passe-9");
  await page.getByRole("button", { name: "Mettre à jour le mot de passe" }).click();
  await expect(page.getByText("Votre mot de passe a été mis à jour.")).toBeVisible();

  const context = await browser.newContext({ locale: "fr-FR" });
  const other = await context.newPage();
  await other.goto("/fr/login");
  await other.getByRole("textbox", { name: "Adresse e-mail" }).fill(user.email);
  await other.locator("input[name=password]").fill("Nouveau-Mot-De-Passe-9");
  await other.getByRole("button", { name: "Se connecter" }).click();
  await other.waitForURL(/\/fr\/candidate/);
  await context.close();
});

test("address confirmation with Supabase's default link: signed in in the same browser", async ({ page, baseURL }) => {
  const email = uniqueEmail("e2e.default.same");
  await signUp(page, email);
  await page.goto(await defaultTemplateLink(email, "signup", `${baseURL}/auth/confirm?type=email&locale=fr`));
  await expect(page).toHaveURL(/\/fr\/confirm\?code=[0-9a-f-]+&type=email/);
  await page.getByRole("button", { name: "Activer mon compte" }).click();
  await expect(page).toHaveURL(/\/fr\/(welcome|candidate)/);
});

test("address confirmation opened in another browser: confirmed, and the person is told to sign in", async ({ page, browser, baseURL }) => {
  const email = uniqueEmail("e2e.default.other");
  await signUp(page, email);
  const context = await browser.newContext({ locale: "fr-FR" });
  const other = await context.newPage();
  await other.goto(await defaultTemplateLink(email, "signup", `${baseURL}/auth/confirm?type=email&locale=fr`));
  await other.getByRole("button", { name: "Activer mon compte" }).click();
  await expect(other).toHaveURL(/\/fr\/login\?error=link_used/);
  await expect(other.getByText(/Si vous confirmiez votre adresse, elle est validée : connectez-vous\./)).toBeVisible();
  await other.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await other.locator("input[name=password]").fill("Str0ngPassw0rd");
  await other.getByRole("button", { name: "Se connecter" }).click();
  await other.waitForURL(/\/fr\/candidate/);
  await context.close();
});
