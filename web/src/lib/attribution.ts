"use client";

/**
 * First-touch attribution and pending referral codes, kept in this browser's localStorage only (nothing is sent
 * anywhere until a signup event, where the short `source` label goes to Vercel Analytics).
 */

const ATTRIBUTION_KEY = "migrahelp.attribution.v1";
const REFERRAL_KEY = "migrahelp.referral.pending";
const REFERRAL_CODE = /^[A-Z0-9]{4,16}$/;

type Attribution = { source: string; medium?: string; campaign?: string; landing: string; at: string };

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch { return null; }
}

function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode / storage blocked */ }
}

const clean = (value: string | null, max = 60) => (value ?? "").trim().toLowerCase().replace(/[^a-z0-9._\-]/g, "").slice(0, max);

export function normalizeReferralCode(value: string | null | undefined): string | null {
  const code = (value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return REFERRAL_CODE.test(code) ? code : null;
}

/** Runs once per page load (AuthProvider): remembers the first visit's source and any `?ref=` invite code. */
export function captureAttribution() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const ref = normalizeReferralCode(url.searchParams.get("ref"));
  if (ref) storePendingReferral(ref);
  if (read<Attribution>(ATTRIBUTION_KEY)) return;

  const utm = clean(url.searchParams.get("utm_source"));
  let source = utm ? `utm:${utm}` : ref ? "referral" : "";
  if (!source && document.referrer) {
    try {
      const host = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (host && host !== window.location.hostname.replace(/^www\./, "")) source = `ref:${clean(host, 80)}`;
    } catch { /* ignore malformed referrer */ }
  }
  write(ATTRIBUTION_KEY, {
    source: source || "direct",
    medium: clean(url.searchParams.get("utm_medium")) || undefined,
    campaign: clean(url.searchParams.get("utm_campaign")) || undefined,
    landing: url.pathname.slice(0, 120),
    at: new Date().toISOString(),
  } satisfies Attribution);
}

/** Short first-touch label for analytics events, e.g. "utm:telegram", "ref:google.com", "referral", "direct". */
export function attributionSource(): string {
  const stored = read<Attribution>(ATTRIBUTION_KEY);
  if (!stored) return "unknown";
  return stored.campaign ? `${stored.source}/${stored.campaign}`.slice(0, 120) : stored.source;
}

export function storePendingReferral(code: string) {
  const normalized = normalizeReferralCode(code);
  if (normalized) write(REFERRAL_KEY, { code: normalized, at: Date.now() });
}

/** The invite code saved from a /r/<code> link or `?ref=` (expires after 30 days). */
export function pendingReferral(): string | null {
  const stored = read<{ code: string; at: number }>(REFERRAL_KEY);
  if (!stored || Date.now() - stored.at > 30 * 86_400_000) return null;
  return normalizeReferralCode(stored.code);
}

export function clearPendingReferral() {
  try { localStorage.removeItem(REFERRAL_KEY); } catch { /* ignore */ }
}
