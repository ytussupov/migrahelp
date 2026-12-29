import { exchangeAndStoreAppleCredential } from "../_shared/apple-auth.ts";
import { json, requireMethod, requireUser, safeHandler } from "../_shared/http.ts";

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const { user } = await requireUser(request);
  const body = await request.json();
  const code = typeof body.authorization_code === "string" ? body.authorization_code : "";
  if (!code || code.length > 4096) return json({ error: "Apple authorization code is missing." }, 400);
  await exchangeAndStoreAppleCredential(user.id, code);
  return json({ linked: true });
}));
