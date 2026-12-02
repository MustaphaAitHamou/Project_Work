import { expect, test, type Browser, type Page } from "@playwright/test";
import Stripe from "stripe";
import { createCompany, createDraftJob, createTestUser, grantAdminRole, resetRateLimits, serviceClient, sql, endFreePeriod, restoreFreePeriod, setFreePublicationUntil, type TestCompany } from "../helpers/supabase";

// Paid model (from 1 January 2027): the launch offer is simulated as over for this file.
test.beforeAll(async () => {
  await endFreePeriod();
});
test.afterAll(async () => {
  await restoreFreePeriod();
});

/**
 * Real Stripe test-mode journeys (no mock): prices, Checkout Sessions, customers,
 * cards, subscriptions, invoices, test clocks and refunds all live in the real
 * Stripe test environment. Webhooks reach the local app through
 * scripts/stripe-forward-events.mjs (see docs/STRIPE_TESTING.md).
 *
 * The card form of the hosted Checkout page is filled by hand on the
 * pre-production site (docs/RECETTE.md): this session's network proxy injects the
 * secret key into every request to api.stripe.com, which makes Stripe refuse the
 * card form submitted from a browser. Subscriptions are therefore created through
 * the API exactly as Checkout creates them (same customer, price and metadata).
 *
 * Skipped unless STRIPE_REAL=1. Never run with a live key.
 */
const REAL = process.env.STRIPE_REAL === "1";
const KEY = process.env.STRIPE_SECRET_KEY ?? "";
if (REAL && !KEY.startsWith("sk_test_") && !KEY.startsWith("rk_test_")) throw new Error("STRIPE_REAL requires a test-mode key");

test.skip(!REAL, "Real Stripe test-mode journeys: set STRIPE_REAL=1 (docs/STRIPE_TESTING.md).");
test.describe.configure({ mode: "serial" });
test.setTimeout(480_000);

const proxyServer = process.env.HTTPS_PROXY ?? process.env.https_proxy;
const proxy = proxyServer ? { proxy: { server: proxyServer, bypass: "localhost,127.0.0.1" } } : {};
test.use({ locale: "fr-FR", ...proxy });

const stripe = REAL ? new Stripe(KEY, { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2 }) : (null as unknown as Stripe);
const CRON_SECRET = process.env.CRON_SECRET ?? "";

async function waitFor<T>(label: string, fn: () => Promise<T>, ok: (v: T) => boolean, timeoutMs = 120_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let last: T | undefined;
  while (Date.now() < deadline) {
    last = await fn();
    if (ok(last)) return last;
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`Timed out waiting for ${label}; last value: ${JSON.stringify(last)}`);
}

const jobRow = async (id: string) =>
  (await sql<{ status: string; suspension_reason: string | null; paid_through: string | null }>(`select status, suspension_reason, paid_through from public.jobs where id = $1`, [id]))[0];
const subRow = async (jobId: string) =>
  (
    await sql<{ stripe_subscription_id: string | null; stripe_checkout_session_id: string | null; status: string; cancel_at_period_end: boolean; grace_until: string | null }>(
      `select stripe_subscription_id, stripe_checkout_session_id, status, cancel_at_period_end, grace_until from public.subscriptions where job_id = $1 order by created_at desc limit 1`,
      [jobId],
    )
  )[0];
const payments = async (subscriptionId: string) =>
  sql<{ id: string; status: string; amount: number; amount_refunded: number; failure_code: string | null }>(
    `select p.id, p.status, p.amount, p.amount_refunded, p.failure_code from public.payments p join public.subscriptions s on s.id = p.subscription_id where s.stripe_subscription_id = $1 order by p.created_at`,
    [subscriptionId],
  );
const defaultPlan = async () =>
  (await sql<{ id: string; stripe_price_id: string | null }>(`select id, stripe_price_id from public.pricing_plans where code = 'job_monthly' and country_code is null and currency = 'EUR' and is_active order by created_at desc limit 1`))[0];

async function login(page: Page, email: string, password: string) {
  await page.goto("/fr/login");
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}

async function financePage(browser: Browser): Promise<Page> {
  const finance = await createTestUser("candidate", { firstName: "Farida", lastName: "Finance" });
  await grantAdminRole(finance.id, "finance");
  const context = await browser.newContext({ locale: "fr-FR", ...proxy });
  const page = await context.newPage();
  await login(page, finance.email, finance.password);
  return page;
}

