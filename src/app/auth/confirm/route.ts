import type { EmailOtpType } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { redirectToPath } from "@/lib/http/redirect";
import { createClient } from "@/lib/supabase/server";
import { routing } from "@/i18n/routing";

const ALLOWED_TYPES: EmailOtpType[] = ["email", "signup", "recovery", "email_change", "invite", "magiclink"];
const TOKEN_HASH = /^[A-Za-z0-9_-]{8,200}$/;
/** Authorization code of Supabase's own links (PKCE): a UUID. */
const CODE = /^[A-Za-z0-9-]{8,200}$/;

/**
 * Two kinds of e-mail links arrive here:
 * - the Tamurt Jobs templates (supabase/templates): `?token_hash=…&type=…&locale=…`;
 * - Supabase's default templates ({{ .ConfirmationURL }}), still in use until the Tamurt
 *   templates are applied to a project: Supabase checks the token itself, then sends the visitor
 *   here with `?code=…` (plus the `type` and `locale` hints of the address the application gave).
 */
function readLink(values: { get(name: string): FormDataEntryValue | null }) {
  const tokenHash = String(values.get("token_hash") ?? "");
  const type = String(values.get("type") ?? "") as EmailOtpType;
  const code = String(values.get("code") ?? "");
  const requested = String(values.get("locale") ?? "");
  const locale = (routing.locales as readonly string[]).includes(requested) ? requested : routing.defaultLocale;
  const validToken = TOKEN_HASH.test(tokenHash) && ALLOWED_TYPES.includes(type);
  const validCode = !validToken && CODE.test(code);
  return { tokenHash, type, code, locale, validToken, validCode };
}

/**
 * Mail security filters (Microsoft Defender Safe Links, antivirus, previews) open links
 * before the person does: using the one-time token or code here would use it up, and the person
 * would then land on « link expired ». Both are therefore only used after a click on the
 * confirmation page (POST below).
 */
export async function GET(request: NextRequest) {
  const { tokenHash, type, code, locale, validToken, validCode } = readLink(request.nextUrl.searchParams);
  if (validToken) return redirectToPath(`/${locale}/confirm?${new URLSearchParams({ token_hash: tokenHash, type })}`);
  if (validCode) return redirectToPath(`/${locale}/confirm?${new URLSearchParams({ code, type: type === "recovery" ? "recovery" : "email" })}`);
  return redirectToPath(`/${locale}/login?error=link_invalid`);
}

/** The person's click on the confirmation page: verifies the token (or code) and opens the session. */
export async function POST(request: NextRequest) {
  const { tokenHash, type, code, locale, validToken, validCode } = readLink(await request.formData());
  // Only from our own confirmation page (another site cannot post a token in the visitor's name).
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return redirectToPath(`/${locale}/login?error=link_invalid`, 303);

  if (validToken) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return redirectToPath(type === "recovery" ? `/${locale}/reset-password` : `/${locale}/welcome`, 303);
  }
  if (validCode) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // auth-js (2.118) adds `redirectType: "recovery"` for a password-reset code, without typing it.
      const recovery = (data as { redirectType?: string | null }).redirectType === "recovery" || type === "recovery";
      return redirectToPath(recovery ? `/${locale}/reset-password` : `/${locale}/welcome`, 303);
    }
    // Supabase had already confirmed the address before sending the visitor here; the session
    // cannot be opened when the link is used twice or in another browser than the one of the
    // sign-up. The person is told so and signs in.
    if (type !== "recovery") return redirectToPath(`/${locale}/login?error=link_used`, 303);
  }
  return redirectToPath(`/${locale}/login?error=link_invalid`, 303);
}
