"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

let client: SupabaseClient<Database> | null = null;

/** The browser's Supabase client. Sessions live in localStorage, so the app opens signed in
 *  without a network round-trip (important on weak signal). */
export function supabase(): SupabaseClient<Database> {
  if (!client) {
    client = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          // Sign-in links land on /auth/callback, which reads the tokens itself: either signs this
          // browser in or hands the session to the app that asked for it (see lib/handoff.ts).
          detectSessionInUrl: false,
          // Implicit flow: a link opened in Safari works without the code verifier that the
          // home-screen app keeps in its own, separate storage.
          flowType: "implicit",
        },
      },
    );
  }
  return client;
}

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
