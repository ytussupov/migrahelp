import { Gift, Link2, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReferralCard } from "@/components/growth/ReferralCard";
import { Page, PageHeader } from "@/components/ui";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return {
    title: t("Пригласи друга — неделя Premium"),
    description: t("Поделитесь своей ссылкой: друг получит 7 дней Premium после регистрации, и вы тоже."),
    alternates: { canonical: `/${lang}/invite` },
  };
}

const STEPS = [
  { icon: Link2, title: "Поделитесь ссылкой", detail: "Отправьте личную ссылку другу в Telegram, WhatsApp или любым удобным способом." },
  { icon: UserPlus, title: "Друг создаёт аккаунт", detail: "Приглашение работает для новых аккаунтов в течение 3 дней после регистрации." },
  { icon: Gift, title: "Вы оба получаете неделю", detail: "7 дней Premium начисляются вам и другу автоматически, без оплаты и без карты." },
];

/** Referral program page: the personal invite card (signed-out explainer inside) and the rules. */
export default async function InvitePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  return (
    <Page>
      <PageHeader eyebrow="MigraHelp Premium" title={t("Пригласи друга — неделя Premium")}
        subtitle={t("Поделитесь своей ссылкой: друг получит 7 дней Premium после регистрации, и вы тоже.")} />
      <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
        <ReferralCard />
        <div className="space-y-3">
          <ol className="space-y-3 rounded-[20px] bg-card p-4 md:p-5">
            {STEPS.map(({ icon: Icon, title, detail }, index) => (
              <li key={title} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Icon size={17} /></span>
                <div><p className="text-[15px] font-semibold">{index + 1}. {t(title)}</p><p className="text-[13px] text-slate">{t(detail)}</p></div>
              </li>
            ))}
          </ol>
          <p className="px-1 text-[12px] text-slate">
            {t("Правила: одно приглашение на новый аккаунт, свой код использовать нельзя, бонусы пригласившего — до 52 недель. Premium по приглашению не продлевается автоматически и ничего не списывает.")}
          </p>
        </div>
      </div>
    </Page>
  );
}
