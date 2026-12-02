import { createTranslator } from "next-intl";
import fr from "../../../messages/fr.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import de from "../../../messages/de.json";
import it from "../../../messages/it.json";
import pt from "../../../messages/pt.json";
import nl from "../../../messages/nl.json";
import ar from "../../../messages/ar.json";
import kab from "../../../messages/kab.json";
import kabTfng from "../../../messages/kab-tfng.json";
import { interpolate, renderEmail, type EmailContent, type RenderedEmail } from "./render";
import { offerFirstPaidDay, offerLastDay } from "../billing/offer";

const MESSAGES = { fr, en, es, de, it, pt, nl, ar, kab, "kab-tfng": kabTfng } as const;
type Locale = keyof typeof MESSAGES;

export const EMAIL_TEMPLATES = [
  "application_submitted",
  "new_application",
  "application_status_changed",
  "job_alert_digest",
  "company_verification_result",
  "job_moderation_result",
  "job_published",
  "payment_failed",
  "job_suspended_payment",
  "job_expired",
  "free_period_ending",
  "free_period_ended",
  "account_suspended",
  "company_suspension",
  "privacy_request_update",
  "identity_reveal_requested",
  "identity_reveal_answered",
  "report_decision",
  "anonymized_cv_recheck",
] as const;
export type EmailTemplate = (typeof EMAIL_TEMPLATES)[number];

export interface TemplateOverride {
  subject: string;
  body: string;
}

type Payload = Record<string, unknown>;
type Translator = ReturnType<typeof createTranslator<typeof fr, "emails">>;
type Enums = ReturnType<typeof createTranslator<typeof fr, "enums">>;

interface Ctx {
  t: Translator;
  te: Enums;
  p: Payload;
  url: (path: string) => string;
  locale: Locale;
  /** Online payment is open (false on the production site before Stripe live): no invitation to subscribe. */
  paymentsOpen: boolean;
}

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));

