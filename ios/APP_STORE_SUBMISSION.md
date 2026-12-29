# MigraHelp — отправка в App Store

Что уже сделано в коде и на сервере — в конце файла. Ниже то, что нужно сделать вам, по порядку.

## 1. Блокеры: без них Apple не примет сборку или отклонит её

### 1.1 Xcode 26
С 28 апреля 2026 App Store Connect принимает только сборки из **Xcode 26+ (iOS 26 SDK)**. Сейчас установлен Xcode 27.0 — требование выполнено (проверено 16.10.2026).
- Минимальная iOS приложения остаётся 16.0 — менять ничего не нужно.

### 1.2 Реквизиты ТОО в юридических страницах
1. Откройте `docs/legal/public/operator.env` и впишите название ТОО, БИН и юридический адрес.
2. Запустите `scripts/publish-legal.sh` — он опубликует страницы:
   - Политика: `https://bkuoztsipjzicrwqszbl.supabase.co/storage/v1/object/public/public-site/privacy.txt`
   - Условия: `https://bkuoztsipjzicrwqszbl.supabase.co/storage/v1/object/public/public-site/terms.txt`
   - Поддержка: `https://bkuoztsipjzicrwqszbl.supabase.co/storage/v1/object/public/public-site/support.txt`

   Ссылки уже вшиты в приложение (`Secrets.xcconfig`). Тексты — черновик на основе реальной работы приложения; пусть их посмотрит юрист.

### 1.3 Почта Supabase (иначе проверяющий не сможет зарегистрироваться)
Встроенная почта Supabase отправляет письма **только участникам вашей команды Supabase**. Письмо подтверждения проверяющему Apple не придёт.
- Supabase → Authentication → **Emails → SMTP Settings** → подключите свой SMTP (например, Resend, Postmark, Mailgun или почту домена).
- Supabase → Authentication → **URL Configuration**:
  - Site URL: `https://bkuoztsipjzicrwqszbl.supabase.co/storage/v1/object/public/public-site/support.txt`
  - Redirect URLs: добавьте `migrahelp://auth-callback`

### 1.4 Демо-аккаунт для проверки
Создайте в приложении аккаунт по email (например, `appreview@…`), подтвердите почту, задайте MigraAI вопрос. Логин и пароль укажите в App Review Information (раздел 4).

## 2. Подписки Premium (выбран вариант «с подписками»)

Блок тарифов появляется в приложении **только** когда товары загружены из App Store и сервер умеет проверять покупки, поэтому до настройки проверяющий не увидит сломанную оплату.

1. App Store Connect → **Business** → подпишите **Paid Apps Agreement**, заполните банковские и налоговые данные.
2. Ваше приложение → **Subscriptions** → создайте группу «MigraHelp Premium» и один auto-renewable товар:
   - `com.migrahelp.ios.premium.monthly` — Premium, 1 месяц, $5.80, «До 500 AI-запросов в месяц»

   Для него: цена, локализованные название и описание (ru, en), скриншот для проверки (экран Профиль → Тарифы).
3. **Users and Access → Integrations → In-App Purchase** → создайте ключ. Добавьте в Supabase → Edge Functions → Secrets:
   - `APPLE_ISSUER_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (содержимое .p8)
   - `APPLE_BUNDLE_ID` = `com.migrahelp.ios`
   - `APPLE_NOTIFICATION_TOKEN` — случайная строка 32+ символа
4. App Information → **App Store Server Notifications** (Production и Sandbox, Version 2):
   `https://bkuoztsipjzicrwqszbl.supabase.co/functions/v1/apple-server-notifications?token=<APPLE_NOTIFICATION_TOKEN>`
5. При отправке версии на проверку отметьте подписку Premium в разделе **In-App Purchases and Subscriptions** этой версии — первые подписки проверяются вместе со сборкой.
6. Проверьте покупку в TestFlight sandbox-аккаунтом до отправки.

## 3. App Store Connect — карточка приложения

