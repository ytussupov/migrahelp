import { adminClient, json, requireMethod, requireUser, safeHandler } from "../_shared/http.ts";
import { revokeAppleCredential } from "../_shared/apple-auth.ts";

Deno.serve(safeHandler(async (request) => {
  requireMethod(request, "POST");
  const { user } = await requireUser(request);
  const body = await request.json().catch(() => ({}));
  if (body.confirm !== true) return json({ error: "Explicit account deletion confirmation is required." }, 400);

  const admin = adminClient();
  await revokeAppleCredential(user.id);
  await cancelStripeSubscriptions(admin, user.id);
  await deleteUserFiles(admin, user.id);
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) throw new Error("Account deletion failed. Please contact support before retrying.");
  return json({ deleted: true });
}));

async function cancelStripeSubscriptions(admin: ReturnType<typeof adminClient>, userID: string) {
  const { data, error } = await admin.from("subscriptions")
    .select("provider_subscription_id")
    .eq("owner_id", userID)
    .eq("provider", "stripe")
    .in("status", ["active", "trialing", "past_due", "unpaid", "paused", "incomplete"]);
  if (error) throw new Error("Could not check web billing before account deletion.");
  const subscriptions = (data ?? []).map((row) => row.provider_subscription_id).filter((id): id is string => !!id);
  if (!subscriptions.length) return;
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("Stripe billing is active, but cancellation is not configured. Contact support before deleting your account.");
  for (const id of subscriptions) {
    const response = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(id)}`, {
      method: "DELETE", headers: { Authorization: `Bearer ${key}` },
    });
    if (!response.ok) throw new Error("Could not cancel a web subscription. Account deletion was not completed; contact support.");
  }
}

async function deleteUserFiles(admin: ReturnType<typeof adminClient>, userID: string) {
  const bucket = admin.storage.from("migration-documents");
  const paths: string[] = [];
  async function visit(folder: string): Promise<void> {
    let offset = 0;
    while (true) {
      const { data, error } = await bucket.list(folder, { limit: 100, offset });
      if (error) throw new Error("Could not remove private files before deleting the account.");
      for (const item of data ?? []) {
        const path = `${folder}/${item.name}`;
        if (item.id) paths.push(path);
        else await visit(path);
      }
      if ((data?.length ?? 0) < 100) break;
      offset += 100;
    }
  }
  await visit(userID);
  for (let index = 0; index < paths.length; index += 100) {
    const { error } = await bucket.remove(paths.slice(index, index + 100));
    if (error) throw new Error("Could not remove private files before deleting the account.");
  }
}