const DEFINITIONS: Record<EmailTemplate, (c: Ctx) => Omit<EmailContent, "locale" | "footer">> = {
  application_submitted: ({ t, p, url }) => ({
    subject: t("application_submitted.subject", { job: s(p.job_title) }),
    paragraphs: [t("application_submitted.body", { job: s(p.job_title), company: s(p.company_name) })],
    cta: { label: t("application_submitted.cta"), url: url("/candidate/applications") },
  }),
  new_application: ({ t, p, url }) => ({
    subject: t("new_application.subject", { job: s(p.job_title) }),
    paragraphs: [t("new_application.body", { job: s(p.job_title) })],
    cta: { label: t("new_application.cta"), url: url(`/employer/jobs/${s(p.job_id)}/applications`) },
  }),
  application_status_changed: ({ t, te, p, url }) => {
    const status = s(p.status) as "viewed" | "shortlisted" | "rejected" | "hired" | "job_closed";
    return {
      subject: t("application_status_changed.subject", { job: s(p.job_title), status: te(`applicationStatus.${status}`) }),
      paragraphs: [t(`application_status_changed.body_${status}`, { job: s(p.job_title), company: s(p.company_name) })],
      cta: { label: t("application_status_changed.cta"), url: url("/candidate/applications") },
    };
  },
  job_alert_digest: ({ t, p, url }) => {
    const jobs = (Array.isArray(p.jobs) ? p.jobs : []) as Array<{ title: string; company: string; city: string; path: string }>;
    return {
      subject: t("job_alert_digest.subject", { count: jobs.length, name: s(p.alert_name) }),
      paragraphs: [t("job_alert_digest.body", { name: s(p.alert_name) }), t("job_alert_digest.manage")],
      items: jobs.slice(0, 20).map((j) => ({ title: j.title, subtitle: [j.company, j.city].filter(Boolean).join(" · "), url: url(j.path) })),
      cta: { label: t("job_alert_digest.cta"), url: url(`/jobs${s(p.query) ? `?${s(p.query)}` : ""}`) },
    };
  },
  company_verification_result: ({ t, p, url }) => {
    const outcome = s(p.outcome) as "verified" | "rejected" | "manual_review";
    const paragraphs = [t(`company_verification_result.body_${outcome}`, { company: s(p.company_name) })];
    if (p.message) paragraphs.push(t("company_verification_result.reason", { message: s(p.message) }));
    return {
      subject: t(`company_verification_result.subject_${outcome}`, { company: s(p.company_name) }),
      paragraphs,
      cta: { label: t("company_verification_result.cta"), url: url("/employer/verification") },
    };
  },
  job_moderation_result: ({ t, p, url }) => {
    const decision = s(p.decision) as "approve" | "reject" | "suspend" | "reinstate";
    const paragraphs = [t(`job_moderation_result.body_${decision}`, { job: s(p.job_title) })];
    if (p.reason) paragraphs.push(t("job_moderation_result.reason", { reason: s(p.reason) }));
    return {
      subject: t(`job_moderation_result.subject_${decision}`, { job: s(p.job_title) }),
      paragraphs,
      cta: { label: t("job_moderation_result.cta"), url: url(`/employer/jobs/${s(p.job_id)}`) },
    };
  },
  job_published: ({ t, p, url }) => ({
    subject: t("job_published.subject", { job: s(p.job_title) }),
    paragraphs: [t("job_published.body", { job: s(p.job_title) })],
    cta: { label: t("job_published.cta"), url: url(`/jobs/${s(p.job_path)}`) },
  }),
  payment_failed: ({ t, p, url }) => ({
    subject: t("payment_failed.subject", { job: s(p.job_title) }),
    paragraphs: [t("payment_failed.body", { job: s(p.job_title), days: Number(p.grace_days ?? 3) })],
    cta: { label: t("payment_failed.cta"), url: url("/employer/billing") },
  }),
  job_suspended_payment: ({ t, p, url }) => ({
    subject: t("job_suspended_payment.subject", { job: s(p.job_title) }),
    paragraphs: [t("job_suspended_payment.body", { job: s(p.job_title) })],
    cta: { label: t("job_suspended_payment.cta"), url: url("/employer/billing") },
  }),
  job_expired: ({ t, p, url }) => ({
    subject: t("job_expired.subject", { job: s(p.job_title) }),
    paragraphs: [t("job_expired.body", { job: s(p.job_title) })],
    cta: { label: t("job_expired.cta"), url: url("/employer/jobs") },
  }),
  // Offre de lancement : rappel J-30 / J-7 (date de fin de la gratuité dans la charge utile).
  free_period_ending: ({ t, p, url, locale, paymentsOpen }) => {
    const until = s(p.free_until) || "2027-01-01T00:00:00+01:00";
    const lastDay = offerLastDay(until, locale);
    const startDay = offerFirstPaidDay(until, locale);
    return {
      subject: t("free_period_ending.subject", { lastDay }),
      paragraphs: [
        t("free_period_ending.body", { lastDay, days: Math.max(1, Number(p.days_left ?? 1)) }),
        paymentsOpen ? t("free_period_ending.body2", { startDay }) : t("free_period_ending.body2PaymentsClosed", { startDay }),
      ],
      cta: { label: t("free_period_ending.cta"), url: url("/employer/jobs") },
    };
  },
  // Offre de lancement terminée : l'annonce est en pause (ni supprimée, ni prélevée).
  free_period_ended: ({ t, p, url, paymentsOpen }) => ({
    subject: t("free_period_ended.subject", { job: s(p.job_title) }),
    paragraphs: [t("free_period_ended.body", { job: s(p.job_title) }), paymentsOpen ? t("free_period_ended.body2") : t("free_period_ended.body2PaymentsClosed")],
    cta: { label: paymentsOpen ? t("free_period_ended.cta") : t("free_period_ended.ctaPaymentsClosed"), url: url(`/employer/jobs/${s(p.job_id)}`) },
  }),
  account_suspended: ({ t, p }) => ({
    subject: t("account_suspended.subject"),
    paragraphs: [t("account_suspended.body"), ...(p.reason ? [t("account_suspended.reason", { reason: s(p.reason) })] : [])],
  }),
  company_suspension: ({ t, p, url }) => {
    const suspended = p.suspended === true;
    const company = s(p.company_name);
    return {
      subject: suspended ? t("company_suspension.subjectSuspended", { company }) : t("company_suspension.subjectReinstated", { company }),
      paragraphs: suspended
        ? [t("company_suspension.suspended"), ...(p.reason ? [t("company_suspension.reason", { reason: s(p.reason) })] : [])]
        : [t("company_suspension.reinstated")],
      cta: { label: t("company_suspension.cta"), url: url("/employer") },
    };
  },
  // To the candidate: a recruiter asks to lift the anonymity of an application.
  identity_reveal_requested: ({ t, p, url }) => ({
    subject: t("identity_reveal_requested.subject", { job: s(p.job_title) }),
    paragraphs: [t("identity_reveal_requested.body", { job: s(p.job_title), company: s(p.company_name), days: Number(p.days ?? 14) })],
    cta: { label: t("identity_reveal_requested.cta"), url: url("/candidate/applications") },
  }),
  // To the recruiters: the answer, under the alias only (no personal data in e-mails).
  identity_reveal_answered: ({ t, p, url }) => {
    const outcome = (["accepted", "refused", "revoked"].includes(s(p.outcome)) ? s(p.outcome) : "accepted") as "accepted" | "refused" | "revoked";
    return {
      subject: t(`identity_reveal_answered.subject_${outcome}`, { alias: s(p.alias) }),
      paragraphs: [t(`identity_reveal_answered.body_${outcome}`, { alias: s(p.alias), job: s(p.job_title) })],
      cta: { label: t("identity_reveal_answered.cta"), url: url(`/employer/applications/${s(p.application_id)}`) },
    };
  },
  // To the candidate: an anonymised CV approved before the current checks goes back to review.
  anonymized_cv_recheck: ({ t, p, url }) => ({
    subject: t("anonymized_cv_recheck.subject"),
    paragraphs: [t("anonymized_cv_recheck.body")],
    cta: { label: t("anonymized_cv_recheck.cta"), url: url(/^[0-9a-f-]{36}$/.test(s(p.version_id)) ? `/candidate/resumes/${s(p.version_id)}/anonymized` : "/candidate/resumes") },
  }),
  report_decision: ({ t, p }) => ({
    subject: t("report_decision.subject"),
    paragraphs: [
      t(p.status === "resolved" ? "report_decision.body_resolved" : "report_decision.body_dismissed", { job: s(p.job_title), reference: s(p.reference) }),
      t("report_decision.contest"),
    ],
  }),
  privacy_request_update: ({ t, te, p, url }) => ({
    subject: t("privacy_request_update.subject"),
    paragraphs: [
      t("privacy_request_update.body", {
        type: te(`privacyRequestType.${s(p.type) as "export"}`),
        status: te(`privacyRequestStatus.${s(p.status) as "completed"}`),
      }),
      ...(p.response ? [s(p.response)] : []),
    ],
    cta: { label: t("privacy_request_update.cta"), url: url("/candidate/privacy") },
  }),
};

