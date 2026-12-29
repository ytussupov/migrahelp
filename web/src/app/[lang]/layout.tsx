import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "../globals.css";
import { AppShell } from "@/components/AppShell";
import { HTML_LANG, isLang, LANGS } from "@/i18n/config";
import { I18nProvider } from "@/i18n/client";
import { getT } from "@/i18n/translate";
import { AuthProvider } from "@/lib/auth";
import { SESSION_HINT_SCRIPT } from "@/lib/sessionHint";
import { SITE_URL, SITE_VERIFICATION } from "@/lib/site";

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = await getT(lang);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: "MigraHelp", template: "%s · MigraHelp" },
    description: t("План, документы и помощь — в одном месте"),
    applicationName: "MigraHelp",
    alternates: { canonical: `/${lang}`, languages: Object.fromEntries(LANGS.map((code) => [HTML_LANG[code], `/${code}`])) },
    openGraph: { siteName: "MigraHelp", type: "website", locale: HTML_LANG[lang] },
    twitter: { card: "summary_large_image" },
    appleWebApp: { capable: true, title: "MigraHelp" },
    verification: {
      ...(SITE_VERIFICATION.google ? { google: SITE_VERIFICATION.google } : {}),
      ...(SITE_VERIFICATION.yandex ? { yandex: SITE_VERIFICATION.yandex } : {}),
      ...(SITE_VERIFICATION.bing ? { other: { "msvalidate.01": SITE_VERIFICATION.bing } } : {}),
    },
  };
}

export const viewport: Viewport = {
  // Draw under the notch / home indicator; the header, bottom bars and banners pad themselves with safe-area insets.
  viewportFit: "cover",
  // Android: the keyboard shrinks the layout viewport (dvh), so composers pinned to the bottom stay visible.
  interactiveWidget: "resizes-content",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#000000" }],
};

export default async function LangLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    // data-session is set before hydration by SESSION_HINT_SCRIPT, so the attribute legitimately differs from the server HTML.
    <html lang={HTML_LANG[lang]} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SESSION_HINT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <I18nProvider lang={lang}>
          <AuthProvider>
            <AppShell>{children}</AppShell>
          </AuthProvider>
        </I18nProvider>
        {/* Cookie-less, privacy-friendly page-view and Web Vitals measurement (see the privacy page). */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