async function recruiterWithSubmittedJob(): Promise<{ company: TestCompany; jobId: string }> {
  const company = await createCompany({ verified: true });
  const job = await createDraftJob(company);
  const submitted = await company.owner.client.rpc("submit_job", { p_job_id: job.id });
  if (submitted.error) throw submitted.error;
  expect((await jobRow(job.id)).status).toBe("pending_payment");
  return { company, jobId: job.id };
}

/** Customer on a Stripe test clock (renewals can then be simulated), registered for the company. */
async function clockCustomer(company: TestCompany, label: string) {
  const clock = await stripe.testHelpers.testClocks.create({ frozen_time: Math.floor(Date.now() / 1000), name: `Tamurt Jobs E2E ${label}` });
  const customer = await stripe.customers.create({ name: "Société Test E2E", email: company.owner.email, test_clock: clock.id, metadata: { company_id: company.companyId } });
  const upsert = await serviceClient.rpc("billing_upsert_customer", { p_company_id: company.companyId, p_customer_id: customer.id });
  if (upsert.error) throw upsert.error;
  return { clock, customer };
}

/**
 * What Checkout does once the card is accepted: a subscription on the synced price, with the
 * advert's metadata. The tax rates of the session are not copied: these lifecycle tests do not
 * depend on the amount (the launch-offer test below copies them and checks the amount charged).
 */
async function subscribe(customerId: string, card: string, jobId: string, company: TestCompany, behavior: "error_if_incomplete" | "default_incomplete" = "error_if_incomplete") {
  const plan = await defaultPlan();
  if (!plan.stripe_price_id) throw new Error("price not synced");
  const pm = await stripe.paymentMethods.attach(card, { customer: customerId });
  const [job] = await sql<{ title: string; public_id: string }>(`select title, public_id from public.jobs where id = $1`, [jobId]);
  return stripe.subscriptions.create({
    customer: customerId,
    items: [{ price: plan.stripe_price_id }],
    default_payment_method: pm.id,
    payment_behavior: behavior,
    metadata: { job_id: jobId, company_id: company.companyId, plan_id: plan.id },
    description: `${job.title} (${job.public_id})`,
  });
}

async function advanceClock(clockId: string, to: number) {
  await stripe.testHelpers.testClocks.advance(clockId, { frozen_time: to });
  await waitFor("test clock ready", () => stripe.testHelpers.testClocks.retrieve(clockId), (c) => c.status === "ready", 180_000);
}

test.beforeAll(async () => {
  await sql(`update public.countries set is_paid_publishing_enabled = true, is_registration_open = true where code = 'FR'`);
});
test.beforeEach(async () => {
  await resetRateLimits();
});

test("back-office creates the Stripe price; the app opens a Checkout Session at 5,95 € in euros for the advert", async ({ page, browser }) => {
  // Price created from the back-office (finance role), then checked in Stripe.
  let plan = await defaultPlan();
  if (!plan.stripe_price_id) {
    const finance = await financePage(browser);
    await finance.goto("/fr/admin/pricing");
    await finance.getByRole("button", { name: "Créer le prix Stripe" }).first().click();
    plan = await waitFor("price synced", defaultPlan, (p) => p.stripe_price_id !== null, 60_000);
    await finance.context().close();
  }
  const price = await stripe.prices.retrieve(plan.stripe_price_id!);
  expect(price).toMatchObject({ unit_amount: 595, currency: "eur", tax_behavior: "exclusive", active: true });
  expect(price.recurring?.interval).toBe("month");

  // Recruiter: summary, terms, Stripe Checkout.
  const { company, jobId } = await recruiterWithSubmittedJob();
  await login(page, company.owner.email, company.owner.password);
  await page.goto(`/fr/employer/checkout/${jobId}`);
  await expect(page.getByText("5,95 €").first()).toBeVisible();
  const pay = page.getByRole("button", { name: "Payer et publier" });
  await pay.click();
  await expect(page).toHaveURL(new RegExp(`/fr/employer/checkout/${jobId}`)); // terms not accepted: no redirection
  await page.getByRole("checkbox", { name: /conditions commerciales recruteurs/ }).check();
  await pay.click();
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000 });
  await expect(page.getByText(/5,95\s*€/).first()).toBeVisible({ timeout: 30_000 });

  const sessionId = (await subRow(jobId)).stripe_checkout_session_id!;
  const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["line_items"] });
  // French company, BILLING_TAX_PROFILE=fr_established (local test setting): 5,95 € + 20 % VAT = 7,14 €.
  expect(session).toMatchObject({ mode: "subscription", currency: "eur", amount_total: 714, client_reference_id: jobId, status: "open" });
  expect(session.metadata).toMatchObject({ job_id: jobId, company_id: company.companyId, plan_id: plan.id });
  expect(session.line_items?.data[0]?.price?.id).toBe(plan.stripe_price_id);
  expect(session.customer).toBeTruthy();

  // A second attempt expires the first session: no double payment possible.
  await page.goto(`/fr/employer/checkout/${jobId}`);
  await page.getByRole("checkbox", { name: /conditions commerciales recruteurs/ }).check();
  await page.getByRole("button", { name: "Payer et publier" }).click();
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000 });
  expect((await stripe.checkout.sessions.retrieve(sessionId)).status).toBe("expired");
  expect((await jobRow(jobId)).status).toBe("pending_payment");
});