export function isEmailTemplate(name: string): name is EmailTemplate {
  return (EMAIL_TEMPLATES as readonly string[]).includes(name);
}

export function buildEmail(
  template: EmailTemplate,
  localeInput: string,
  payload: Payload,
  opts: { siteUrl: string; firstName?: string | null; override?: TemplateOverride | null; paymentsOpen?: boolean },
): RenderedEmail {
  const locale: Locale = (localeInput in MESSAGES ? localeInput : "fr") as Locale;
  const messages = MESSAGES[locale] as typeof fr;
  const t = createTranslator({ locale, messages, namespace: "emails" });
  const te = createTranslator({ locale, messages, namespace: "enums" });
  const url = (path: string) => new URL(`/${locale}${path.startsWith("/") ? path : `/${path}`}`, opts.siteUrl).toString();
  const def = DEFINITIONS[template]({ t, te, p: payload, url, locale, paymentsOpen: opts.paymentsOpen ?? true });
  const greeting = opts.firstName ? t("greeting", { name: opts.firstName }) : t("greetingNoName");

  let subject = def.subject;
  let paragraphs = def.paragraphs;
  if (opts.override) {
    const vars: Payload = { ...payload, first_name: opts.firstName ?? "", site_url: opts.siteUrl };
    subject = interpolate(opts.override.subject, vars, false).trim() || subject;
    paragraphs = interpolate(opts.override.body, vars, false)
      .split(/\n{2,}/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return renderEmail({
    locale,
    subject,
    paragraphs: [greeting, ...paragraphs],
    items: def.items,
    cta: def.cta,
    footer: t("footer"),
  });
}

/**
 * Short form of a notification for the in-app list: the e-mail's subject as title and its
 * button as link (a path of this site, in the visitor's language). Null for unknown types.
 */
export function describeNotification(
  template: string,
  localeInput: string,
  payload: Payload,
  paymentsOpen = true,
): { title: string; href: string | null; action: string | null } | null {
  if (!isEmailTemplate(template)) return null;
  const locale: Locale = (localeInput in MESSAGES ? localeInput : "fr") as Locale;
  const messages = MESSAGES[locale] as typeof fr;
  const t = createTranslator({ locale, messages, namespace: "emails" });
  const te = createTranslator({ locale, messages, namespace: "enums" });
  const url = (path: string) => `/${locale}${path.startsWith("/") ? path : `/${path}`}`;
  try {
    const def = DEFINITIONS[template]({ t, te, p: payload, url, locale, paymentsOpen });
    return { title: def.subject, href: def.cta?.url ?? null, action: def.cta?.label ?? null };
  } catch {
    return null;
  }
}
