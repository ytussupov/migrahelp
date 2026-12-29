"use client";

import { useCallback, useEffect, useState } from "react";
import { onLocalChange, readLocal, writeLocal } from "./cloudSync";

/** JSON value in localStorage that re-renders on local or synced changes. */
export function useStoredValue<T>(key: string, fallback: T): [T, (value: T) => void] {
  const parse = useCallback((raw: string | null): T => {
    if (raw === null) return fallback;
    try { return JSON.parse(raw) as T; } catch { return fallback; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    setValue(parse(readLocal(key)));
    return onLocalChange((changed) => { if (changed === key) setValue(parse(readLocal(key))); });
  }, [key, parse]);
  const update = useCallback((next: T) => { setValue(next); writeLocal(key, JSON.stringify(next)); }, [key]);
  return [value, update];
}
