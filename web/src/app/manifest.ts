import type { MetadataRoute } from "next";

/**
 * Lets people install the site (Android, desktop Chrome/Edge show `beforeinstallprompt` → "Установить приложение";
 * iOS "Add to Home Screen"). Chromium's install criteria need 192 px and 512 px icons.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MigraHelp",
    short_name: "MigraHelp",
    description: "План, документы и помощь для переезда — в одном месте",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f2f2f7",
    theme_color: "#5856d6",
    categories: ["productivity", "travel", "utilities"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon.png", sizes: "1024x1024", type: "image/png", purpose: "any" },
    ],
  };
}
