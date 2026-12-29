"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

/** True when the signed-in user has an active or trialing subscription (table `subscriptions`, RLS: own rows). */
export function useIsPremium(): boolean {
  const { user } = useAuth();
  const [premium, setPremium] = useState(false);
  useEffect(() => {
    if (!user) { setPremium(false); return; }
    let cancelled = false;
    supabase().from("subscriptions").select("status,current_period_end").eq("owner_id", user.id).in("status", ["active", "trialing"]).limit(5)
      .then(({ data }) => {
        if (cancelled) return;
        const now = Date.now();
        setPremium(!!data?.some((row) => !row.current_period_end || Date.parse(row.current_period_end) > now));
      });
    return () => { cancelled = true; };
  }, [user]);
  return premium;
}