| Поле | Значение |
|---|---|
| Bundle ID | `com.migrahelp.ios` (включите Sign in with Apple в Identifiers) |
| Категория | Utilities (вторая — Reference) |
| Privacy Policy URL | ссылка на `privacy.txt` выше |
| Support URL | ссылка на `support.txt` выше |
| Copyright | `2026 <название ТОО>` |
| Скриншоты | iPhone 6.9" (1320×2868) и iPad 13" (2064×2752) — iPad обязателен, приложение поддерживает iPad |

### Age Rating
- Unrestricted Web Access — **No**
- Medical/Treatment Information — **Infrequent/Mild** (справочник действующих веществ лекарств и гид по поликлинике; без диагнозов и назначений)
- User-Generated Content — **No**
- Chatbot / AI-generated content: если вопрос есть в анкете — **Yes**, ответы AI справочные
- Остальное — None/No. Ожидаемый рейтинг: 13+ (из-за AI-ассистента; если анкета даст 4+, это тоже допустимо).

### App Privacy (анкета «Data Types»)
Tracking: **No** (данные не используются для отслеживания).

| Тип данных | Собирается | Связан с пользователем | Цель |
|---|---|---|---|
| Contact Info → Email Address | Да | Да | App Functionality |
| Contact Info → Name | Да (Sign in with Apple, семейный план) | Да | App Functionality |
| Identifiers → User ID | Да | Да | App Functionality |
| User Content → Other User Content (документы, вопросы MigraAI, жалобы) | Да | Да | App Functionality |
| Purchases → Purchase History | Да | Да | App Functionality |
| Other Data → Other Data Types (страна, город, статус переезда) | Да | Да | App Functionality, Product Personalization |
| Usage Data → Product Interaction (анонимные нажатия на предложения партнёров) | Да | **Нет** | Analytics |
| Location | **Нет** — используется только на устройстве, на сервер не отправляется | — | — |

Те же ответы зашиты в `MigraHelp/PrivacyInfo.xcprivacy`.

## 4. App Review Information — текст заметки (скопируйте)

```
Demo account: <email> / <password> (email confirmed).

MigraHelp is an information assistant for people relocating to Kazakhstan: document vault, relocation checklist, family plan, map of services, the MigraAI chat assistant, and daily-life modules (Services tab): medicine active-ingredient lookup with links to the official Kazakhstan drug registry, step-by-step guides (polyclinic, sole proprietorship, school, diploma recognition, driver's license, car import), a 2026 salary calculator and a Russian/Kazakh phrasebook. Medical content is reference only, does not diagnose or recommend treatment, and shows a disclaimer with emergency numbers. Partner offers, when present, are labelled "Реклама" (advertising).

AI: MigraAI answers are generated by a third-party AI provider (currently Groq, Inc.). Before the first question the app asks for explicit permission to share the question, recent chat history, profile country/city and fields of a document the user attaches (Guideline 5.1.2(i)). Consent can be withdrawn in the chat. Each answer can be copied or reported (long-press → "Пожаловаться на ответ").

Account: Sign in with Apple and email sign-in are available; the app is usable without an account. Account deletion: Profile → "Удалить аккаунт MigraHelp".

Subscriptions: one auto-renewable Premium subscription (Profile → Тарифы) with Restore Purchases and links to Terms of Use (EULA) and Privacy Policy.

The app gives reference information only, not legal advice, and does not submit documents to authorities.
```

## 5. Сборка и загрузка (в Xcode 26)
1. Откройте `ios/MigraHelp.xcodeproj`, выберите Team (Signing & Capabilities). Capability **Sign in with Apple** уже в entitlements.
2. Перед каждой загрузкой увеличьте `CURRENT_PROJECT_VERSION` в `ios/Config.xcconfig` (1 → 2 → …). `MARKETING_VERSION` = 1.0.
3. Схема **Any iOS Device** → Product → **Archive** → Distribute App → **App Store Connect** → Upload.
4. Проверьте сборку в TestFlight на реальном iPhone: регистрация, письмо, MigraAI, удаление аккаунта, покупка в sandbox.

