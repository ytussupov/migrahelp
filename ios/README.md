# MigraHelp для iOS

Нативное приложение на SwiftUI для iOS 16+. Работает напрямую с Supabase: авторизация, база (PostgREST),
хранилище файлов и серверные функции. Откройте `MigraHelp.xcodeproj` в Xcode и выберите схему `MigraHelp`.

## Возможности

- Карта Алматы и других городов: поиск мест по категориям, кластеры, маршруты. Основной источник — 2GIS
  (через серверную функцию), запасной — Apple Maps. Демо-точек нет.
- Семейный план переезда: отдельные шаги по ВНЖ, медицине и учёбе детей для каждого члена семьи.
- Язык интерфейса выбирается в приложении и сохраняется в профиле.
- Главный экран-виджет: статус документов и чек-листа, вход в чат, курсы Нацбанка РК; светлая и тёмная тема.
- Вход по email и паролю, через Apple, Google и Telegram. Сессии хранятся в Keychain, есть сброс пароля.
- Сейф документов: закрытое хранилище, явное согласие на ИИ-обработку, ссылки для отправки на 24 часа, удаление.
- Чек-листы процедур, история чата, потоковые ответы MigraAI, подписки через StoreKit 2.
- Удаление аккаунта в приложении: отзыв авторизации Apple, удаление файлов и пользователя.
- Калькулятор 183 дней пребывания с историей поездок (справочно, ст. 217 Налогового кодекса РК).
- Черновики заявлений на русском и казахском, SOS-звонки, ссылки на официальные источники.

## Настройка приложения

1. Создайте проект Supabase, включите вход по email и регистрацию новых пользователей
   (**Authentication → Providers → Email**). Примените миграции: `supabase db push` после `supabase link`.
2. Скопируйте `Secrets.xcconfig.example` в `Secrets.xcconfig` и укажите URL проекта и публичный ключ.
   Файл не попадает в git. Секретный (service role) ключ в приложение не добавляйте никогда.
3. В Supabase Auth укажите адрес сайта, добавьте `migrahelp://auth-callback` в разрешённые адреса
   перенаправления и настройте SMTP для писем. Для входа через Google настройте OAuth отдельно.
4. Включите Sign in with Apple для App ID `com.migrahelp.ios` в Apple Developer и в Xcode-таргете.
   В Supabase Auth включите провайдера Apple и укажите App ID как разрешённый client ID.
5. Укажите `MIGRAHELP_PRIVACY_URL` и `MIGRAHELP_TERMS_URL` в `Secrets.xcconfig`. Шаблоны документов лежат
   в `../docs/legal/`: заполните все поля, опубликуйте по HTTPS и укажите тот же адрес политики в App Store Connect.
6. В App Store Connect создайте группу автопродлеваемых подписок с нужными product ID, названиями, ценами
   и скриншотами для проверки. Покупка и восстановление работают через StoreKit 2.
7. Для 2GIS задеплойте функцию `almaty-places` и задайте серверный секрет `TWOGIS_API_KEY`.
   Без него приложение ищет места через Apple Maps.

Сборка из командной строки:
`xcodebuild -project MigraHelp.xcodeproj -scheme MigraHelp -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build`

## Серверные функции

Серверные значения из `../supabase/.env.example` задаются как секреты Supabase (`supabase secrets set ...`).
Примените все миграции и задеплойте функции, которыми пользуется приложение: `migra-ai`, `app-config`,
`knowledge-ingest`, `delete-account`, `apple-link-credential`, `verify-apple-purchase`,
`apple-server-notifications`, `document-ocr`, `check-document`, `analyze-contract`, `generate-letter`.

- **MigraAI** по умолчанию работает через Groq: `MIGRAAI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_CHAT_MODEL`.
  Ключи провайдеров хранятся только на сервере. Можно переключиться на xAI или OpenAI без изменений в приложении.
- **Распознавание документов, проверка документов и анализ договора** работают через Groq
  (модель `GROQ_VISION_MODEL`). Если задан `OPENAI_API_KEY`, используется OpenAI.
- **База знаний**: поиск по ключевым словам в проверенных официальных источниках (`knowledge_chunks`).
  Если источников нет, ассистент честно говорит, что не может проверить местные требования.
- **Проверка покупок Apple**: `APPLE_BUNDLE_ID`, `APPLE_ISSUER_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`,
  а также `APPLE_NOTIFICATION_TOKEN` для App Store Server Notifications V2.
- **Sign in with Apple** и отзыв токена при удалении аккаунта: `APPLE_SIGNIN_CLIENT_ID`, `APPLE_SIGNIN_TEAM_ID`,
  `APPLE_SIGNIN_KEY_ID`, `APPLE_SIGNIN_PRIVATE_KEY`, `APPLE_TOKEN_ENCRYPTION_KEY` (32 байта в base64).
- **Telegram**: имя бота, домен, разрешённый в BotFather, токен бота и `TELEGRAM_SESSION_SECRET` (от 32 символов).
- **Функции, не настроенные на сервере**, скрываются в приложении через `app-config`.

## Юридические ограничения

Чек-лист — общий план для Казахстана, а не индивидуальная юридическая консультация. Счётчик 183 дней —
справочный календарь, он не определяет налоговое резидентство и не считает налоги. Данные о поездках
хранятся только на устройстве. Список юристов не показывается как проверенный, пока база не проверена вручную.

## Публикация в App Store

Пошаговая инструкция, ответы для App Store Connect (App Privacy, возрастной рейтинг, заметки для проверки)
и настройка подписок — в [APP_STORE_SUBMISSION.md](APP_STORE_SUBMISSION.md).
Юридические страницы публикуются скриптом `../scripts/publish-legal.sh`.
