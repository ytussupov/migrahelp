import { notFound } from "next/navigation";
import { Phone, Shield, TriangleAlert } from "lucide-react";
import { EmployerCheck } from "@/components/modules/FraudProtection";
import { ModuleHero, NoticeCard } from "@/components/modules/ModuleKit";
import { moduleMetadata } from "@/components/modules/meta";
import { Page } from "@/components/ui";
import { FRAUD_SCHEMES, THEMES } from "@/data/modules";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) =>
  moduleMetadata(params, "/fraud", "Защита от мошенников", "Проверьте работодателя, узнайте типичные схемы обмана и сообщите о подозрительных предложениях.");

export default async function FraudPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  const tint = THEMES.safety.tint;
  return (
    <Page wide>
      <ModuleHero theme={THEMES.safety} icon={Shield} eyebrow={t("Безопасность")} title={t("Защита от мошенников")}
        subtitle={t("Проверьте работодателя, узнайте типичные схемы обмана и сообщите о подозрительных предложениях.")} />
      <div className="grid gap-6 lg:grid-cols-[2fr_3fr] lg:items-start">
        <div className="space-y-4 lg:sticky lg:top-6">
          <EmployerCheck />
          <NoticeCard icon={Phone} tint={tint}>{t("Если вас обманули или угрожают — звоните 102 (полиция) или 112. Жалоба в MigraHelp не заменяет заявление в полицию.")}</NoticeCard>
        </div>
        <section className="space-y-2.5" aria-labelledby="fraud-schemes">
          <h2 id="fraud-schemes" className="text-lg font-bold">{t("Типичные схемы обмана")}</h2>
          <div className="grid gap-2.5 md:grid-cols-2">
            {FRAUD_SCHEMES.map(([title, detail]) => (
              <article key={title} className="space-y-1.5 rounded-2xl bg-card p-3.5">
                <h3 className="flex items-start gap-1.5 text-sm font-semibold" style={{ color: tint }}><TriangleAlert size={15} className="mt-0.5 shrink-0" />{t(title)}</h3>
                <p className="text-[13px]">{t(detail)}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </Page>
  );
}