test("card 4242 on a test clock: published, renewed, failed renewal, grace, recovery, cancellation, refund", async ({ page, browser }) => {
  const { company, jobId } = await recruiterWithSubmittedJob();
  const { clock, customer } = await clockCustomer(company, jobId.slice(0, 8));
  try {
    const created = await subscribe(customer.id, "pm_card_visa", jobId, company);
    expect(created.status).toBe("active");

    // Activated only by the webhook events of the real payment.
    await waitFor("job active", () => jobRow(jobId), (j) => j.status === "active");
    const subscriptionId = created.id;
    await waitFor("first payment recorded", () => payments(subscriptionId), (p) => p.length === 1 && p[0].status === "succeeded");
    expect((await subRow(jobId)).status).toBe("active");

    // The recruiter sees it; the advert is public.
    await login(page, company.owner.email, company.owner.password);
    await page.goto("/fr/employer/billing");
    await expect(page.getByText("5,95 €").first()).toBeVisible();
    const [pub] = await sql(`select slug, public_id from public.jobs where id = $1`, [jobId]);
    expect((await page.request.get(`/fr/jobs/${pub.slug}-${pub.public_id}`)).status()).toBe(200);

    // Renewal one month later: a second payment, paid_through moves forward.
    const firstPaidThrough = (await jobRow(jobId)).paid_through!;
    let periodEnd = (await stripe.subscriptions.retrieve(subscriptionId)).items.data[0].current_period_end;
    await advanceClock(clock.id, periodEnd + 2 * 3600);
    await waitFor("renewal paid", () => payments(subscriptionId), (p) => p.filter((x) => x.status === "succeeded").length === 2);
    await waitFor("paid_through extended", () => jobRow(jobId), (j) => new Date(j.paid_through!) > new Date(firstPaidThrough));
    expect((await jobRow(jobId)).status).toBe("active");

    // Next renewal fails (card attached but every charge declined): past_due, grace period, advert still online.
    const failing = await stripe.paymentMethods.attach("pm_card_chargeCustomerFail", { customer: customer.id });
    await stripe.subscriptions.update(subscriptionId, { default_payment_method: failing.id });
    periodEnd = (await stripe.subscriptions.retrieve(subscriptionId)).items.data[0].current_period_end;
    await advanceClock(clock.id, periodEnd + 2 * 3600);
    await waitFor("subscription past_due", () => subRow(jobId), (s) => s.status === "past_due" && s.grace_until !== null);
    expect((await jobRow(jobId)).status).toBe("active");
    const withFailure = await waitFor("failed payment recorded", () => payments(subscriptionId), (p) => p.some((x) => x.status === "failed"));
    // The real decline reason is kept (not a generic code), for the recruiter e-mail and the back-office.
    expect(withFailure.find((x) => x.status === "failed")?.failure_code).toMatch(/decline/);

    // Grace period over: the scheduled maintenance suspends the advert.
    await sql(`update public.subscriptions set grace_until = now() - interval '1 minute' where stripe_subscription_id = $1`, [subscriptionId]);
    const cron = await page.request.get("/api/cron/maintenance", { headers: { authorization: `Bearer ${CRON_SECRET}` } });
    expect(cron.status()).toBe(200);
    await waitFor("job suspended", () => jobRow(jobId), (j) => j.status === "suspended" && j.suspension_reason === "payment_failed", 30_000);
    expect((await page.request.get(`/fr/jobs/${pub.slug}-${pub.public_id}`)).status()).not.toBe(200);

    // The customer fixes the card and the open invoice is paid: the advert comes back.
    const good = await stripe.paymentMethods.attach("pm_card_visa", { customer: customer.id });
    await stripe.subscriptions.update(subscriptionId, { default_payment_method: good.id });
    const open = await stripe.invoices.list({ subscription: subscriptionId, status: "open", limit: 1 });
    expect(open.data.length).toBe(1);
    await stripe.invoices.pay(open.data[0].id!, { payment_method: good.id });
    await waitFor("job reactivated", () => jobRow(jobId), (j) => j.status === "active");
    expect((await subRow(jobId)).status).toBe("active");

    // Cancellation at period end (what the customer portal does): online until the end, then expired.
    await stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: true });
    await waitFor("cancellation recorded", () => subRow(jobId), (s) => s.cancel_at_period_end);
    expect((await jobRow(jobId)).status).toBe("active");
    periodEnd = (await stripe.subscriptions.retrieve(subscriptionId)).items.data[0].current_period_end;
    await advanceClock(clock.id, periodEnd + 3600);
    await waitFor("job expired", () => jobRow(jobId), (j) => j.status === "expired");
    expect((await subRow(jobId)).status).toBe("canceled");

    // Refund of the first payment from the back-office (finance role), through Stripe.
    const admin = await financePage(browser);
    await admin.goto("/fr/admin/payments");
    const first = (await payments(subscriptionId))[0];
    const form = admin.locator("form", { has: admin.locator(`input[name="paymentId"][value="${first.id}"]`) });
    await form.getByRole("textbox", { name: "Motif (10 caractères min.)" }).fill("Test de remboursement E2E en mode test");
    await form.getByRole("checkbox").check();
    await form.getByRole("button", { name: "Rembourser" }).click();
    await waitFor("refund recorded", () => payments(subscriptionId), (p) => p[0].amount_refunded === p[0].amount);
    await admin.context().close();
  } finally {
    await stripe.testHelpers.testClocks.del(clock.id).catch(() => undefined);
  }
});

