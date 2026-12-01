import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { config } from "@/lib/config";

/** Step 1: redirect the browser to Google's consent screen. */
export async function GET(req: NextRequest) {
  if (!config.google.enabled) {
    return NextResponse.redirect(new URL("/login?error=google_disabled", req.url));
  }
  const state = crypto.randomUUID();
  const jar = await cookies();
  jar.set("oauth_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600 });

  const redirectUri = new URL("/api/auth/google/callback", req.url).toString();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", config.google.clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  return NextResponse.redirect(url);
}
