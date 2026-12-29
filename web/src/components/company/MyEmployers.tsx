"use client";

import { Building2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/account/Modal";
import { Notice, Row } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { companyError, fetchMyCompanies, fetchMyEmployers, leaveCompany, type MyEmployer } from "./api";

/** Profile section: companies I share document deadlines with (revoke consent) + link to my company cabinet. */
export function MyEmployers() {
  const { t, href } = useI18n();
  const { session } = useAuth();
  const userID = session?.user.id ?? null;
  const [employers, setEmployers] = useState<MyEmployer[]>([]);
  const [isMember, setIsMember] = useState(false);
  const [leaving, setLeaving] = useState<MyEmployer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userID) { setEmployers([]); setIsMember(false); return; }
    try {
      const [list, companies] = await Promise.all([fetchMyEmployers(), fetchMyCompanies()]);
      setEmployers(list); setIsMember(companies.length > 0);
    } catch { /* feature not deployed yet or offline: hide the section */ }
  }, [userID]);
  useEffect(() => { void load(); }, [load]);

  async function confirmLeave() {
    if (!leaving) return;
    setBusy(true);
    try { await leaveCompany(leaving.company_id); setEmployers((list) => list.filter((item) => item.company_id !== leaving.company_id)); }
    catch (caught) { setError(companyError(caught)); }
    setLeaving(null); setBusy(false);
  }

  if (!userID || (employers.length === 0 && !isMember)) return null;

  return (
    <section className="space-y-2.5">
      {employers.length > 0 && (
        <>
          <h2 className="px-1 text-[16px] font-bold">{t("Мои работодатели")}</h2>
          <p className="px-1 text-[13px] text-slate">{t("Эти компании видят названия и сроки действия ваших документов, но не сами файлы.")}</p>
          {employers.map((employer) => (
            <div key={employer.company_id} className="flex items-center gap-3 rounded-2xl bg-card p-3.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Building2 size={19} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{employer.company_name}</p>
                <p className="truncate text-[13px] text-slate">{employer.display_name}</p>
              </div>
              <button type="button" onClick={() => setLeaving(employer)} className="shrink-0 text-[14px] font-semibold text-red-600">{t("Отозвать доступ")}</button>
            </div>
          ))}
          {error && <Notice tone="red">{t(error)}</Notice>}
        </>
      )}
      {isMember && <Row icon={Building2} title={t("Кабинет компании")} detail={t("Сроки документов сотрудников")} href={href("/company")} color="#5856d6" />}
      <ConfirmDialog open={!!leaving} title={t("Отозвать доступ?")} busy={busy}
        message={leaving ? t("Компания «%@» перестанет видеть сроки ваших документов.", leaving.company_name) : undefined}
        confirmTitle={t("Отозвать доступ")} onConfirm={() => void confirmLeave()} onClose={() => setLeaving(null)} />
    </section>
  );
}
