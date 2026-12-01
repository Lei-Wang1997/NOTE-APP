import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { config } from "@/lib/config";
import { createSession } from "@/lib/auth";

/** Step 2: exchange the code for tokens, read the email, check allowlist, create session. */
export async function GET(req: NextRequest) {
  const fail = (code: string) => NextResponse.redirect(new URL(`/login?error=${code}`, req.url));
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const jar = await cookies();
  const expected = jar.get("oauth_state")?.value;
  jar.delete("oauth_state");
  if (!code || !state || state !== expected) return fail("google_state");

  const redirectUri = new URL("/api/auth/google/callback", req.url).toString();
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.google.clientId,
      client_secret: config.google.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) return fail("google_token");
  const tokens = (await tokenRes.json()) as { access_token?: string };
  if (!tokens.access_token) return fail("google_token");

  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!infoRes.ok) return fail("google_userinfo");
  const info = (await infoRes.json()) as { email?: string; email_verified?: boolean; sub?: string };
  const email = info.email?.toLowerCase();
  if (!email || !info.email_verified) return fail("google_email");
  if (!config.allowedEmails.includes(email)) return fail("google_not_allowed");

  await createSession({ sub: info.sub || email, method: "google", email });
  return NextResponse.redirect(new URL("/", req.url));
}
