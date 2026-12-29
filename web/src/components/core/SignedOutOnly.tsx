"use client";

import { useAuth } from "@/lib/auth";

/**
 * Server-rendered content (indexable) that is hidden once a signed-in session is known. Before hydration the
 * `signed-out-only` class hides it when a stored session exists (see lib/sessionHint.ts), so there is no flash.
 */
export function SignedOutOnly({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const { session, ready } = useAuth();
  if (ready && session) return null;
  return <div className={`signed-out-only ${className}`}>{children}</div>;
}

/** Rendered only for a confirmed signed-in session (client-only content such as the personal dashboard). */
export function SignedInOnly({ children }: { children: React.ReactNode }) {
  const { session, ready } = useAuth();
  return ready && session ? <>{children}</> : null;
}
