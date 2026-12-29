"use client";

import { BarChart3, CalendarClock, History, LayoutDashboard, ListChecks, Loader2, Settings, UserRoundCog, Users } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { friendlyError } from "@/components/account/api";
import { Button, Card, inputClass, Notice } from "@/components/ui";
import type { OrgRole } from "@/data/business";
import { useI18n } from "@/i18n/client";
import { supabase } from "@/lib/supabase";
import { AuditTab } from "./hr/AuditTab";
import { DeadlinesTab } from "./hr/DeadlinesTab";
import { Drawer } from "./hr/Drawer";
import { EmployeesTab, type ExpiryFilter } from "./hr/EmployeesTab";
import { useOrgData } from "./hr/hrData";
import { OverviewTab } from "./hr/OverviewTab";
import { PersonCard } from "./hr/PersonCard";
import { ReportsTab } from "./hr/ReportsTab";
import { TasksTab } from "./hr/TasksTab";
import { OrgNotifySettings } from "./notify/OrgNotifySettings";
import { orgError, type Organization } from "./orgData";
import { TeamSection } from "./TeamSection";

const TABS = [
  { id: "overview", title: "Обзор", icon: LayoutDashboard },
  { id: "people", title: "Сотрудники", icon: Users },
  { id: "deadlines", title: "Сроки", icon: CalendarClock },
  { id: "tasks", title: "Задачи", icon: ListChecks },
  { id: "team", title: "Команда", icon: UserRoundCog },
  { id: "reports", title: "Отчёты", icon: BarChart3 },
  { id: "audit", title: "Журнал", icon: History },
  { id: "settings", title: "Настройки", icon: Settings },
] as const;
type TabID = (typeof TABS)[number]["id"];
const EXPIRY_FILTERS: ExpiryFilter[] = ["all", "expired", "d7", "d30", "ok", "nodocs"];

/** HR cabinet of one organization. State lives in the URL: `?tab=`, `?person=<id|new>`, `?filter=` (employees). */
export function OrgWorkspace({ org, role, userID, onLeft, onOrgChanged }: {
  org: Organization; role: OrgRole; userID: string; onLeft: () => void; onOrgChanged: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const data = useOrgData(org.id);
  const canEdit = role !== "viewer";

  const tabParam = params.get("tab");
  const tab: TabID = TABS.some((x) => x.id === tabParam) ? (tabParam as TabID) : "overview";
  const filterParam = params.get("filter") as ExpiryFilter | null;
  const filter: ExpiryFilter = filterParam && EXPIRY_FILTERS.includes(filterParam) ? filterParam : "all";
  const personParam = params.get("person");

  const navigate = useCallback((changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) { if (value === null) next.delete(key); else next.set(key, value); }
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  const openPerson = useCallback((id: string | "new") => navigate({ person: id }), [navigate]);
  const goTab = (id: TabID, extra: Record<string, string | null> = {}) => navigate({ tab: id === "overview" ? null : id, filter: null, ...extra });

  const person = personParam && personParam !== "new" ? data.personByID.get(personParam) ?? null : null;
  const drawerOpen = personParam === "new" ? canEdit : !!person;

  return (
    <div className="space-y-5">
      <nav className="-mx-4 overflow-x-auto px-4 print:hidden md:mx-0 md:px-0" aria-label={t("Разделы кабинета")}>
        <div className="flex w-max gap-1 rounded-xl bg-card p-1" role="tablist">
          {TABS.map(({ id, title, icon: Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => goTab(id)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[14px] font-semibold ${tab === id ? "bg-brand text-white" : "text-slate hover:text-ink"}`}>
              <Icon size={15} />{t(title)}
            </button>
          ))}
        </div>
      </nav>

      {data.error && <Notice tone="red">{data.error}</Notice>}
      {data.loading && tab !== "team" && tab !== "settings" && tab !== "audit" ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin text-slate" /></div>
      ) : (
        <>
          {tab === "overview" && <OverviewTab org={org} data={data} onPeople={(f) => goTab("people", { filter: f === "all" ? null : f })}
            onTasks={() => goTab("tasks")} onDeadlines={() => goTab("deadlines")} onOpenPerson={openPerson} />}
          {tab === "people" && <EmployeesTab key={filter} org={org} data={data} canEdit={canEdit} initialExpiry={filter} onOpenPerson={openPerson} />}
          {tab === "deadlines" && <DeadlinesTab org={org} data={data} onOpenPerson={openPerson} />}
          {tab === "tasks" && <TasksTab org={org} data={data} canEdit={canEdit} userID={userID} onOpenPerson={openPerson} />}
          {tab === "team" && <TeamSection org={org} role={role} userID={userID} onLeft={onLeft} />}
          {tab === "reports" && <ReportsTab org={org} data={data} />}
          {tab === "audit" && <AuditTab org={org} data={data} />}
          {tab === "settings" && (
            <div className="space-y-5">
              {/* Mount point: email notification settings (owned by the notifications feature). */}
              <OrgNotifySettings orgId={org.id} role={role} />
              <OrgProfileForm org={org} canEdit={canEdit} onSaved={onOrgChanged} />
            </div>
          )}
        </>
      )}

      <Drawer open={drawerOpen} onClose={() => navigate({ person: null })}
        title={personParam === "new" ? t("Новый сотрудник") : person?.full_name ?? ""}
        subtitle={person ? [person.position_or_program, person.department].filter(Boolean).join(" · ") || undefined : undefined}>
        {drawerOpen && (
          <PersonCard key={personParam ?? ""} org={org} person={person} data={data} canEdit={canEdit}
            onSaved={(saved) => { void data.refresh(); if (personParam === "new") navigate({ person: saved.id }); }}
            onDeleted={() => { navigate({ person: null }); void data.refresh(); }} />
        )}
      </Drawer>
    </div>
  );
}

function OrgProfileForm({ org, canEdit, onSaved }: { org: Organization; canEdit: boolean; onSaved: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState(org.name);
  const [city, setCity] = useState(org.city ?? "");
  const [email, setEmail] = useState(org.contact_email ?? "");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true); setStatus(null);
    const { error } = await supabase().from("organizations").update({
      name: name.trim().slice(0, 120), city: city.trim().slice(0, 80) || null, contact_email: email.trim().slice(0, 254) || null,
    }).eq("id", org.id);
    setBusy(false);
    if (error) { setStatus(t(orgError(error, friendlyError))); return; }
    setStatus(t("Сохранено"));
    onSaved();
  }

  const caption = "text-[13px] font-semibold text-slate";
  return (
    <Card className="space-y-3">
      <p className="text-[16px] font-bold">{t("Организация")}</p>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <fieldset disabled={!canEdit} className="contents">
          <label className="space-y-1 sm:col-span-2"><span className={caption}>{t("Название")}</span>
            <input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} /></label>
          <label className="space-y-1"><span className={caption}>{t("Город")}</span>
            <input maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} /></label>
          <label className="space-y-1"><span className={caption}>{t("Контактный email")}</span>
            <input type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} /></label>
        </fieldset>
        {status && <p className="text-[13px] text-slate sm:col-span-2">{status}</p>}
        {canEdit && <Button type="submit" disabled={busy || !name.trim()} className="sm:w-fit">{busy && <Loader2 size={16} className="animate-spin" />}{t("Сохранить")}</Button>}
      </form>
    </Card>
  );
}
