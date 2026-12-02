import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";
import { requireEmployer } from "@/lib/auth/session";
import { getMyCompany } from "@/lib/employer/queries";
import { createClient } from "@/lib/supabase/server";
import { getJobPrice } from "@/lib/jobs/queries";
import { getStripe, paymentsOpen } from "@/lib/billing/stripe";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { checkoutMode } from "@/lib/billing/checkout-mode";
import { conversionTrialEnd, offerFirstPaidDay, offerLastDay } from "@/lib/billing/offer";
import { companyTax } from "@/lib/billing/company-tax";
import { taxAmountMinor } from "@/lib/billing/tax";
import { formatMoneyMinor } from "@/lib/format";
import { getCountryNamer } from "@/lib/i18n/names-server";
import { PageHeader } from "@/components/layout/dashboard-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CheckoutForm } from "@/components/employer/checkout-form";

export default async function CheckoutPage({ params, searchParams }: { params: Promise<{ locale: string; jobId: string }>; searchParams: Promise<{ canceled?: string }> }) {
  const { locale, jobId } = await params;
  setRequestLocale(locale);
  if (!z.uuid().safeParse(jobId).success) notFound();
  const user = await requireEmployer(locale);
  const mine = await getMyCompany(user.id);
  if (!mine) redirect(`/${locale}/employer/onboarding`);
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: job }, { data: loc }, t, countryName] = await Promise.all([
    supabase.from("jobs").select("id, title, status, free_until, suspension_reason").eq("id", jobId).maybeSingle(),
    supabase.from("job_locations").select("country_code, city").eq("job_id", jobId).eq("is_primary", true).maybeSingle(),
    getTranslations("billing"),
    getCountryNamer(),
  ]);
  if (!job) notFound();
  // publish: awaiting payment; convert: online for free (launch offer), the subscription takes
  // over at the end of the free period; reactivate: paused at the end of the offer.
  const now = new Date();
  const mode = checkoutMode(job, now);
  if (!mode) redirect(`/${locale}/employer/jobs/${jobId}`);
  const [price, tax] = await Promise.all([getJobPrice(loc?.country_code), companyTax(mine.company.id)]);
  // Production before Stripe live (public beta): no payment form at all, only the explanation and
  // a way back. Outside production without a key: the summary, with payment marked unavailable.
  const journeyOpen = paymentsOpen();
  const billingReady = Boolean(getStripe());
  const trialEnd = mode === "convert" && job.free_until ? conversionTrialEnd(job.free_until, now) : null;
  const firstCharge = trialEnd ? offerFirstPaidDay(trialEnd, locale) : null;
  // Order summary: price excluding taxes, taxes for this company's situation, total charged.
  const decision = tax?.decision ?? { kind: "unavailable" as const, reason: "market_not_supported" as const };
  const taxUnavailable = decision.kind === "unavailable";
  const money = (minor: number) => (price ? formatMoneyMinor(minor, price.currency, locale) : "");
  const net = price ? (price.tax_behavior === "inclusive" ? Math.round((price.unit_amount * 10000) / (10000 + (decision.kind === "charge" ? decision.rateBps : 0))) : price.unit_amount) : 0;
  const taxMinor = price ? (price.tax_behavior === "inclusive" ? price.unit_amount - net : taxAmountMinor(decision, net)) : 0;
  const total = net + taxMinor;
  const taxLabel =
    decision.kind === "charge"
      ? t("summaryTaxVat", { rate: `${decision.rateBps / 100} %` })
      : decision.kind === "reverse_charge"
        ? t(decision.scheme === "uk" ? "summaryTaxReverseUk" : "summaryTaxReverseEu")
        : decision.kind === "not_collected"
          ? t(decision.scheme === "ch" ? "summaryTaxCh" : "summaryTaxCa")
          : null;
  const heading =
    mode === "convert"
      ? { title: t("convertTitle"), description: t("convertDescription", { lastDay: job.free_until ? offerLastDay(job.free_until, locale) : "" }) }
      : mode === "reactivate"
        ? { title: t("reactivateTitle"), description: t("reactivateDescription") }
        : { title: t("checkoutTitle"), description: t("checkoutDescription") };
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title={heading.title} description={heading.description} />
      {sp.canceled && (
        <Alert variant="warning">
          <AlertDescription>{t("canceled")}</AlertDescription>
        </Alert>
      )}
      {!journeyOpen && (
        <Alert variant="info" data-testid="payments-not-open">
          <AlertTitle>{t("notConfiguredTitle")}</AlertTitle>
          <AlertDescription>{t("notConfiguredText")}</AlertDescription>
        </Alert>
      )}
      {journeyOpen && !billingReady && (
        <Alert variant="destructive">
          <AlertTitle>{t("notConfiguredTitle")}</AlertTitle>
          <AlertDescription>{t("notConfiguredText")}</AlertDescription>
        </Alert>
      )}
      {firstCharge && (
        <Alert variant="info" data-testid="first-charge">
          <AlertTitle>{t("convertFirstCharge", { firstCharge })}</AlertTitle>
          <AlertDescription>{t("convertTrialNote")}</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader>
          <CardTitle>{t("summary")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">{t("job")}</dt>
              <dd className="font-medium">{job.title}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("market")}</dt>
              <dd className="font-medium">{[loc?.city, countryName(loc?.country_code)].filter(Boolean).join(", ")}</dd>
            </div>
          </dl>
          {price && !taxUnavailable && (
            <dl className="divide-y divide-border rounded-lg border border-border" data-testid="order-summary">
              <div className="flex items-baseline justify-between gap-4 px-4 py-2.5">
                <dt className="text-muted-foreground">{t("summaryNet")}</dt>
                <dd className="font-medium tabular-nums" data-testid="summary-net">
                  {money(net)} <span className="text-xs font-normal text-muted-foreground">{t("perMonth")}</span>
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 px-4 py-2.5">
                <dt className="text-muted-foreground">{taxLabel}</dt>
                <dd className="font-medium tabular-nums" data-testid="summary-tax">
                  {money(taxMinor)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 bg-muted/40 px-4 py-3">
                <dt className="font-semibold">{t("summaryTotal")}</dt>
                <dd className="text-lg font-bold text-primary tabular-nums" data-testid="summary-total">
                  {money(total)} <span className="text-sm font-normal text-muted-foreground">{t("perMonth")}</span>
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 px-4 py-2.5">
                <dt className="text-muted-foreground">{t("summaryFirstCharge")}</dt>
                <dd className="text-end font-medium">{firstCharge ?? t("summaryFirstChargeNow")}</dd>
              </div>
            </dl>
          )}
          {price && taxUnavailable && decision.kind === "unavailable" && (
            <Alert variant="warning" data-testid="tax-unavailable">
              <AlertTitle>{t("taxUnavailableTitle")}</AlertTitle>
              <AlertDescription>
                {t(`taxUnavailable.${decision.reason}`)} {t("taxUnavailableNoCharge", { price: money(price.unit_amount) })}
              </AlertDescription>
            </Alert>
          )}
          <ul className="list-disc space-y-1 ps-5 text-muted-foreground">
            <li>{t("billingCurrencyNote", { currency: price?.currency ?? "" })}</li>
            <li>{t("renewal")}</li>
            <li>{t("cancellation")}</li>
            <li>{mode === "convert" ? t("convertActivation") : t("activation")}</li>
          </ul>
          {journeyOpen ? (
            <CheckoutForm
              jobId={job.id}
              disabled={!billingReady || !price || taxUnavailable}
              chargeConsent={firstCharge && price ? t("convertConsent", { price: money(total), firstCharge }) : null}
              submitLabel={mode === "convert" ? t("convertButton") : mode === "reactivate" ? t("reactivateButton") : t("payButton")}
            />
          ) : (
            <Button asChild variant="outline">
              <Link href={`/employer/jobs/${job.id}`}>{t("backToJob")}</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
