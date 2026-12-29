"use client";

import { Loader2, Mail, MapPin, Phone, RefreshCw, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PageHeader, inputClass } from "@/components/ui";
import { HTML_LANG } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import {
  adminListBusinessLeads, adminUpdateBusinessLead, LEAD_STATUSES, SEGMENT_LABELS, STATUS_LABELS, type AdminLeadRow, type LeadStatus,
} from "@/lib/businessLeads";
import { fetchIsAdmin } from "@/lib/manualPayments";

const REFRESH_MS = 60_000;
type Tab = LeadStatus | "all";
const TABS: { status: Tab; label: string }[] = [
  ...LEAD_STATUSES.map((status) => ({ status, label: STATUS_LABELS[status] })),
  { status: "all", label: "Все" },
];

/** Owner's B2B lead queue from /business: call or email, move through statuses, keep notes. */
export function AdminLeads() {
  const { t, href, lang } = useI18n();
  const { user, ready } = useAuth();
  const locale = HTML_LANG[lang];
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("new");
  const [rows, setRows] = useState<AdminLeadRow[] | null>(null);
  const [newCount, setNewCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!user) { setAdmin(false); return; }
    let cancelled = false;
    fetchIsAdmin().then((value) => { if (!cancelled) setAdmin(value); });
    return () => { cancelled = true; };
  }, [user, ready]);

  const load = useCallback(async (status: Tab) => {
    setLoading(true); setError(null);
    try {
      const list = await adminListBusinessLeads(status);
      setRows(list);
      const fresh = status === "new" ? list : await adminListBusinessLeads("new");
      setNewCount(fresh.length);
    } catch {
      setError("Не удалось загрузить заявки. Попробуйте обновить.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!admin) return;
    void load(tab);
    const timer = setInterval(() => { if (document.visibilityState === "visible") void load(tab); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [admin, tab, load]);

  async function save(row: AdminLeadRow, patch: { status?: LeadStatus; notes?: string }) {
    setNotice(null);
    try {
      const ok = await adminUpdateBusinessLead(row.id, patch);
      if (!ok) { setNotice(t("Не удалось сохранить. Попробуйте ещё раз.")); return; }
      setNotice(t("Сохранено: %@", row.company));
      await load(tab);
    } catch {
      setNotice(t("Не удалось сохранить. Попробуйте ещё раз."));
    }
  }

  const header = <PageHeader eyebrow="Admin" title={t("Заявки бизнеса")} />;

  if (!ready || admin === null) {
    return <>{header}<div className="flex justify-center py-10"><Loader2 className="animate-spin text-slate" /></div></>;
  }
  if (!user) {
    return (
      <>{header}
        <Link href={`${href("/login")}?next=${encodeURIComponent(href("/admin/leads"))}`}
          className="flex h-12 items-center justify-center rounded-2xl bg-brand font-semibold text-white">{t("Войти")}</Link>
      </>
    );
  }
  if (!admin) {
    return (
      <>{header}
        <p className="flex items-center gap-2.5 rounded-2xl bg-card p-4 text-[15px] font-semibold">
          <ShieldAlert size={18} className="shrink-0 text-red-600" />{t("Нет доступа")}
        </p>
      </>
    );
  }

  const time = (value: Date) => value.toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <>
      {header}
      <div className="flex items-center gap-2">
        <div className="-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 pb-1">
          {TABS.map((item) => (
            <button key={item.status} type="button" onClick={() => { setTab(item.status); setRows(null); }}
              aria-pressed={tab === item.status}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[14px] font-semibold ${tab === item.status ? "bg-brand text-white" : "bg-card text-ink"}`}>
              {t(item.label)}
              {item.status === "new" && newCount > 0 && (
                <span className={`min-w-5 rounded-full px-1.5 text-[12px] ${tab === "new" ? "bg-white/25" : "bg-brand text-white"}`}>{newCount}</span>
              )}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => void load(tab)} aria-label={t("Обновить")}
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-card text-slate">
          <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {notice && <p role="status" className="rounded-2xl bg-brand-soft p-3 text-[14px] font-semibold text-brand">{notice}</p>}
      {error && <p role="alert" className="rounded-2xl bg-red-600/10 p-3 text-[14px] text-red-600">{t(error)}</p>}

      {rows === null ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin text-slate" /></div>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-[14px] text-slate">{t("Заявок нет.")}</p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((row) => <LeadCard key={`${row.id}:${row.status}:${row.notes ?? ""}`} row={row} time={time} onSave={save} />)}
        </ul>
      )}
    </>
  );
}

function LeadCard({ row, time, onSave }: {
  row: AdminLeadRow; time: (value: Date) => string; onSave: (row: AdminLeadRow, patch: { status?: LeadStatus; notes?: string }) => Promise<void>;
}) {
  const { t } = useI18n();
  const [notes, setNotes] = useState(row.notes ?? "");
  const [saving, setSaving] = useState(false);
  const dirty = notes.trim() !== (row.notes ?? "");

  async function run(patch: { status?: LeadStatus; notes?: string }) {
    setSaving(true);
    try { await onSave(row, patch); } finally { setSaving(false); }
  }

  return (
    <li className="space-y-3 rounded-2xl border border-line bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-[17px] font-bold">{row.company}</p>
          <p className="break-words text-[14px] text-ink/85">{row.contactName}</p>
        </div>
        <p className="shrink-0 text-[12px] text-slate">{time(row.createdAt)}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {row.phone && (
          <a href={`tel:${row.phone}`} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald px-3.5 text-[14px] font-semibold text-white">
            <Phone size={15} aria-hidden />{row.phone}
          </a>
        )}
        {row.email && (
          <a href={`mailto:${row.email}`} className="inline-flex h-10 min-w-0 max-w-full items-center gap-1.5 rounded-xl bg-brand-soft px-3.5 text-[14px] font-semibold text-brand">
            <Mail size={15} className="shrink-0" aria-hidden /><span className="truncate">{row.email}</span>
          </a>
        )}
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
        <dt className="text-slate">{t("Тип организации")}</dt><dd className="font-semibold">{t(SEGMENT_LABELS[row.segment] ?? row.segment)}</dd>
        <dt className="text-slate">{t("Иностранцев")}</dt><dd className="font-semibold">{row.sizeBucket}</dd>
        {row.city && <><dt className="text-slate">{t("Город")}</dt><dd className="inline-flex items-center gap-1"><MapPin size={12} aria-hidden />{row.city}</dd></>}
        {row.source && <><dt className="text-slate">{t("Источник")}</dt><dd className="break-all text-slate">{row.source}</dd></>}
      </dl>
      {row.comment && <p className="whitespace-pre-wrap break-words rounded-xl bg-canvas p-3 text-[14px] dark:bg-white/[0.04]">{row.comment}</p>}

      <label className="block space-y-1.5">
        <span className="text-[13px] font-semibold text-ink/80">{t("Статус")}</span>
        <select className={inputClass} value={row.status} disabled={saving}
          onChange={(event) => void run({ status: event.target.value as LeadStatus })}>
          {LEAD_STATUSES.map((status) => <option key={status} value={status}>{t(STATUS_LABELS[status])}</option>)}
        </select>
      </label>
      <label className="block space-y-1.5">
        <span className="text-[13px] font-semibold text-ink/80">{t("Заметки")}</span>
        <textarea className={`${inputClass} h-auto min-h-20 py-2.5`} value={notes} maxLength={4000} rows={2}
          onChange={(event) => setNotes(event.target.value)} />
      </label>
      {dirty && (
        <button type="button" disabled={saving} onClick={() => void run({ notes })}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand text-[15px] font-semibold text-white disabled:opacity-50">
          {saving ? <Loader2 size={18} className="animate-spin" /> : t("Сохранить заметку")}
        </button>
      )}
    </li>
  );
}
