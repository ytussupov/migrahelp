import type { Metadata } from "next";
import "../globals.css";

export const metadata: Metadata = { title: "MigraHelp", robots: { index: false } };

/** Root layout for the OAuth / email-link callback, which lives outside the [lang] tree. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className="antialiased">{children}</body>
    </html>
  );
}
