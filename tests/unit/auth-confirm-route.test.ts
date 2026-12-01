import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Landing route of the authentication e-mails (/auth/confirm). Two link formats:
 * - Tamurt templates: ?token_hash=…&type=…&locale=… (verifyOtp on click);
 * - Supabase's default templates: Supabase checks the token, then sends the visitor here with
 *   ?code=… (PKCE), plus the type and locale hints of the address given by the application.
 * Opening the link never uses the token or the code (mail filters open links first): only the
 * person's click on the confirmation page does.
 */
vi.mock("server-only", () => ({}));
const auth = { verifyOtp: vi.fn(), exchangeCodeForSession: vi.fn() };
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));
const { GET, POST } = await import("@/app/auth/confirm/route");

const BASE = "https://preprod.example.test";
const get = (query: string) => GET(new NextRequest(`${BASE}/auth/confirm?${query}`));
function post(fields: Record<string, string>, origin = BASE) {
  const body = new URLSearchParams(fields);
  return POST(
    new NextRequest(`${BASE}/auth/confirm`, {
      method: "POST",
      body,
      headers: { "content-type": "application/x-www-form-urlencoded", origin, host: "preprod.example.test" },
    }),
  );
}
const location = (res: Response) => res.headers.get("location");
const CODE = "0b6f3c1e-2d4a-4f5b-9c8d-7e6f5a4b3c2d";

beforeEach(() => vi.clearAllMocks());

describe("Opening the link (GET): nothing is used, the confirmation page asks for one click", () => {
  it("Tamurt template: token and type passed to the page", async () => {
    const res = await get("token_hash=pkce_abcdef123456&type=recovery&locale=es");
    expect(res.status).toBe(307);
    expect(location(res)).toBe("/es/confirm?token_hash=pkce_abcdef123456&type=recovery");
  });

  it("Supabase default template: the code and the type hint go to the page", async () => {
    expect(location(await get(`type=recovery&locale=fr&code=${CODE}`))).toBe(`/fr/confirm?code=${CODE}&type=recovery`);
    // Without hint (older e-mails): treated as an address confirmation.
    expect(location(await get(`code=${CODE}`))).toBe(`/fr/confirm?code=${CODE}&type=email`);
  });

  it("broken or expired links (Supabase adds ?error=… when its check fails): clear message", async () => {
    expect(location(await get("error=access_denied&error_code=otp_expired&type=email&locale=en"))).toBe("/en/login?error=link_invalid");
    expect(location(await get("token_hash=abc&type=recovery"))).toBe("/fr/login?error=link_invalid");
    expect(location(await get("code=%3Cscript%3E"))).toBe("/fr/login?error=link_invalid");
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });
});

describe("The person's click (POST)", () => {
  it("Tamurt template: verifyOtp, then the new password page for a reset", async () => {
    auth.verifyOtp.mockResolvedValueOnce({ error: null });
    const res = await post({ token_hash: "pkce_abcdef123456", type: "recovery", locale: "fr" });
    expect(auth.verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "pkce_abcdef123456" });
    expect([res.status, location(res)]).toEqual([303, "/fr/reset-password"]);
  });

  it("Supabase default template, password reset: the code is exchanged and the person sets a new password", async () => {
    auth.exchangeCodeForSession.mockResolvedValueOnce({ data: { session: {}, user: {}, redirectType: "recovery" }, error: null });
    const res = await post({ code: CODE, type: "recovery", locale: "ar" });
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith(CODE);
    expect([res.status, location(res)]).toEqual([303, "/ar/reset-password"]);
  });

  it("the reset is recognised from Supabase's own answer, even without the type hint", async () => {
    auth.exchangeCodeForSession.mockResolvedValueOnce({ data: { session: {}, user: {}, redirectType: "recovery" }, error: null });
    expect(location(await post({ code: CODE, type: "email", locale: "fr" }))).toBe("/fr/reset-password");
  });

  it("Supabase default template, address confirmation: signed in, welcome page", async () => {
    auth.exchangeCodeForSession.mockResolvedValueOnce({ data: { session: {}, user: {}, redirectType: null }, error: null });
    expect(location(await post({ code: CODE, type: "email", locale: "en" }))).toBe("/en/welcome");
  });

  it("confirmation link used twice or in another browser: the address is confirmed, the person is told to sign in", async () => {
    auth.exchangeCodeForSession.mockResolvedValueOnce({ data: { session: null, user: null }, error: { code: "bad_code_verifier" } });
    expect(location(await post({ code: CODE, type: "email", locale: "fr" }))).toBe("/fr/login?error=link_used");
  });

  it("reset link that cannot be used any more: ask for a new one", async () => {
    auth.exchangeCodeForSession.mockResolvedValueOnce({ data: { session: null, user: null }, error: { code: "flow_state_expired" } });
    expect(location(await post({ code: CODE, type: "recovery", locale: "fr" }))).toBe("/fr/login?error=link_invalid");
  });

  it("a form posted from another site is refused without using anything", async () => {
    const res = await post({ code: CODE, type: "recovery", locale: "fr" }, "https://evil.example");
    expect(location(res)).toBe("/fr/login?error=link_invalid");
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });
});
