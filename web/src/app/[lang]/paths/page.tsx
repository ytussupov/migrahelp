import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/ui";
import { MigrationPath } from "@/components/services/MigrationPath";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { VerifiedLine } from "@/components/status/VerifiedLine";
import { KAZAKHSTAN_PATH } from "@/data/migrationPath";
import { pageMetadata } from "@/components/services/seo";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return pageMetadata(lang, "/paths", t("Маршрут миграции"),
    t("Шаги и источники показаны только для выбранного пункта назначения. Проверьте требования для своей ситуации на официальных сайтах."));
}

export default async function PathsPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = await getT(lang);
  return (
    <Page>
      <Breadcrumbs lang={lang} homeLabel={t("Главная")} items={[{ label: t("Сервисы"), href: `/${lang}/services` }, { label: t("Маршрут миграции") }]} />
      <MigrationPath />
      <VerifiedLine lang={lang} t={t} sources={KAZAKHSTAN_PATH} />
    </Page>
  );
}
