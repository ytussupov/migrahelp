"use client";

import { Building2, CheckCircle2, EyeOff, FileText, Loader2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card, inputClass, Notice, Page, PageHeader } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { acceptInvite, companyError, fetchInviteInfo, type InviteInfo } from "./api";

/** Employee accepts a company invite: explicit consent to share document titles and expiry dates only. */
export function JoinCompanyClient({ token }: { token: string }) {
  const { t, href } = useI18n();
  const { session, ready } = useAuth();
  const userID = session?.user.id ?? null;
  const [info, setInfo] = useState<InviteInfo | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const self = href(`/company/join/${encodeURIComponent(token)}`);

  useEffect(() => {
    if (!userID) return;
    let cancelled = false;
    fetchInviteInfo(token)
      .then((value) => { if (!cancelled) setInfo(value); })
      .catch((caught) => { if (!cancelled) { setError(companyError(caught)); setInfo(null); } });
    return () => { cancelled = true; };
  }, [token, userID]);

  useEffect(() => {
    const meta = session?.user.user_metadata as { full_name?: string; name?: string } | undefined;
    const suggested = meta?.full_name ?? meta?.name;
    if (suggested) setName((current) => current || suggested.slice(0, 80));
  }, [session]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!consent || !name.trim()) return;
    setBusy(true); setError(null);
    try { await acceptInvite(token, name.trim()); setJoined(true); } catch (caught) { setError(companyError(caught)); }
    setBusy(false);
  }

  return (
    <Page>
      <PageHeader eyebrow={t("Кабинет компании")} title={t("Приглашение от работодателя")} />

      {ready && !userID && (
        <Card className="max-w-xl space-y-3">
          <p className="text-[15px]">{t("Войдите или зарегистрируйтесь, чтобы принять приглашение.")}</p>
          <Link href={`${href("/login")}?next=${encodeURIComponent(self)}`}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-[15px] font-semibold text-white">{t("Войти")}</Link>
        </Card>
      )}

      {userID && info === undefined && !error && <div className="flex justify-center py-10"><Loader2 className="animate-spin text-brand" /></div>}

      {userID && info === null && <Notice tone="red">{t(error ?? "Ссылка-приглашение недействительна или устарела.")}</Notice>}

      {userID && info && (joined || info.already_joined) && (
        <Card className="max-w-xl space-y-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="shrink-0 text-emerald" />
            <p className="text-[16px] font-bold">{t("Вы подключены к компании «%@»", info.company_name)}</p>
          </div>
          <p className="text-[14px] text-slate">{t("Добавьте документы со сроком действия в сейф — компания увидит только их названия и даты.")}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href={href("/documents")} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-[15px] font-semibold text-white">
              <FileText size={16} />{t("Открыть сейф документов")}
            </Link>
            <Link href={href("/profile")} className="inline-flex h-11 items-center justify-center rounded-xl bg-brand-soft px-4 text-[15px] font-semibold text-brand">{t("Профиль")}</Link>
          </div>
        </Card>
      )}

      {userID && info && !joined && !info.already_joined && (
        <Card className="max-w-xl space-y-4">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-white"><Building2 size={20} /></span>
            <div className="min-w-0">
              <p className="text-[12px] text-slate">{t("Компания")}</p>
              <p className="break-words text-[18px] font-bold">{info.company_name}</p>
            </div>
          </div>

          <div className="space-y-2 rounded-xl bg-brand-soft/60 p-3.5 text-[14px]">
            <p className="flex gap-2"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-brand" />
              {t("Компания увидит только названия документов и сроки действия. Сами файлы и номера документов компания не видит. Доступ можно отозвать в любой момент в профиле.")}</p>
            <p className="flex gap-2 text-slate"><EyeOff size={17} className="mt-0.5 shrink-0" />{t("Также компания увидит имя, которое вы укажете ниже.")}</p>
          </div>

          {!info.seats_available && <Notice>{t("В кабинете компании закончились места. Попросите работодателя расширить тариф.")}</Notice>}

          <form onSubmit={submit} className="space-y-3">
            <label className="block space-y-1.5">
              <span className="text-[13px] font-semibold">{t("Ваше имя для работодателя")}</span>
              <input className={inputClass} value={name} maxLength={80} required onChange={(event) => setName(event.target.value)} placeholder={t("Например, Айгерим С.")} />
            </label>
            <label className="flex items-start gap-2.5 text-[14px]">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1 size-4 shrink-0 accent-[var(--brand)]" />
              <span>{t("Я согласен(на) передавать компании названия и сроки действия моих документов")}</span>
            </label>
            {error && <Notice tone="red">{t(error)}</Notice>}
            <Button type="submit" disabled={busy || !consent || !name.trim() || !info.seats_available} className="w-full">
              {busy && <Loader2 size={16} className="animate-spin" />}{t("Присоединиться")}
            </Button>
          </form>
        </Card>
      )}
    </Page>
  );
}
