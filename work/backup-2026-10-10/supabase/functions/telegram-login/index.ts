import { corsPreflight } from "../_shared/http.ts";

Deno.serve((request) => {
  const preflight = corsPreflight(request);
  if (preflight) return preflight;
  if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const botUsername = Deno.env.get("TELEGRAM_BOT_USERNAME") ?? "";
  if (!/^[A-Za-z0-9_]{5,32}$/.test(botUsername)) return new Response("Telegram login is not configured.", { status: 503 });
  const page = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MigraHelp — Telegram</title><style>body{font:16px -apple-system,BlinkMacSystemFont,sans-serif;background:#f3f6fb;color:#172236;display:grid;place-items:center;min-height:100vh;margin:0}.card{background:white;border-radius:22px;padding:28px;text-align:center;box-shadow:0 10px 40px #10244818;max-width:320px}.mark{font-size:32px;color:#2057c7}p{color:#718096;line-height:1.45}</style></head><body><main class="card"><div class="mark">✦</div><h1>Вход в MigraHelp</h1><p>Telegram передаст приложению ваш профиль. MigraHelp не получает доступ к вашим сообщениям.</p><div id="login"></div></main><script async src="https://telegram.org/js/telegram-widget.js?22" data-telegram-login="${botUsername}" data-size="large" data-radius="12" data-onauth="onTelegramAuth(user)" data-request-access="write"></script><script>function onTelegramAuth(user){const payload=encodeURIComponent(JSON.stringify(user));window.location.href='migrahelp://telegram-auth?payload='+payload}</script></body></html>`;
  return new Response(page, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline' https://telegram.org https://oauth.telegram.org; frame-src https://oauth.telegram.org; style-src 'unsafe-inline'; base-uri 'none'; form-action https://oauth.telegram.org",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
});
