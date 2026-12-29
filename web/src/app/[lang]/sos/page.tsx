import { ArrowUpRight, Flame, Phone, PhoneOutgoing, ShieldHalf, Stethoscope, Wind } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConsulateSearch } from "@/components/tools/ConsulateSearch";
import { Card, Page } from "@/components/ui";
import { EMERGENCIES, LEGAL_HELP_LINKS } from "@/data/tools";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

const ICONS = { phone: Phone, flame: Flame, shield: ShieldHalf, medical: Stethoscope, wind: Wind };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: t("SOS и помощь"), description: t("Номера экстренных служб проверены по gov.kz. Звоните только при реальной необходимости."), alternates: { canonical: `/${lang}/sos` } };
}

const linkClass = "flex items-center gap-1 text-[13px] font-medium text-brand hover:underline";

export default async function SOSPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  return (
    <Page>
      <header className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-red-600">{t("ЭКСТРЕННО И КОНСУЛЬСКИ")}</p>
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{t("Помощь рядом")}</h1>
        <p className="text-[15px] text-slate">{t("Звонок начнётся только после нажатия и подтверждения на вашем устройстве.")}</p>
      </header>

      <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {EMERGENCIES.map((item) => {
          const Icon = ICONS[item.icon];
          return (
            <li key={item.number}>
              <a href={`tel:${item.number}`} className="flex items-center gap-3 rounded-[15px] bg-card p-3 transition-colors hover:bg-red-600/5">
                <span className="grid size-10 place-items-center rounded-xl bg-red-600/10 text-red-600"><Icon size={17} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-medium text-slate">{t(item.title)}</span>
                  <span className="block text-lg font-bold">{item.number}</span>
                </span>
                <PhoneOutgoing size={18} className="text-red-600" aria-hidden />
              </a>
            </li>
          );
        })}
      </ul>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-2.5">
          <h2 className="text-[17px] font-bold">{t("Консульская помощь")}</h2>
          <ConsulateSearch />
          <a href="https://www.gov.kz/memleket/entities/mfa?lang=ru" target="_blank" rel="noopener noreferrer" className={linkClass}>{t("Официальный сайт МИД РК")}<ArrowUpRight size={13} /></a>
          <p className="text-[12px] text-slate">{t("Результаты поиска в Картах не являются проверенным каталогом. Сверьте адрес и часы приёма с сайтом самого представительства или МИД.")}</p>
        </Card>
        <Card className="space-y-2.5">
          <h2 className="text-[17px] font-bold">{t("Правовая консультация")}</h2>
          <p className="text-[13px] text-slate">{t("Для первичной справочной информации используйте официальные каналы Министерства юстиции. Доступность бесплатной помощи зависит от вопроса и предусмотренных законом условий.")}</p>
          {LEGAL_HELP_LINKS.map((link) => {
            const external = link.url.startsWith("http");
            return (
              <a key={link.url} href={link.url} className={linkClass} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                {t(link.title)}{external ? <ArrowUpRight size={13} /> : <Phone size={12} />}
              </a>
            );
          })}
        </Card>
      </div>

      <div className="space-y-1">
        <a href="https://www.gov.kz/article/19305?lang=ru" target="_blank" rel="noopener noreferrer" className={linkClass}>{t("Полезные телефоны · gov.kz, раздел «О Казахстане»")}<ArrowUpRight size={13} /></a>
        <p className="text-[11px] text-slate">{t("Номера экстренных служб проверены по gov.kz. Звоните только при реальной необходимости.")}</p>
      </div>
    </Page>
  );
}