test("3D Secure required: the advert stays unpublished until the payment is really confirmed", async () => {
  const { company, jobId } = await recruiterWithSubmittedJob();
  const { clock, customer } = await clockCustomer(company, `3ds ${jobId.slice(0, 8)}`);
  try {
    const sub = await subscribe(customer.id, "pm_card_authenticationRequired", jobId, company, "default_incomplete");
    expect(sub.status).toBe("incomplete");
    await waitFor("incomplete recorded", () => subRow(jobId), (s) => s?.status === "incomplete");
    expect((await jobRow(jobId)).status).toBe("pending_payment");

    // Once the customer has authenticated, the invoice is paid: then, and only then, the advert goes live.
    const invoiceId = (await stripe.subscriptions.retrieve(sub.id)).latest_invoice as string;
    const good = await stripe.paymentMethods.attach("pm_card_visa", { customer: customer.id });
    await stripe.invoices.pay(invoiceId, { payment_method: good.id });
    await waitFor("job active", () => jobRow(jobId), (j) => j.status === "active");
  } finally {
    await stripe.testHelpers.testClocks.del(clock.id).catch(() => undefined);
  }
});

test("card declined (insufficient funds): no subscription, the advert stays unpublished", async () => {
  const { company, jobId } = await recruiterWithSubmittedJob();
  const { clock, customer } = await clockCustomer(company, `declined ${jobId.slice(0, 8)}`);
  try {
    const error = await subscribe(customer.id, "pm_card_visa_chargeDeclinedInsufficientFunds", jobId, company).then(
      () => null,
      (e: Stripe.errors.StripeError) => e,
    );
    expect(error?.code).toBe("card_declined");
    expect(error?.decline_code).toBe("insufficient_funds");
    await new Promise((r) => setTimeout(r, 8000)); // let any webhook arrive
    expect((await jobRow(jobId)).status).toBe("pending_payment");
  } finally {
    await stripe.testHelpers.testClocks.del(clock.id).catch(() => undefined);
  }
});

