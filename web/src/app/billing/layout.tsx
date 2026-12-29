import "../globals.css";

/** Root layout for Stripe return URLs, which live outside the [lang] tree. */
export default function BillingLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className="antialiased">{children}</body>
    </html>
  );
}
