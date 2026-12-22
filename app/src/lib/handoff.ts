"use client";

import { supabase } from "./supabase/client";

/** Sign-in handoff between the place that asked for a sign-in link and the place that opens it.
 *
 *  The home-screen app and Safari keep separate storage: a link tapped in Mail opens Safari, which
 *  would sign Safari in, not the app. So the app puts a random secret in the link. The callback page
 *  checks it: the same browser simply signs in; any other browser parks its refresh token under the
 *  secret (server side, 15 minutes, one use) and the waiting app picks it up. The same works across
 *  devices: ask on a laptop, tap the link on a phone. */

const KEY = "countess:handoff";
const TTL = 15 * 60 * 1000;

interface Pending {
  secret: string;
  email: string;
  at: number;
}

/** A resend for the same address keeps the secret, so whichever email gets tapped still works. */
export function startHandoff(email: string): string {
  const pending = pendingHandoff();
  if (pending?.email === email) {
    localStorage.setItem(KEY, JSON.stringify({ ...pending, at: Date.now() } satisfies Pending));
    return pending.secret;
  }
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const secret = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  localStorage.setItem(KEY, JSON.stringify({ secret, email, at: Date.now() } satisfies Pending));
  return secret;
}

export function pendingHandoff(): Pending | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null") as Pending | null;
    return p && Date.now() - p.at < TTL ? p : null;
  } catch {
    return null;
  }
}

export function clearHandoff() {
  localStorage.removeItem(KEY);
}

/** Asks the server once whether the link has been opened elsewhere; signs in if so. */
export async function takeHandoff(secret: string): Promise<boolean> {
  const sb = supabase();
  const { data: token, error } = await sb.rpc("handoff_take", { p_secret: secret });
  if (error || !token) return false;
  const { error: refreshError } = await sb.auth.refreshSession({ refresh_token: token });
  if (refreshError) return false;
  clearHandoff();
  return true;
}
