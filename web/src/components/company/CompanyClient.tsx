"use client";

import { Building2, Check, Copy, Download, Link2, Loader2, Plus, Trash2, UserMinus, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/account/Modal";
import { Button, Card, inputClass, Notice, Page, PageHeader, SectionTitle } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { HTML_LANG } from "@/i18n/config";
import { useAuth } from "@/lib/auth";
import {
  companyError, createCompany, createInvite, deadlineStatus, type CompanyInvite, type DeadlineRow, type DeadlineStatus,
  fetchDeadlines, fetchInvites, fetchMyCompanies, type MyCompany, removeEmployee, revokeInvite,
} from "./api";

type Filter = "all" | "soon" | "expired";

const TONE: Record<DeadlineStatus, { color: string; label: string }> = {
  expired: { color: "#dc2626", label: "Просрочено" },
  soon: { color: "#f59e0b", label: "Истекает" },
  ok: { color: "#16a34a", label: "Действует" },
  none: { color: "var(--slate)", label: "Нет документов со сроком" },
};

/** «Кабинет компании»: HR dashboard with invite links and the employees × documents deadline board. */
export function CompanyClient() {
  const { t, href, lang } = useI18n();
  const { session, ready } = useAuth();
  const userID = session?.user.id ?? null;
  const [companies, setCompanies] = useState<MyCompany[] | null>(null);
  const [selectedID, setSelectedID] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadCompanies = useCallback(async () => {
    if (!userID) return;
    try {
      const list = await fetchMyCompanies();
      setCompanies(list);
      setSelectedID((current) => (current && list.some((item) => item.company_id === current) ? current : list[0]?.company_id ?? null));
    } catch (caught) { setError(companyError(caught)); setCompanies([]); }
  }, [userID]);

  useEffect(() => { void loadCompanies(); }, [loadCompanies]);

  const company = companies?.find((item) => item.company_id === selectedID) ?? null;
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(HTML_LANG[lang], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }), [lang]);

  return (
    <Page wide>
      <PageHeader eyebrow={t("MigraHelp для бизнеса")} title={t("Кабинет компании")}
        subtitle={t("Сроки документов иностранных сотрудников в одном месте — с их согласия.")} />

      {ready && !userID && (
        <Notice tone="brand">
          {t("Войдите в аккаунт, чтобы продолжить.")}{" "}
          <Link href={`${href("/login")}?next=${encodeURIComponent(href("/company"))}`} className="font-semibold text-brand">{t("Войти")}</Link>
        </Notice>
      )}
      {error && <Notice tone="red">{t(error)}</Notice>}

      {userID && companies === null && <div className="flex justify-center py-10"><Loader2 className="animate-spin text-brand" /></div>}
      {userID && companies !== null && companies.length === 0 && <CreateCompany onCreated={loadCompanies} />}
      {company && (
        <>
          {companies && companies.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {companies.map((item) => (
                <button key={item.company_id} type="button" onClick={() => setSelectedID(item.company_id)}
                  className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${item.company_id === selectedID ? "bg-brand text-white" : "bg-card text-ink"}`}>
                  {item.name}
                </button>
              ))}
            </div>
          )}
          <Dashboard key={company.company_id} company={company} dateFormat={dateFormat} onChanged={loadCompanies} />
        </>
      )}
    </Page>
  );
}

function CreateCompany({ onCreated }: { onCreated: () => Promise<void> }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true); setError(null);
    try { await createCompany(name.trim()); await onCreated(); } catch (caught) { setError(companyError(caught)); }
    setBusy(false);
  }

  return (
    <Card className="max-w-xl space-y-4">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-white"><Building2 size={20} /></span>
        <div>
          <h2 className="text-[17px] font-bold">{t("Создать кабинет компании")}</h2>
          <p className="text-[13px] text-slate">{t("Пилот на 30 дней, до 10 сотрудников.")}</p>
        </div>
      </div>
      <form onSubmit={submit} className="space-y-3">
        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold">{t("Название компании")}</span>
          <input className={inputClass} value={name} maxLength={120} required onChange={(event) => setName(event.target.value)} placeholder={t("Например, ТОО «Ромашка»")} />
        </label>
        {error && <Notice tone="red">{t(error)}</Notice>}
        <Button type="submit" disabled={busy || !name.trim()} className="w-full sm:w-auto">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}{t("Создать кабинет компании")}
        </Button>
      </form>
    </Card>
  );
}

function Dashboard({ company, dateFormat, onChanged }: { company: MyCompany; dateFormat: Intl.DateTimeFormat; onChanged: () => Promise<void> }) {
  const { t } = useI18n();
  const [rows, setRows] = useState<DeadlineRow[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ userID: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadRows = useCallback(async () => {
    try { setRows(await fetchDeadlines(company.company_id)); } catch (caught) { setError(companyError(caught)); setRows([]); }
  }, [company.company_id]);
  useEffect(() => { void loadRows(); }, [loadRows]);

  const formatDate = (value: string | null) => (value ? dateFormat.format(new Date(value.length === 10 ? `${value}T00:00:00Z` : value)) : "—");
  const pilotActive = company.pilot_until ? new Date(company.pilot_until).getTime() > Date.now() : false;

  const visible = useMemo(() => {
    const list = (rows ?? []).filter((row) => {
      const status = deadlineStatus(row.days_left);
      if (filter === "soon") return status === "soon";
      if (filter === "expired") return status === "expired";
      return true;
    });
    return list.sort((left, right) => {
      if (left.days_left === null && right.days_left === null) return left.display_name.localeCompare(right.display_name);
      if (left.days_left === null) return 1;
      if (right.days_left === null) return -1;
      return left.days_left - right.days_left;
    });
  }, [rows, filter]);

  const counts = useMemo(() => {
    const result = { soon: 0, expired: 0 };
    for (const row of rows ?? []) {
      const status = deadlineStatus(row.days_left);
      if (status === "soon") result.soon += 1;
      if (status === "expired") result.expired += 1;
    }
    return result;
  }, [rows]);

  const daysLabel = (days: number | null) => {
    if (days === null) return "—";
    if (days < 0) return t("Просрочено на %lld дн.", -days);
    if (days === 0) return t("Истекает сегодня");
    return t("Осталось %lld дн.", days);
  };

  function exportCSV() {
    const header = [t("Сотрудник"), t("Тип документа"), t("Документ"), t("Действует до"), t("Осталось дней"), t("Статус")];
    const lines = visible.map((row) => [
      row.display_name, row.document_type ? t(row.document_type) : "", row.document_title ?? "",
      row.expires_at ?? "", row.days_left === null ? "" : String(row.days_left), t(TONE[deadlineStatus(row.days_left)].label),
    ]);
    const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const csv = [header, ...lines].map((line) => line.map(escape).join(",")).join("\r\n");
    // BOM so Excel opens Cyrillic correctly.
    const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `migrahelp-deadlines-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function confirmRemove() {
    if (!removing) return;
    setBusy(true);
    try {
      await removeEmployee(company.company_id, removing.userID);
      setRemoving(null);
      await Promise.all([loadRows(), onChanged()]);
    } catch (caught) { setError(companyError(caught)); setRemoving(null); }
    setBusy(false);
  }

  const employeesWithoutDocs = new Set((rows ?? []).filter((row) => row.document_id === null).map((row) => row.user_id));

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-slate">{t("Компания")}</p>
          <p className="mt-1 break-words text-[18px] font-bold">{company.name}</p>
          <p className="text-[12px] text-slate">{t(company.role === "owner" ? "Владелец" : "HR-менеджер")}</p>
        </Card>
        <Card>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-slate">{t("Тариф")}</p>
          <p className="mt-1 text-[18px] font-bold">{company.plan === "pilot" ? t("Пилот") : company.plan}</p>
          {company.pilot_until && (
            <p className="text-[12px] text-slate">{t(pilotActive ? "Пилот до %@" : "Пилот закончился %@", formatDate(company.pilot_until))}</p>
          )}
        </Card>
        <Card>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-slate">{t("Сотрудники")}</p>
          <p className="mt-1 text-[18px] font-bold">{t("%lld из %lld мест", company.employees_count, company.seats)}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (company.employees_count / Math.max(1, company.seats)) * 100)}%` }} />
          </div>
        </Card>
      </div>

      <Invites companyID={company.company_id} formatDate={formatDate} />

      {error && <Notice tone="red">{t(error)}</Notice>}

      <section className="space-y-3">
        <SectionTitle action={rows && rows.length > 0 ? (
          <button type="button" onClick={exportCSV} disabled={visible.length === 0}
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-brand disabled:opacity-40">
            <Download size={15} />{t("Экспорт CSV")}
          </button>
        ) : undefined}>{t("Сроки документов")}</SectionTitle>

        <Notice tone="brand">{t("Вы видите только названия документов и сроки действия. Файлы и номера документов сотрудников недоступны.")}</Notice>

        {rows === null && <div className="flex justify-center py-8"><Loader2 className="animate-spin text-brand" /></div>}

        {rows !== null && rows.length === 0 && (
          <Card className="flex flex-col items-center gap-2 py-8 text-center">
            <Users className="text-slate" />
            <p className="text-[15px] font-bold">{t("Сотрудников пока нет")}</p>
            <p className="max-w-md text-[13px] text-slate">{t("Создайте ссылку-приглашение и отправьте её сотрудникам. Они появятся здесь после того, как дадут согласие.")}</p>
          </Card>
        )}

        {rows !== null && rows.length > 0 && (
          <>
            <div className="flex flex-wrap gap-2" role="tablist">
              {([
                ["all", t("Все")],
                ["soon", `${t("Истекает")} · ${counts.soon}`],
                ["expired", `${t("Просрочено")} · ${counts.expired}`],
              ] as const).map(([value, label]) => (
                <button key={value} type="button" role="tab" aria-selected={filter === value} onClick={() => setFilter(value)}
                  className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${filter === value ? "bg-brand text-white" : "bg-card text-ink"}`}>
                  {label}
                </button>
              ))}
            </div>

            {visible.length === 0 ? (
              <Card className="py-6 text-center text-[14px] text-slate">{t("Нет документов в этой категории.")}</Card>
            ) : (
              <>
                {/* Phones: cards */}
                <ul className="space-y-2.5 md:hidden">
                  {visible.map((row) => {
                    const status = deadlineStatus(row.days_left);
                    const tone = TONE[status];
                    return (
                      <li key={`${row.user_id}-${row.document_id ?? "none"}`} className="rounded-2xl bg-card p-3.5"
                        style={{ borderLeft: `4px solid ${tone.color}` }}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="break-words text-[15px] font-bold">{row.display_name}</p>
                            {row.document_id ? (
                              <p className="break-words text-[13px] text-slate">{row.document_type ? t(row.document_type) : ""}{row.document_title ? ` · ${row.document_title}` : ""}</p>
                            ) : (
                              <p className="text-[13px] text-slate">{t("Попросите загрузить документы в сейф")}</p>
                            )}
                          </div>
                          <button type="button" aria-label={t("Удалить сотрудника")} onClick={() => setRemoving({ userID: row.user_id, name: row.display_name })}
                            className="grid size-9 shrink-0 place-items-center rounded-full text-slate hover:text-red-600"><UserMinus size={16} /></button>
                        </div>
                        {row.document_id && (
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                            <span>{t("До %@", formatDate(row.expires_at))}</span>
                            <span className="rounded-full px-2 py-0.5 font-semibold" style={{ color: tone.color, background: `color-mix(in srgb, ${tone.color} 12%, transparent)` }}>
                              {daysLabel(row.days_left)}
                            </span>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {/* Tablet / desktop: table */}
                <div className="hidden overflow-x-auto rounded-2xl bg-card md:block">
                  <table className="w-full text-left text-[14px]">
                    <thead className="text-[12px] uppercase tracking-wide text-slate">
                      <tr className="border-b border-line">
                        <th className="px-4 py-3 font-semibold">{t("Сотрудник")}</th>
                        <th className="px-4 py-3 font-semibold">{t("Документ")}</th>
                        <th className="px-4 py-3 font-semibold">{t("Действует до")}</th>
                        <th className="px-4 py-3 font-semibold">{t("Статус")}</th>
                        <th className="px-4 py-3"><span className="sr-only">{t("Действия")}</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((row) => {
                        const status = deadlineStatus(row.days_left);
                        const tone = TONE[status];
                        return (
                          <tr key={`${row.user_id}-${row.document_id ?? "none"}`} className="border-b border-line last:border-0"
                            style={{ background: status === "none" ? undefined : `color-mix(in srgb, ${tone.color} 7%, transparent)` }}>
                            <td className="px-4 py-3 font-semibold" style={{ boxShadow: `inset 4px 0 0 ${tone.color}` }}>{row.display_name}</td>
                            <td className="px-4 py-3">
                              {row.document_id ? (
                                <><span className="font-medium">{row.document_type ? t(row.document_type) : ""}</span>
                                  {row.document_title && <span className="block text-[12px] text-slate">{row.document_title}</span>}</>
                              ) : <span className="text-slate">{t("Попросите загрузить документы в сейф")}</span>}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">{formatDate(row.expires_at)}</td>
                            <td className="whitespace-nowrap px-4 py-3">
                              {row.document_id ? <span className="font-semibold" style={{ color: tone.color }}>{daysLabel(row.days_left)}</span> : "—"}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button type="button" aria-label={t("Удалить сотрудника")} title={t("Удалить сотрудника")}
                                onClick={() => setRemoving({ userID: row.user_id, name: row.display_name })}
                                className="inline-grid size-8 place-items-center rounded-full text-slate hover:text-red-600"><UserMinus size={16} /></button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {filter === "all" && employeesWithoutDocs.size > 0 && (
              <p className="text-[13px] text-slate">{t("У %lld сотр. нет документов со сроком действия.", employeesWithoutDocs.size)}</p>
            )}
          </>
        )}
      </section>

      <ConfirmDialog open={!!removing} title={t("Удалить сотрудника?")} busy={busy}
        message={removing ? t("%@ пропадёт из кабинета компании. Чтобы вернуться, ему понадобится новая ссылка-приглашение.", removing.name) : undefined}
        confirmTitle={t("Удалить")} onConfirm={() => void confirmRemove()} onClose={() => setRemoving(null)} />
    </div>
  );
}

function Invites({ companyID, formatDate }: { companyID: string; formatDate: (value: string | null) => string }) {
  const { t, href } = useI18n();
  const [invites, setInvites] = useState<CompanyInvite[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setInvites(await fetchInvites(companyID)); } catch (caught) { setError(companyError(caught)); }
  }, [companyID]);
  useEffect(() => { void load(); }, [load]);

  const linkFor = (token: string) => `${typeof window === "undefined" ? "" : window.location.origin}${href(`/company/join/${token}`)}`;

  async function generate() {
    setBusy(true); setError(null);
    try {
      const invite = await createInvite(companyID);
      if (invite) { setInvites((list) => [invite, ...list]); void copy(invite.token); }
    } catch (caught) { setError(companyError(caught)); }
    setBusy(false);
  }

  async function copy(token: string) {
    try { await navigator.clipboard.writeText(linkFor(token)); setCopied(token); setTimeout(() => setCopied(null), 2000); } catch { /* clipboard blocked */ }
  }

  async function revoke(id: string) {
    try { await revokeInvite(id); setInvites((list) => list.filter((item) => item.id !== id)); } catch (caught) { setError(companyError(caught)); }
  }

  return (
    <section className="space-y-3">
      <SectionTitle>{t("Приглашения")}</SectionTitle>
      <Card className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-slate">{t("Отправьте ссылку сотрудникам в WhatsApp/Telegram")}</p>
          <Button onClick={() => void generate()} disabled={busy} className="w-full shrink-0 sm:w-auto">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />}{t("Пригласить сотрудников")}
          </Button>
        </div>
        {error && <Notice tone="red">{t(error)}</Notice>}
        {invites.length > 0 && (
          <ul className="space-y-2">
            {invites.map((invite) => (
              <li key={invite.id} className="flex flex-col gap-2 rounded-xl border border-line p-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-[12px]">{linkFor(invite.token)}</p>
                  <p className="text-[12px] text-slate">{t("Действует до %@", formatDate(invite.expires_at))}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="soft" onClick={() => void copy(invite.token)} className="h-9 flex-1 px-3 text-[13px] sm:flex-none">
                    {copied === invite.token ? <Check size={15} /> : <Copy size={15} />}{t(copied === invite.token ? "Скопировано" : "Копировать")}
                  </Button>
                  <Button variant="danger" onClick={() => void revoke(invite.id)} className="h-9 flex-1 px-3 text-[13px] sm:flex-none">
                    <Trash2 size={15} />{t("Отозвать")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