test("customer portal: opened from the recruiter area, one subscription per advert, cancellation of one advert at the end of the paid period", async ({ page }) => {
  // The portal configuration of this Stripe mode (scripts/stripe-setup-portal.mjs) is the default one.
  const [portal] = (await stripe.billingPortal.configurations.list({ is_default: true, limit: 1 })).data;
  expect(portal, "run scripts/stripe-setup-portal.mjs for this Stripe account").toBeTruthy();
  expect(portal.features).toMatchObject({
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: { enabled: true, mode: "at_period_end" },
    subscription_update: { enabled: false },
  });

  const { company, jobId } = await recruiterWithSubmittedJob();
  const second = await createDraftJob(company, { title: "Comptable confirmé" });
  const submitted = await company.owner.client.rpc("submit_job", { p_job_id: second.id });
  if (submitted.error) throw submitted.error;
  const { clock, customer } = await clockCustomer(company, `portal ${jobId.slice(0, 8)}`);
  try {
    const first = await subscribe(customer.id, "pm_card_visa", jobId, company);
    const other = await subscribe(customer.id, "pm_card_visa", second.id, company);
    await waitFor("both adverts active", async () => [await jobRow(jobId), await jobRow(second.id)], (rows) => rows.every((j) => j.status === "active"));
    // In the portal, each subscription is named after its advert (as Checkout does).
    expect(first.description).toMatch(/^Développeur React \/ TypeScript \(\w+\)$/);
    expect(other.description).toMatch(/^Comptable confirmé \(\w+\)$/);

    // The recruiter area opens the Stripe portal of this customer.
    await login(page, company.owner.email, company.owner.password);
    await page.goto("/fr/employer/billing");
    await page.getByRole("button", { name: "Gérer le paiement et les factures" }).click();
    await page.waitForURL(/^https:\/\/billing\.stripe\.com\/p\/session/, { timeout: 60_000, waitUntil: "commit" });

    // What "Annuler l'abonnement" does in the portal: end of the paid period, this advert only.
    await stripe.subscriptions.update(first.id, { cancel_at_period_end: true });
    await waitFor("cancellation recorded", () => subRow(jobId), (s) => s.cancel_at_period_end);
    expect((await jobRow(jobId)).status).toBe("active");
    expect((await subRow(second.id)).cancel_at_period_end).toBe(false);
    const periodEnd = (await stripe.subscriptions.retrieve(first.id)).items.data[0].current_period_end;
    await advanceClock(clock.id, periodEnd + 3600);
    await waitFor("cancelled advert expired", () => jobRow(jobId), (j) => j.status === "expired");
    // The other advert renews normally.
    await waitFor("other advert renewed", () => payments(other.id), (p) => p.filter((x) => x.status === "succeeded").length === 2);
    expect((await jobRow(second.id)).status).toBe("active");
  } finally {
    await stripe.testHelpers.testClocks.del(clock.id).catch(() => undefined);
  }
});

/**
 * Offre de lancement : conversion d'une annonce gratuite. Horloge simulée des deux côtés :
 * la fin de l'offre (réglage en base) dans 10 jours, et une horloge de test Stripe qu'on
 * avance au-delà de cette fin. Ni l'heure du serveur ni celle de Stripe ne sont modifiées.
 */
