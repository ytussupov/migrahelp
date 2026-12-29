import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "MigraHelp";

type Params = { lang: string };

/** Default share card for every page under /[lang] without its own image. */
export default async function Image({ params }: { params: Promise<Params> | Params }) {
  const { lang: raw } = await params;
  const lang = isLang(raw) ? raw : "ru";
  const t = await getT(lang);
  return ogImage({
    lang,
    eyebrow: t("Помощник для переезда и легализации"),
    title: t("Переезд без хаоса: план, документы и ответы — в одном месте"),
    subtitle: t("Казахстан · США · Великобритания · Франция · Турция · ОАЭ"),
  });
}
