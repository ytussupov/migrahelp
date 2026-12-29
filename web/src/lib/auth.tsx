"use client";

import type { Session, User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";
import { captureAttribution } from "./attribution";
import { startCloudSync } from "./cloudSync";
import { redeemPendingReferral } from "./growth";
import { syncSessionHint } from "./sessionHint";
import { supabase } from "./supabase";

type AuthState = { session: Session | null; user: User | null; ready: boolean };
const AuthContext = createContext<AuthState>({ session: null, user: null, ready: false });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, user: null, ready: false });

  useEffect(() => {
    captureAttribution();
    const client = supabase();
    client.auth.getSession().then(({ data }) => setState({ session: data.session, user: data.session?.user ?? null, ready: true }));
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      setState({ session, user: session?.user ?? null, ready: true });
    });
    const stopSync = startCloudSync();
    return () => { listener.subscription.unsubscribe(); stopSync(); };
  }, []);

  useEffect(() => { if (state.ready) syncSessionHint(!!state.session); }, [state.ready, state.session]);
  // Invite code saved from /r/<code> or ?ref= is redeemed once the (new) account has a session.
  useEffect(() => { if (state.user) void redeemPendingReferral(state.user); }, [state.user]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