test("launch offer: conversion with a trial until the end of the free period — nothing charged before, 5,95 € + VAT at the end; cancelled during the trial or declined at the end", async ({ page }) => {
  const freeEnd = new Date(Math.floor(Date.now() / 1000 + 10 * 86400) * 1000);
  await setFreePublicationUntil(freeEnd);
  const clocks: string[] = [];
  try {
    const company = await createCompany({ verified: true });
    const freeAdvert = async (title: string) => {
      const draft = await createDraftJob(company, { title });
      const submitted = await company.owner.client.rpc("submit_job", { p_job_id: draft.id });
      if (submitted.error) throw submitted.error;
      expect(submitted.data).toMatchObject({ status: "active" }); // online for free, no payment
      return draft.id;
    };
    const jobId = await freeAdvert("Développeur React / TypeScript");

    // Recruiter: conversion page; Stripe accepts the session with its trial and shows the first charge date.
    await login(page, company.owner.email, company.owner.password);
    await page.goto(`/fr/employer/checkout/${jobId}`);
    await page.getByRole("checkbox", { name: /conditions commerciales recruteurs/ }).check();
    const subscribeButton = page.getByRole("button", { name: "Souscrire l'abonnement" });
    await subscribeButton.click();
    await expect(page).toHaveURL(new RegExp(`/fr/employer/checkout/${jobId}`)); // charge not authorised: no redirection
    await page.getByRole("checkbox", { name: /J'autorise le prélèvement/ }).check();
    await subscribeButton.click();
    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000 });
    const sessionId = (await subRow(jobId)).stripe_checkout_session_id!;
    const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["line_items.data.taxes"] });
    expect(session).toMatchObject({ mode: "subscription", status: "open", payment_method_collection: "always", amount_total: 0 });
    expect(session.custom_text?.submit?.message).toContain("Aucun prélèvement avant le");
    // The session carries the French VAT rate chosen by the app (20 %, added to the price);
    // Checkout copies it onto the subscription, so the first charge after the trial includes it.
    const taxRates = session.line_items!.data[0].taxes!.map((t) => t.rate);
    expect(taxRates).toHaveLength(1);
    expect(taxRates[0]).toMatchObject({ percentage: 20, inclusive: false, metadata: { tamurt_tax: "fr_vat_2000" } });
    const defaultTaxRates = taxRates.map((r) => r.id);

    // What Checkout creates once the card is saved: a subscription in trial until the end of the free period.
    const plan = await defaultPlan();
    const trialSubscription = async (card: string, advert: string, label: string) => {
      const { clock, customer } = await clockCustomer(company, label);
      clocks.push(clock.id);
      const pm = await stripe.paymentMethods.attach(card, { customer: customer.id });
      const sub = await stripe.subscriptions.create({
        customer: customer.id,
        items: [{ price: plan.stripe_price_id! }],
        default_payment_method: pm.id,
        default_tax_rates: defaultTaxRates,
        trial_end: Math.floor(freeEnd.getTime() / 1000),
        trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
        metadata: { job_id: advert, company_id: company.companyId, plan_id: plan.id },
      });
      expect(sub.status).toBe("trialing");
      await waitFor("trial recorded", () => subRow(advert), (s) => s?.status === "trialing");
      return { clock, sub };
    };
    const charged = async (subscriptionId: string) => (await payments(subscriptionId)).filter((p) => p.status === "succeeded" && p.amount > 0);

    // 1. Card 4242: still online during the trial, nothing charged; charged 7,14 € (5,95 € + VAT) once the free period is over.
    const ok = await trialSubscription("pm_card_visa", jobId, `trial ok ${jobId.slice(0, 8)}`);
    expect(await jobRow(jobId)).toMatchObject({ status: "active" });
    expect(new Date((await jobRow(jobId)).paid_through!).getTime()).toBe(freeEnd.getTime());
    expect(await charged(ok.sub.id)).toEqual([]);
    await advanceClock(ok.clock.id, Math.floor(freeEnd.getTime() / 1000) + 2 * 3600);
    await waitFor("first charge at the end of the free period", () => charged(ok.sub.id), (p) => p.length === 1 && p[0].amount === 714);
    await waitFor("subscription active", () => subRow(jobId), (s) => s.status === "active");
    expect((await jobRow(jobId)).status).toBe("active");

    // 2. Cancelled during the trial (customer portal): never charged, the advert ends with it.
    const cancelledJob = await freeAdvert("Comptable confirmé");
    const cancelled = await trialSubscription("pm_card_visa", cancelledJob, `trial cancel ${cancelledJob.slice(0, 8)}`);
    await stripe.subscriptions.update(cancelled.sub.id, { cancel_at_period_end: true });
    await waitFor("cancellation recorded", () => subRow(cancelledJob), (s) => s.cancel_at_period_end);
    await advanceClock(cancelled.clock.id, Math.floor(freeEnd.getTime() / 1000) + 2 * 3600);
    await waitFor("advert expired with its subscription", () => jobRow(cancelledJob), (j) => j.status === "expired");
    expect(await charged(cancelled.sub.id)).toEqual([]);

    // 3. Card declined at the end of the trial: past due with a grace period (then the usual suspension).
    const declinedJob = await freeAdvert("Chargé de clientèle");
    const declined = await trialSubscription("pm_card_chargeCustomerFail", declinedJob, `trial declined ${declinedJob.slice(0, 8)}`);
    await advanceClock(declined.clock.id, Math.floor(freeEnd.getTime() / 1000) + 2 * 3600);
    await waitFor("subscription past_due", () => subRow(declinedJob), (s) => s.status === "past_due" && s.grace_until !== null);
    expect(await charged(declined.sub.id)).toEqual([]);
    expect((await jobRow(declinedJob)).status).toBe("active");
  } finally {
    for (const id of clocks) await stripe.testHelpers.testClocks.del(id).catch(() => undefined);
    await setFreePublicationUntil(new Date(Date.now() - 3600_000)); // back to the paid model of this file
  }
});
