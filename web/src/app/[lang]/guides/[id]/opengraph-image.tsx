import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";
import { guideByID } from "@/data/guides";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "MigraHelp";

type Params = { lang: string; id: string };

export default async function Image({ params }: { params: Promise<Params> | Params }) {
  const { lang: raw, id } = await params;
  const lang = isLang(raw) ? raw : "ru";
  const t = await getT(lang);
  const guide = guideByID(id);
  return ogImage({
    lang,
    eyebrow: t("Пошаговые гиды"),
    title: guide ? t(guide.title) : "MigraHelp",
    subtitle: guide ? t(guide.summary) : undefined,
  });
}
