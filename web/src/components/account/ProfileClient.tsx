"use client";

import { Activity, BellRing, Briefcase, ChevronRight, CreditCard, Crown, FileText, Gift, Globe, Hand, HelpCircle, Leaf, MapPin, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { MyEmployers } from "@/components/company/MyEmployers";
import { Card, Page, PageHeader, Row } from "@/components/ui";
import { HTML_LANG, LANGS, PROFILE_LANG, type Lang } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { useAuth } from "@/lib/auth";
import { CITIES, cityFromProfile, isCityID } from "@/lib/cities";
import { applyProfileDestination, profileFieldsFor, useDestination } from "@/lib/destination";
import { fetchWebSubscription, type WebSubscription } from "@/lib/premium";
import { callFunction, supabase } from "@/lib/supabase";
import { type BackendProfile, fetchPlanUsage, fetchProfile, FREE_USAGE, friendlyError, type PlanUsage, saveProfile } from "./api";
import { AppLinks } from "./links";
import { AlertDialog, ConfirmDialog } from "./Modal";
import { takeNotice } from "./notice";
import { usePremiumPriceLabel } from "./PremiumPurchase";
import { countryTitle, ProfileEditor } from "./ProfileEditor";

const PREMIUM_COLOR = "rgb(148, 94, 199)";

const webLang = (value: string | null | undefined): Lang | null =>
  LANGS.find((code) => PROFILE_LANG[code] === value) ?? null;

export function ProfileClient() {
  const { t, href, lang } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const { session, user, ready } = useAuth();
  const [destination] = useDestination();
  const [profile, setProfile] = useState<BackendProfile | null>(null);
  const [usage, setUsage] = useState<PlanUsage>(FREE_USAGE);
  const [webSubscription, setWebSubscription] = useState<WebSubscription | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const premiumPrice = usePremiumPriceLabel();
  const [editorOpen, setEditorOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const loadedFor = useRef<string | null>(null);
  const userID = user?.id ?? null;

  // One-shot notices: redirects (password, OAuth, deletion) and website payment returns.
  useEffect(() => {
    const billing = params.get("billing");
    if (billing === "success") setNotice("Оплата прошла. Premium станет активен в течение минуты.");
    else if (billing === "cancelled") setNotice("Оплата отменена. Деньги не списаны.");
    else { const message = takeNotice(); if (message) setNotice(message); }
  }, [params]);

  const refreshPlan = useCallback(async (id: string | null) => {
    if (!id) { setUsage(FREE_USAGE); setWebSubscription(null); return; }
    try { setUsage(await fetchPlanUsage(id)); } catch { /* keep the last known values */ }
    try { setWebSubscription(await fetchWebSubscription(id)); } catch { /* keep the last known values */ }
  }, []);

  useEffect(() => {
    void refreshPlan(userID);
    // The payment webhook may land a few seconds after the redirect.
    if (userID && params.get("billing") === "success") {
      const timers = [4000, 10000, 20000].map((delay) => setTimeout(() => void refreshPlan(userID), delay));
      return () => timers.forEach(clearTimeout);
    }
  }, [userID, params, refreshPlan]);

  // Profile sync, like iOS refreshProfile: adopt the account's destination and (once) its language.
  useEffect(() => {
    if (!userID) { setProfile(null); loadedFor.current = null; return; }
    if (loadedFor.current === userID) return;
    loadedFor.current = userID;
    (async () => {
      try {
        const remote = await fetchProfile(userID);
        const chosenLang = /(?:^|; )lang=/.test(document.cookie);
        if (remote) {
          applyProfileDestination(remote.destination_country, remote.city);
          const adoptKey = `migrahelp.web.language.adopted.${userID}`;
          const remoteLang = webLang(remote.preferred_language);
          let adopted = false;
          try { adopted = localStorage.getItem(adoptKey) === "1"; localStorage.setItem(adoptKey, "1"); } catch { /* ignore */ }
          if (!adopted && !chosenLang && remoteLang && remoteLang !== lang) {
            document.cookie = `lang=${remoteLang}; path=/; max-age=31536000; samesite=lax`;
            router.replace(`/${remoteLang}/profile`);
            return;
          }
          const merged = { ...remote, preferred_language: PROFILE_LANG[lang] };
          setProfile(merged);
          if (remote.preferred_language !== merged.preferred_language) await saveProfile(merged).catch(() => undefined);
        } else {
          let local: string | null = null;
          try { local = localStorage.getItem("migrahelp.web.destination"); } catch { /* ignore */ }
          const initial: BackendProfile = {
            id: userID, display_name: null, origin_country: null, migration_status: null,
            ...profileFieldsFor(isCityID(local) ? local : destination), preferred_language: PROFILE_LANG[lang],
          };
          setProfile(initial);
          await saveProfile(initial);
        }
      } catch {
        setNotice("Не удалось синхронизировать профиль. Ваш выбор языка и города сохранён на устройстве.");
      }
    })();
  }, [userID, lang, destination, router]);

  async function saveEditor(updated: BackendProfile) {
    // Apply the destination locally first so navigation never depends on the network.
    applyProfileDestination(updated.destination_country, updated.city);
    setProfile(updated);
    setEditorOpen(false);
    try { await saveProfile(updated); }
    catch { setNotice("Настройки сохранены на устройстве, но не синхронизированы с аккаунтом. Повторите после обновления схемы Supabase."); }
  }

  async function signOut() {
    setConfirmSignOut(false);
    await supabase().auth.signOut().catch(() => undefined);
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      await callFunction("delete-account", { confirm: true });
      await supabase().auth.signOut({ scope: "local" }).catch(() => undefined);
      setConfirmDelete(false);
      setNotice("Аккаунт и связанные данные удалены.");
    } catch (caught) {
      setConfirmDelete(false);
      setNotice(friendlyError(caught));
    } finally { setDeleting(false); }
  }

  async function cancelWebSubscription() {
    setCancelling(true);
    try {
      const result = await callFunction<{ canceled: boolean; current_period_end: string | null }>("cloudpayments-cancel", {});
      setConfirmCancel(false);
      const until = formatDay(result.current_period_end ? new Date(result.current_period_end) : null);
      setNotice(until ? t("Подписка отменена. Premium действует до %@.", until) : "Подписка отменена.");
      await refreshPlan(userID);
    } catch (caught) {
      setConfirmCancel(false);
      setNotice(friendlyError(caught));
    } finally { setCancelling(false); }
  }

  const formatDay = (date: Date | null) =>
    date ? date.toLocaleDateString(HTML_LANG[lang], { day: "numeric", month: "long", year: "numeric" }) : "";
  const periodEnd = formatDay(webSubscription?.currentPeriodEnd ?? null);
  const showWebSubscription = !!webSubscription && (webSubscription.isActive || webSubscription.status === "past_due");

  const goLogin = () => router.push(`${href("/login")}?next=${encodeURIComponent(href("/profile"))}`);
  const cityID = profile ? cityFromProfile(profile.destination_country, profile.city) : destination;
  const cityTitle = t(CITIES[cityID].title);
  const isPaid = usage.planID !== "free";

  return (
    <Page>
      <PageHeader eyebrow={t("Ваш аккаунт")} title={t("Профиль")} />

      <button type="button" onClick={() => (session ? setConfirmSignOut(true) : goLogin())} disabled={!ready}
        className="flex w-full items-center gap-3.5 rounded-[18px] bg-card p-4 text-left transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
        <span className="grid size-[59px] shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><UserRound size={26} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-bold">{user?.email ?? t("Добро пожаловать")}</span>
          <span className="block text-[12px] text-slate">{t(session ? "Аккаунт MigraHelp подключён" : "Войдите, чтобы синхронизировать данные")}</span>
        </span>
        <span className="hidden text-[13px] font-semibold text-brand sm:block">{t(session ? "Выйти" : "Войти")}</span>
        <ChevronRight size={16} className="text-slate" />
      </button>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-2.5" aria-labelledby="situation">
          <div className="flex items-center justify-between px-1">
            <h2 id="situation" className="text-[11px] font-bold uppercase tracking-wider text-slate">{t("ВАША СИТУАЦИЯ")}</h2>
            <button type="button" onClick={() => (session && profile ? setEditorOpen(true) : goLogin())} className="text-[13px] font-semibold text-brand">{t("Изменить")}</button>
          </div>
          <InfoRow icon={Globe} title={t("Страна назначения")} value={t(countryTitle(profile?.destination_country ?? CITIES[destination].country))} />
          <InfoRow icon={MapPin} title={t("Город")} value={cityTitle} />
          <InfoRow icon={FileText} title={t("Статус документов")} value={profile?.migration_status || t("Не указан")} />
        </section>

        <section className="space-y-2.5">
          <h2 className="px-1 text-[16px] font-bold">{t("Настройки приложения")}</h2>
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-card p-3">
            <span className="flex items-center gap-2 text-[14px] font-semibold"><Globe size={17} className="text-brand" />{t("Язык интерфейса")}</span>
            <LanguageSwitcher compact />
          </div>
          <Row icon={Users} title={t("Переезд всей семьи")} detail={t("ВНЖ · поликлиника · школа и сад")}
            href={session ? href("/profile/family") : undefined} onClick={session ? undefined : goLogin} />
          <Row icon={Activity} title={t("Мой статус")} detail={t("Сроки, документы и прогресс на одном экране")} href={href("/status")} />
          <Row icon={BellRing} title={t("Напоминания о сроках")} detail={t("Получайте напоминания о сроках на email и телефон")} href={href("/reminders")} color="#ff9500" />
          <Row icon={Gift} title={t("Пригласи друга — неделя Premium")} detail={t("Поделитесь своей ссылкой: друг получит 7 дней Premium после регистрации, и вы тоже.")} href={href("/invite")} color="#34c759" />
          <Row icon={Briefcase} title={t("Кабинет организации")} detail={t("MigraHelp для бизнеса")} href={href("/business/dashboard")} color="#5ac8fa" />
        </section>
      </div>

      <MyEmployers />

      <section className="space-y-3" aria-labelledby="plans">
        <h2 id="plans" className="px-1 text-[17px] font-bold">{t("Тарифы MigraHelp")}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <TierCard name="Free" detail={t("Гиды, маршрут, SOS, карта и 5 вопросов MigraAI в месяц")} price="0 ₸" icon={Leaf} color="var(--emerald)" selected={!isPaid} current={t("ТЕКУЩИЙ")} />
          <TierCard name="Premium" detail={t("Безлимитный ИИ, проверка документов, напоминания, шаблоны")} price={premiumPrice} icon={Crown}
            color={PREMIUM_COLOR} selected={isPaid} current={t("ТЕКУЩИЙ")} href={href("/premium")} />
        </div>
        {showWebSubscription && webSubscription && (
          <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 sm:flex-row sm:items-center">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><CreditCard size={17} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold">{t("Веб-подписка Premium")}</p>
              <p className="text-[12px] text-slate">
                {webSubscription.status === "past_due"
                  ? t("Не удалось списать оплату. CloudPayments повторит попытку; проверьте карту.")
                  : webSubscription.cancelAtPeriodEnd
                    ? (periodEnd ? t("Подписка отменена. Premium действует до %@.", periodEnd) : t("Подписка отменена."))
                    : (periodEnd ? t("Следующее списание — %@", periodEnd) : t("Продлевается автоматически каждый месяц"))}
              </p>
            </div>
            {!webSubscription.cancelAtPeriodEnd && (
              <button type="button" onClick={() => setConfirmCancel(true)} className="self-start text-[13px] font-semibold text-red-600 sm:self-center">{t("Отменить подписку")}</button>
            )}
          </div>
        )}
        <p className="px-1 text-[12px] font-medium text-slate">{t("AI-запросы в этом месяце: %lld из %lld", usage.requestsUsed, usage.monthlyLimit)}</p>
        <p className="px-1 text-[11px] text-slate">
          {t("Подписка, оформленная на iPhone, управляется в настройках Apple ID.")}{" "}
          <a href={AppLinks.appleSubscriptions} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand">{t("Управлять подписками Apple")}</a>
        </p>
      </section>

      <div className="overflow-hidden rounded-2xl bg-card divide-y divide-line">
        <ActionLink href={href("/support")} icon={HelpCircle} title={t("Помощь и поддержка")} />
        <ActionLink href={href("/privacy")} icon={Hand} title={t("Конфиденциальность и условия")} />
      </div>

      {session && (
        <button type="button" onClick={() => setConfirmDelete(true)} className="text-[13px] font-semibold text-red-600">{t("Удалить аккаунт MigraHelp")}</button>
      )}

      {editorOpen && profile && <ProfileEditor open profile={profile} onClose={() => setEditorOpen(false)} onSave={saveEditor} />}
      <ConfirmDialog open={confirmSignOut} title={t("Выйти из аккаунта?")} message={t("Сессия хранится в этом браузере.")}
        confirmTitle={t("Выйти")} onConfirm={signOut} onClose={() => setConfirmSignOut(false)} />
      <ConfirmDialog open={confirmCancel} title={t("Отменить подписку Premium?")} busy={cancelling}
        message={periodEnd ? t("Автопродление будет отключено. Premium останется доступен до %@.", periodEnd) : t("Автопродление будет отключено.")}
        confirmTitle={t("Отменить подписку")} onConfirm={cancelWebSubscription} onClose={() => setConfirmCancel(false)} />
      <ConfirmDialog open={confirmDelete} title={t("Удалить аккаунт и связанные данные?")} busy={deleting}
        message={t("Профиль, документы, семейные данные и история чатов будут удалены. Активная веб-подписка MigraHelp будет отменена. Подписку Apple нужно отменить отдельно в настройках Apple ID.")}
        confirmTitle={t("Удалить аккаунт и данные")} onConfirm={deleteAccount} onClose={() => setConfirmDelete(false)} />
      <AlertDialog open={!!notice} title="MigraHelp" message={notice ? t(notice) : ""} onClose={() => { setNotice(null); if (params.get("billing")) router.replace(href("/profile")); }} />
    </Page>
  );
}

function InfoRow({ icon: Icon, title, value }: { icon: typeof Globe; title: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-card p-3">
      <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand"><Icon size={17} /></span>
      <div className="min-w-0"><p className="text-[11px] text-slate">{title}</p><p className="truncate text-[14px] font-medium">{value}</p></div>
    </div>
  );
}

function TierCard({ name, detail, price, icon: Icon, color, selected, current, href }: {
  name: string; detail: string; price: string; icon: typeof Leaf; color: string; selected: boolean; current: string; href?: string;
}) {
  const body = (
    <Card className="flex h-full items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ color, background: `color-mix(in srgb, ${color} 10%, transparent)` }}><Icon size={17} /></span>
      <div className="min-w-0 flex-1"><p className="text-[14px] font-bold">{name}</p><p className="text-[12px] text-slate">{detail}</p></div>
      <div className="text-right">
        {price && <p className="text-[13px] font-bold">{price}</p>}
        {selected && <p className="text-[9px] font-bold tracking-wide" style={{ color }}>{current}</p>}
        {!selected && href && <ChevronRight size={16} className="ml-auto text-slate" />}
      </div>
    </Card>
  );
  const ring = selected ? { boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 40%, transparent)`, borderRadius: 16 } : undefined;
  return href ? <Link href={href} className="block" style={ring}>{body}</Link> : <div style={ring}>{body}</div>;
}

function ActionLink({ href, icon: Icon, title }: { href: string; icon: typeof Hand; title: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 p-3.5 text-[14px] font-medium hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
      <Icon size={17} className="w-7 text-brand" /><span className="min-w-0 flex-1">{title}</span><ChevronRight size={15} className="text-slate" />
    </Link>
  );
}

