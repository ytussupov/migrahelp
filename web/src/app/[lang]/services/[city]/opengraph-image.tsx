import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { CITIES, isCityID } from "@/lib/cities";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";
import { COUNTRY_INFO } from "@/lib/site";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "MigraHelp";

type Params = { lang: string; city: string };

export default async function Image({ params }: { params: Promise<Params> | Params }) {
  const { lang: raw, city } = await params;
  const lang = isLang(raw) ? raw : "ru";
  const t = await getT(lang);
  const known = isCityID(city);
  return ogImage({
    lang,
    eyebrow: t("Сервисы для переезда"),
    title: known ? `${t(CITIES[city].title)}, ${t(COUNTRY_INFO[CITIES[city].country]?.name ?? "")}` : "MigraHelp",
    subtitle: t("Официальные сайты и места на карте по всем бытовым вопросам: документы, работа, банк, жильё, медицина и другое."),
  });
}
