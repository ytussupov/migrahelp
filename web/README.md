# MigraHelp — веб-версия

Тот же продукт, что iOS-приложение, но для браузера: тот же сервер Supabase, те же аккаунты, документы,
MigraAI и синхронизация прогресса (таблица `user_sync`). Переводы берутся из `../ios/MigraHelp/*.lproj`
(скрипт `npm run strings` запускается автоматически перед `dev` и `build`), строки только для веба —
в `src/i18n/extra/*.json`.

## Запуск локально
```bash
npm install
npm run dev
```
Откройте http://localhost:3000.

## Деплой на Vercel
1. Зарегистрируйтесь на https://vercel.com (через GitHub) и импортируйте репозиторий.
   **Root Directory: `web`**. Framework определится сам (Next.js).
2. Environment Variables: значения из `.env.example`; `NEXT_PUBLIC_SITE_URL` = адрес сайта.
3. Deploy. Свой домен: Project → Settings → Domains.

Или из терминала: `npx vercel` (из папки `web`), затем `npx vercel --prod`.

## Настройки Supabase для сайта
- Authentication → URL Configuration: Site URL = адрес сайта; Redirect URLs: `https://<сайт>/auth/callback`
  (и `http://localhost:3000/auth/callback` для разработки). `migrahelp://auth-callback` для iOS оставьте.
- Authentication → Providers: Google / Apple — добавьте тот же callback.
- Edge Functions → Secrets: `MIGRAHELP_WEB_URL` = адрес сайта (возврат из оплаты Stripe),
  `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PREMIUM` — для подписки Premium на сайте.
