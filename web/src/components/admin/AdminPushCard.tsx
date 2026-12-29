"use client";

import { useEffect, useState } from "react";
import { BrowserPushCard } from "@/components/notify/BrowserPushCard";
import { useAuth } from "@/lib/auth";
import { fetchIsAdmin } from "@/lib/manualPayments";

/** Owner alerts (Kaspi payment claimed, new business lead) on this device — shown to app admins only. */
export function AdminPushCard() {
  const { user, ready } = useAuth();
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    if (!ready || !user) { setAdmin(false); return; }
    let cancelled = false;
    void fetchIsAdmin().then((value) => { if (!cancelled) setAdmin(value); });
    return () => { cancelled = true; };
  }, [user, ready]);

  if (!admin) return null;
  return (
    <BrowserPushCard source="admin_alerts"
      description="Уведомления о новых оплатах Kaspi и заявках бизнеса придут на это устройство, даже если вкладка закрыта." />
  );
}