## Что уже сделано
- Sign in with Apple; вход по email с подтверждением, сбросом пароля и повторной отправкой письма; вход через Google и Telegram показывается, только когда они включены на сервере (сейчас скрыты).
- Использование без аккаунта, удаление аккаунта в приложении. Удаление не блокируется, даже если отзыв токена Apple не настроен.
- Согласие на передачу данных AI-провайдеру с названием реального провайдера (берётся с сервера; при смене провайдера согласие запрашивается снова), отзыв согласия, копирование ответов и жалобы на них (таблица `ai_feedback`).
- Функции, не настроенные на сервере (распознавание документов и проверка договоров без `OPENAI_API_KEY`), скрыты в интерфейсе; генератор заявлений переведён на того же AI-провайдера, что и чат.
- Тарифы: условия автопродления, «Восстановить покупки», «Управлять подписками», ссылки на EULA и политику.
- `PrivacyInfo.xcprivacy`, `ITSAppUsesNonExemptEncryption = NO`, иконка 1024×1024 без прозрачности, переведённые на 6 языков тексты разрешений, все ориентации на iPad.
- Экран «Помощь и поддержка» с email и FAQ; публичные страницы политики, условий и поддержки (после `publish-legal.sh`).
- Вкладка «Сервисы» (нижняя навигация: Главная · Сервисы · MigraAI · Документы · Профиль): Медицина (поиск действующего вещества по названию лекарства + ссылки на госреестр НЦЭЛС и аптеки, гид по поликлинике и ДМС), Работа и ИП (калькулятор зарплаты 2026 «грязными/на руки», гид по ИП), Семья и учёба (школа и детсад, нострификация, вузы), Разговорник (русский/казахский, транскрипция, озвучка на устройстве), Авто (права, ввоз и регистрация авто). Медицинский и юридический контент — справочный, с предупреждениями и официальными ссылками.
- Таблицы Supabase: `medicines` + RPC `search_medicines`, `phrasebook_phrases`, `education_institutions`, `partner_offers`, `partner_offer_clicks` (миграция `202610110013_daily_modules.sql`). Партнёрские предложения помечены «Реклама» и скрыты, пока нет активных записей.
- Интерфейс полностью переведён: все строки кода есть в ru, en, kk, tr, zh-Hans, hi (хинди). В App Store Connect можно добавить локализацию карточки на Hindi (необязательно).

## Freemium и новые функции (октябрь 2026)

**Бесплатно:** гиды и чек-листы (включая «Первые 30 дней» и схемы мошенничества), личный маршрут, SOS, карта с отзывами, калькуляторы (зарплата, субсидии, пребывание, расходы), разговорник, сейф документов, жалоба на мошенника, 5 вопросов MigraAI в месяц.
**Premium ($5.80/мес):** напоминания о сроках, проверка документов по фото, безлимитный MigraAI (при обычном использовании, технический предел 3 000 запросов в месяц), проверка работодателя по БИН, шаблоны заявлений и PDF-формы.
Ограничения Premium включаются только когда товар `com.migrahelp.ios.premium.monthly` загружен из App Store и на сервере заданы ключи Apple (`APPLE_ISSUER_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`). До этого все функции открыты, баннер Premium скрыт.

**Дополнения к App Privacy:**
| Тип данных | Связан с пользователем | Цель |
|---|---|---|
| User Content → Other User Content: отзывы о местах (публикуются после модерации), жалобы на мошенников | Да (отзывы), Нет (жалобы без входа) | App Functionality |
Фото документов **не собираются**: распознавание идёт на устройстве (Apple Vision). Напоминания — локальные уведомления.

**Age Rating:** User-Generated Content — **Yes** (отзывы проходят премодерацию, есть жалоба на отзыв и скрытие автора).

**Модерация отзывов:** Supabase → Table Editor → `place_reviews` → `status`: `pending` → `approved` / `rejected`. Жалобы — в `review_reports`, жалобы на мошенников — в `fraud_reports`. Проверяйте их хотя бы раз в сутки.

**Добавьте в App Review notes:**
```
Place reviews are pre-moderated (only approved reviews are public). Users can report a review and hide an author. Document photo check runs fully on-device (Apple Vision); photos are never uploaded. Free plan: 5 MigraAI questions/month; Premium unlocks unlimited AI, reminders, photo check, employer check and letter templates. Emergency (SOS) and guides are always free.
```
