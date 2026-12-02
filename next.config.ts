import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs/config";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const supabaseOrigin = new URL(supabaseUrl).origin;
const turnstileEnabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
// Google AdSense and its certified consent platform (Privacy & messaging) are allowed only when
// ads can actually load: a publisher id (Tamurt Jobs' own by default, as in src/lib/ads/config.ts)
// and an ADS_MODE that loads Google's code (test or live; placeholder and off never do). Ads are
// then shown or hidden from the back-office (ads.enabled).
const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() || "ca-pub-4180830143130482";
const appEnvForAds =
  process.env.APP_ENV ?? (process.env.VERCEL_ENV === "production" ? "production" : process.env.VERCEL_ENV === "preview" ? "preprod" : "development");
const adsModeAtBuild = process.env.ADS_MODE?.trim() || (appEnvForAds === "production" ? "live" : "placeholder");
const adsConfigured = /^ca-pub-\d{10,20}$/.test(adsenseClient) && (adsModeAtBuild === "test" || adsModeAtBuild === "live");
const ADS_SCRIPT = "https://*.googlesyndication.com https://*.google.com https://*.gstatic.com https://*.adtrafficquality.google https://*.doubleclick.net https://*.googletagservices.com https://*.googleadservices.com";
const ADS_FRAME = "https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google https://*.googleadservices.com";
const ADS_CONNECT = "https://*.google.com https://*.googlesyndication.com https://*.doubleclick.net https://*.adtrafficquality.google https://*.googleadservices.com https://*.gstatic.com";
const frameSources = [turnstileEnabled ? "https://challenges.cloudflare.com" : "", adsConfigured ? ADS_FRAME : ""].filter(Boolean).join(" ");
const isDev = process.env.NODE_ENV !== "production";
// Same rule as appEnv() in src/lib/env.ts, evaluated at build time: only the real
// production deployment may be indexed by search engines.
const appEnvAtBuild =
  process.env.APP_ENV ?? (process.env.VERCEL_ENV === "production" ? "production" : process.env.VERCEL_ENV === "preview" ? "preprod" : "development");
const indexable = appEnvAtBuild === "production";

// Content Security Policy. Next.js requires inline scripts for hydration unless a
// nonce-based policy is used (which forces dynamic rendering of every page).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${turnstileEnabled ? " https://challenges.cloudflare.com" : ""}${adsConfigured ? ` ${ADS_SCRIPT}` : ""}`,
  `style-src 'self' 'unsafe-inline'${adsConfigured ? " https://fonts.googleapis.com" : ""}`,
  // Ad creatives can come from any HTTPS host.
  `img-src 'self' data: blob: ${supabaseOrigin}${adsConfigured ? " https:" : ""}`,
  `font-src 'self' data:${adsConfigured ? " https://fonts.gstatic.com" : ""}`,
  `connect-src 'self' ${supabaseOrigin}${isDev ? " ws: wss:" : ""}${adsConfigured ? ` ${ADS_CONNECT}` : ""}`,
  `frame-src ${frameSources || "'none'"}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
  "object-src 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(indexable ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
];

const nextConfig: NextConfig = {
  // Production on our own server (Iglao): NEXT_OUTPUT=standalone builds a self-contained
  // server (.next/standalone/server.js) with only the files it needs. Vercel (pre-production)
  // builds without it. See deploy/iglao/README.md.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
  // Cache Components are intentionally not enabled in V1: almost every page reads the
  // Supabase session cookie. See docs/ARCHITECTURE.md ("Rendering & caching").
  poweredByHeader: false,
  reactStrictMode: true,
  // The environment (development, preprod, production) is also known in the browser, so that
  // browser errors are filed under the right environment in Sentry. APP_RELEASE (commit of the
  // build) lets a deployment check that the new version is the one answering (/api/health).
  env: {
    NEXT_PUBLIC_APP_ENV: appEnvAtBuild,
    APP_RELEASE: (process.env.APP_RELEASE || process.env.GITHUB_SHA || process.env.VERCEL_GIT_COMMIT_SHA || "dev").slice(0, 12),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: supabaseOrigin.startsWith("https") ? "https" : "http",
        hostname: new URL(supabaseUrl).hostname,
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

const withIntl = withNextIntl(nextConfig);

// Error monitoring: wrapped only when a DSN is configured. Browser events go through the
// same-origin /monitoring tunnel, so the content security policy needs no third-party host.
// Source maps are uploaded only if SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT are set.
export default process.env.NEXT_PUBLIC_SENTRY_DSN
  ? withSentryConfig(withIntl, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      tunnelRoute: "/monitoring",
      silent: true,
      telemetry: false,
      sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
    })
  : withIntl;
