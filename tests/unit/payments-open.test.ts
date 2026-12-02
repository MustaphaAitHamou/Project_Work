import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const state: { key: string | undefined; production: boolean } = { key: undefined, production: false };
vi.mock("@/lib/env", () => ({ env: () => ({ STRIPE_SECRET_KEY: state.key }), isProductionDeployment: () => state.production }));

const { paymentsOpen } = await import("@/lib/billing/stripe");

/**
 * Bêta publique avant Stripe live : sur le site de production, aucun bouton ne doit mener à un
 * paiement impossible. Le parcours de paiement n'y est proposé qu'avec une clé live ; ailleurs, il
 * reste visible pour être essayé et testé (mode test).
 */
describe("payment journey offered to recruiters", () => {
  const cases: [string, string | undefined, boolean, boolean][] = [
    ["development or pre-production without a key (summary shown, payment marked unavailable)", undefined, false, true],
    ["development or pre-production with a test key (test mode)", "sk_test_x", false, true],
    ["production without a key (public beta before Stripe live)", undefined, true, false],
    ["production with a test key", "sk_test_x", true, false],
    ["production with a restricted test key", "rk_test_x", true, false],
    ["production with a live key", "sk_live_x", true, true],
    ["production with a restricted live key", "rk_live_x", true, true],
  ];
  it.each(cases)("%s", (_, key, production, expected) => {
    state.key = key;
    state.production = production;
    expect(paymentsOpen()).toBe(expected);
  });
});
