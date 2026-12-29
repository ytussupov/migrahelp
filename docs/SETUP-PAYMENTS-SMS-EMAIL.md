# MigraHelp: подключение оплаты, SMS и кодов на почту

Код уже готов и задеплоен. Остались шаги в ваших кабинетах: ключи вводите только вы сами.
Команды `supabase …` запускайте в папке проекта:
(корень репозитория)

---

## 1. Оплата Premium 3990 ₸/мес на сайте (CloudPayments)

Цена 3990 ₸ уже записана на сервере (`PREMIUM_PRICE_KZT=3990`).

1. Подайте заявку от ТОО на https://cloudpayments.kz («Подключиться»). Понадобятся БИН, реквизиты расчётного счёта ТОО и сайт https://www.migrahelp.org.
   Деньги приходят на счёт ТОО, оттуда переводите на бизнес-карту или вывод себе.
2. После одобрения откройте кабинет → «Сайты» → ваш сайт → «Настройки». Скопируйте **Public ID** и **Пароль для API (API Secret)**.
3. Там же, в разделе «Уведомления», включите 5 уведомлений, метод POST:
   - Check: `https://bkuoztsipjzicrwqszbl.supabase.co/functions/v1/cloudpayments-webhook?type=check`
   - Pay: `…/cloudpayments-webhook?type=pay`
   - Fail: `…/cloudpayments-webhook?type=fail`
   - Recurrent: `…/cloudpayments-webhook?type=recurrent`
   - Cancel: `…/cloudpayments-webhook?type=cancel`
4. В терминале:
   ```bash
   supabase secrets set CLOUDPAYMENTS_PUBLIC_ID=ваш_public_id CLOUDPAYMENTS_API_SECRET=ваш_api_secret
   ```
5. Через 5 минут кнопка «Оформить Premium — 3 990 ₸/мес» появится на https://www.migrahelp.org/ru/premium.
   Первую оплату сделайте своей картой и сразу отмените подписку в профиле, чтобы проверить весь цикл.

## 2. Premium 3990 ₸ в iPhone-приложении (App Store)

1. App Store Connect → ваше приложение → «Подписки» → `com.migrahelp.ios.premium.monthly` → «Цена». Для Казахстана выберите ближайшую к 3 990 ₸.
2. Чтобы сервер подтверждал покупки из App Store: App Store Connect → «Пользователи и доступ» → «Интеграции» → «In-App Purchase» → создайте ключ. Затем:
   ```bash
   supabase secrets set APPLE_ISSUER_ID=... APPLE_KEY_ID=... APPLE_PRIVATE_KEY="$(cat ~/Downloads/SubscriptionKey_XXXX.p8)"
   ```

## 3. Вход по телефону: код в Telegram или SMS

Самый дешёвый вариант — Telegram Gateway, около $0.01 (примерно 5 ₸) за код. Код приходит в приложение Telegram на этот номер.

1. Откройте https://gateway.telegram.org, войдите своим Telegram и пополните баланс (хватит $5–10). Скопируйте **API token**.
2. Supabase → Authentication → Sign In / Providers → **Phone** → включить.
3. Supabase → Authentication → **Auth Hooks** → «Send SMS hook» → тип HTTPS → URL
   `https://bkuoztsipjzicrwqszbl.supabase.co/functions/v1/send-sms` → «Generate secret» → скопируйте секрет (`v1,whsec_…`) → Save.
4. В терминале:
   ```bash
   supabase secrets set TELEGRAM_GATEWAY_TOKEN=ваш_токен SEND_SMS_HOOK_SECRET="v1,whsec_ваш_секрет"
   ```
5. Через 5 минут на сайте и в приложении появится вкладка «Телефон».

Обычные SMS, например для тех, у кого нет Telegram, можно добавить позже: Mobizon.kz (около 10–15 ₸ за SMS) —
`supabase secrets set MOBIZON_API_KEY=... MOBIZON_SENDER=MigraHelp`. Функция сама попробует сначала Telegram, потом SMS.

## 4. Коды на почту (бесплатно до 3000 писем в месяц)

Встроенная почта Supabase отправляет всего несколько писем в час. Для реальных пользователей нужен Resend.

1. https://resend.com → зарегистрируйтесь → Domains → Add `migrahelp.org`.
   Resend покажет DNS-записи: добавьте их в Vercel → Domains → migrahelp.org → DNS Records и дождитесь статуса Verified.
2. Resend → API Keys → Create → скопируйте ключ `re_…`.
3. Supabase → Authentication → **SMTP Settings** → Enable custom SMTP:
   - Host `smtp.resend.com`, Port `465`, Username `resend`, Password = ваш ключ `re_…`
   - Sender email `no-reply@migrahelp.org`, Sender name `MigraHelp`
4. Supabase → Authentication → **Email Templates**: в шаблонах «Magic Link» и «Confirm signup» должен быть код `{{ .Token }}`, например:
   `Ваш код MigraHelp: <b>{{ .Token }}</b>`
5. Тот же ключ включит email-напоминания о сроках:
   ```bash
   supabase secrets set RESEND_API_KEY=ваш_ключ
   ```
