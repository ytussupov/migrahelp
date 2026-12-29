import { HTML_LANG, isLang } from "@/i18n/config";
import { getT } from "@/i18n/translate";
import { fetchLawUpdates, localizeLaw } from "@/lib/community";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** RSS 2.0 feed of law/rule changes in the page language. */
export async function GET(_request: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) return new Response("Not found", { status: 404 });
  const t = await getT(lang);
  const items = (await fetchLawUpdates(50)).map((row) => localizeLaw(row, lang));
  const feedUrl = `${SITE_URL}/${lang}/news`;
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${escape(`MigraHelp — ${t("Изменения в законах")}`)}</title>
<link>${feedUrl}</link>
<atom:link href="${feedUrl}/rss.xml" rel="self" type="application/rss+xml"/>
<description>${escape(t("Проверенные изменения миграционных правил в Казахстане, США, Великобритании, Франции, Турции и ОАЭ со ссылками на официальные источники."))}</description>
<language>${HTML_LANG[lang]}</language>
${items.map((item) => `<item>
<title>${escape(item.title)}</title>
<link>${feedUrl}/${item.id}</link>
<guid isPermaLink="true">${feedUrl}/${item.id}</guid>
<pubDate>${new Date(item.published_at).toUTCString()}</pubDate>
<category>${item.country.toUpperCase()}</category>
<description>${escape(item.summary)}</description>
<source url="${escape(item.source_url)}">${escape(item.source_url)}</source>
</item>`).join("\n")}
</channel>
</rss>`;
  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600" } });
}
