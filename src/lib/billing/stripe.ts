import "server-only";
import Stripe from "stripe";
import { env, isProductionDeployment } from "@/lib/env";

let client: Stripe | null | undefined;

/** Stripe client (API version pinned by the SDK). Null when billing is not configured. */
export function getStripe(): Stripe | null {
  if (client !== undefined) return client;
  const key = env().STRIPE_SECRET_KEY;
  client = key
    ? new Stripe(key, {
        appInfo: { name: "Tamurt Jobs", url: env().NEXT_PUBLIC_SITE_URL },
        maxNetworkRetries: 2,
        timeout: 20_000,
        // Fetch-based client: honours an HTTPS proxy (NODE_USE_ENV_PROXY=1), unlike the default Node client.
        ...(process.env.STRIPE_HTTP_CLIENT === "fetch" ? { httpClient: Stripe.createFetchHttpClient() } : {}),
      })
    : null;
  return client;
}

export function stripeMode(): "live" | "test" | "missing" {
  const key = env().STRIPE_SECRET_KEY;
  if (!key) return "missing";
  return key.startsWith("sk_live_") || key.startsWith("rk_live_") ? "live" : "test";
}

/**
 * The payment journey is offered to recruiters: always outside production (test mode, so that it
 * can be tried and tested; without a key the checkout page says payment is unavailable), and on
 * the production site only with a live key. In production before Stripe live (public beta),
 * every entry point to payment is hidden and recruiters are told that payment is not open yet.
 */
export function paymentsOpen(): boolean {
  return !isProductionDeployment() || stripeMode() === "live";
}

/** Test hook. */
export function setStripeForTests(s: Stripe | null) {
  client = s;
}
