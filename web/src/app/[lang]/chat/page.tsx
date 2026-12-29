import type { Metadata } from "next";
import { Chat } from "@/components/core/Chat";
import { isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return { title: "MigraAI", description: t("Спросите о следующем шаге"), alternates: { canonical: `/${lang}/chat` } };
}

export default function ChatPage() {
  return <Chat />;
}
