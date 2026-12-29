"use client";

import { supabase } from "./supabase";

/**
 * Same device-state sync as the iOS app (table `user_sync`, newest write wins per key), so guide progress,
 * deadlines, reminders and saved places follow the user between iPhone and the website.
 * iOS stores some values as binary JSON ("data" kind, base64); the web keeps them as JSON strings locally.
 */
export const SYNCED_KEYS = [
  "migrahelp.guides.progress",
  "migrahelp.migration-path.progress",
  "migrahelp.city-guide.progress.new-york",
  "migrahelp.city-guide.progress.paris",
  "migrahelp.city-guide.progress.london",
  "migrahelp.city-guide.progress.istanbul",
  "migrahelp.city-guide.progress.dubai",
  "migrahelp.legalization.deadlines.v1",
  "migrahelp.document.reminders",
  "migrahelp.saved_map_place_ids",
  "migrahelp.kz.presence.periods",
  "migrahelp.expenses.v1",
] as const;
export type SyncedKey = (typeof SYNCED_KEYS)[number];

/** Keys iOS writes as Data (base64 of JSON). */
const DATA_KEYS = new Set<string>(["migrahelp.legalization.deadlines.v1", "migrahelp.document.reminders"]);

const META = "migrahelp.sync.meta"; // { owner, updatedAt: {key: iso}, pushed: {key: value} }
type Meta = { owner?: string; updatedAt: Record<string, string>; pushed: Record<string, string> };
const CHANGE_EVENT = "migrahelp:storage";

function readMeta(): Meta {
  try { return { updatedAt: {}, pushed: {}, ...JSON.parse(localStorage.getItem(META) ?? "{}") }; } catch { return { updatedAt: {}, pushed: {} }; }
}
function writeMeta(meta: Meta) { try { localStorage.setItem(META, JSON.stringify(meta)); } catch { /* private mode */ } }

export function readLocal(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

/** Writes a value locally, marks it changed and schedules a push. Components subscribe via `useStoredValue`. */
export function writeLocal(key: string, value: string | null, fromServer = false) {
  try {
    if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
  } catch { /* storage unavailable */ }
  if (!fromServer) {
    const meta = readMeta();
    meta.updatedAt[key] = new Date().toISOString();
    writeMeta(meta);
    schedulePush();
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: key }));
}

export function onLocalChange(listener: (key: string) => void) {
  const handler = (event: Event) => listener((event as CustomEvent<string>).detail);
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

const toServer = (key: string, local: string) =>
  DATA_KEYS.has(key) ? { kind: "data", value: btoa(String.fromCharCode(...new TextEncoder().encode(local))) } : { kind: "string", value: local };
const fromServer = (kind: string, value: string) => {
  if (kind !== "data") return value;
  try { return new TextDecoder().decode(Uint8Array.from(atob(value), (c) => c.charCodeAt(0))); } catch { return null; }
};

let pushTimer: ReturnType<typeof setTimeout> | undefined;
function schedulePush() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { void pushChanged(); }, 1500);
}

async function pushChanged() {
  const { data } = await supabase().auth.getSession();
  const userID = data.session?.user.id;
  const meta = readMeta();
  if (!userID || meta.owner !== userID) return; // wait for the first pull for this account
  const changed = SYNCED_KEYS.flatMap((key) => {
    const local = readLocal(key);
    if (local === null || meta.pushed[key] === local) return [];
    return [{ local, row: { owner_id: userID, key, ...toServer(key, local), updated_at: meta.updatedAt[key] ?? new Date().toISOString() } }];
  });
  if (!changed.length) return;
  const { error } = await supabase().from("user_sync").upsert(changed.map(({ row }) => row), { onConflict: "owner_id,key" });
  if (error) return; // retried on the next change or sign-in
  // Record what was actually sent (an edit made during the request must still be pushed) and keep
  // timestamps written meanwhile: re-read the metadata instead of saving the copy from before the request.
  const latest = readMeta();
  if (latest.owner !== userID) return;
  for (const { local, row } of changed) latest.pushed[row.key] = local;
  writeMeta(latest);
}

async function pullAndMerge(userID: string) {
  const { data, error } = await supabase().from("user_sync").select("key,kind,value,updated_at").eq("owner_id", userID);
  if (error || !data) return;
  const meta = readMeta();
  const otherAccount = !!meta.owner && meta.owner !== userID;
  const remote = new Map(data.map((row) => [row.key as string, row]));
  for (const key of SYNCED_KEYS) {
    const local = readLocal(key);
    const server = remote.get(key);
    if (server) {
      const serverValue = fromServer(server.kind, server.value);
      const localDate = meta.updatedAt[key] ? Date.parse(meta.updatedAt[key]) : 0;
      if (serverValue !== null && (otherAccount || local === null || Date.parse(server.updated_at) >= localDate)) {
        if (serverValue !== local) writeLocal(key, serverValue, true);
        meta.updatedAt[key] = server.updated_at;
        meta.pushed[key] = serverValue;
      }
    } else if (otherAccount && local !== null) {
      writeLocal(key, null, true);
      delete meta.updatedAt[key];
      delete meta.pushed[key];
    }
  }
  meta.owner = userID;
  writeMeta(meta);
  await pushChanged();
}

export function startCloudSync(): () => void {
  const client = supabase();
  // INITIAL_SESSION covers the session restored on load (a separate getSession() call ran a second, concurrent pull).
  const { data } = client.auth.onAuthStateChange((event, session) => {
    if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) void pullAndMerge(session.user.id);
  });
  return () => data.subscription.unsubscribe();
}
