import { ImageResponse } from "next/og";
import type { Lang } from "@/i18n/config";
import { SITE_URL } from "./site";

/** Shared Open Graph card (1200×630) for `opengraph-image.tsx` routes. */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

type Font = { name: string; data: ArrayBuffer; weight: 700; style: "normal" };

/**
 * The bundled OG font is Latin-only, so fetch a Google Fonts subset containing just the characters on the card
 * (Cyrillic, Kazakh, Turkish, Chinese, Devanagari). On failure the card still renders with the default font.
 */
async function loadFont(family: string, text: string): Promise<Font | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@700&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const response = await fetch(url);
    if (!response.ok) return null;
    return { name: family.replace(/\+/g, " "), data: await response.arrayBuffer(), weight: 700, style: "normal" };
  } catch {
    return null;
  }
}

/** The app icon as a data URL (null when it cannot be fetched, then a letter badge is drawn instead). */
async function loadIcon(): Promise<string | null> {
  try {
    const response = await fetch(`${SITE_URL}/icon-192.png`);
    if (!response.ok) return null;
    return `data:image/png;base64,${Buffer.from(await response.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

const SCRIPT_FONT: Partial<Record<Lang, string>> = { zh: "Noto+Sans+SC", hi: "Noto+Sans+Devanagari" };

export async function ogImage({ lang, eyebrow, title, subtitle }: { lang: Lang; eyebrow?: string; title: string; subtitle?: string }) {
  const text = `MigraHelp ${eyebrow ?? ""} ${title} ${subtitle ?? ""} ${new URL(SITE_URL).host}`;
  const families = ["Noto+Sans", ...(SCRIPT_FONT[lang] ? [SCRIPT_FONT[lang]!] : [])];
  const [loaded, icon] = await Promise.all([Promise.all(families.map((family) => loadFont(family, text))), loadIcon()]);
  const fonts = loaded.filter((font): font is Font => !!font);
  const fontFamily = fonts.map((font) => `"${font.name}"`).join(", ") || "sans-serif";
  const long = title.length > 60;

  return new ImageResponse(
    (
      <div style={{
        width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px",
        background: "linear-gradient(135deg, #4f4dc9 0%, #5c6bf2 55%, #7c5cf0 100%)", color: "white", fontFamily,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {icon
            // eslint-disable-next-line @next/next/no-img-element -- rendered by Satori into the PNG, not a page element
            ? <img src={icon} width={72} height={72} alt="" style={{ borderRadius: 20 }} />
            : <div style={{ width: 72, height: 72, borderRadius: 20, background: "rgba(255,255,255,0.18)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40, fontWeight: 700 }}>M</div>}
          <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -0.5 }}>MigraHelp</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {eyebrow && <div style={{ fontSize: 28, fontWeight: 700, color: "rgba(255,255,255,0.8)", textTransform: "uppercase", letterSpacing: 2 }}>{eyebrow}</div>}
          <div style={{ fontSize: long ? 56 : 72, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1, maxWidth: 1050 }}>{title}</div>
          {subtitle && <div style={{ fontSize: 30, color: "rgba(255,255,255,0.88)", lineHeight: 1.35, maxWidth: 1000 }}>{subtitle.length > 140 ? `${subtitle.slice(0, 137)}…` : subtitle}</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 24, color: "rgba(255,255,255,0.75)" }}>
          <div>{new URL(SITE_URL).host}</div>
          <div style={{ display: "flex", height: 8, width: 220, borderRadius: 8, background: "linear-gradient(90deg, rgba(255,255,255,0.9), rgba(237,140,51,0.95))" }} />
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: fonts.length ? fonts : undefined },
  );
}
