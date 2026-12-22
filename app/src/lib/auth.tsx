"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "./supabase/client";

interface AuthState {
  session: Session | null;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true });

  useEffect(() => {
    // A sign-in link that landed anywhere but /auth/callback (an old email, or a redirect URL the
    // server didn't accept): send its tokens there, where they are handled.
    const { pathname, search, hash } = window.location;
    if (pathname !== "/auth/callback" && /(^|&|#)(access_token|error_description)=/.test(hash)) {
      window.location.replace(`/auth/callback${search}${hash}`);
      return;
    }
    const sb = supabase();
    // getSession reads localStorage: instant, and works with no signal.
    void sb.auth.getSession().then(({ data }) => setState({ session: data.session, loading: false }));
    const { data } = sb.auth.onAuthStateChange((_event, session) => setState({ session, loading: false }));
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
