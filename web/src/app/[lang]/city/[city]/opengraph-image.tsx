import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { CITIES } from "@/lib/cities";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";
import { isCityGuideID } from "@/data/cityGuides";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "MigraHelp";

type Params = { lang: string; city: string };

export default async function Image({ params }: { params: Promise<Params> | Params }) {
  const { lang: raw, city } = await params;
  const lang = isLang(raw) ? raw : "ru";
  const t = await getT(lang);
  return ogImage({
    lang,
    eyebrow: t("Переезд и адаптация"),
    title: isCityGuideID(city) ? t(CITIES[city].title) : "MigraHelp",
    subtitle: t("Официальные инструкции и службы для выбранного города. Отмеченные шаги сохраняются отдельно для каждого города."),
  });
}
