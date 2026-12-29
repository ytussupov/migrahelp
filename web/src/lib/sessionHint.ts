/**
 * Runs in <head> before hydration: if Supabase has a stored session (`sb-<ref>-auth-token`), mark <html data-session>
 * so CSS can hide signed-out-only content (the landing page) without a flash. AuthProvider keeps the attribute in
 * sync once the real session state is known (e.g. an expired session removes it again).
 */
export const SESSION_HINT_SCRIPT =
  "try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&/^sb-.+-auth-token$/.test(k)){document.documentElement.setAttribute('data-session','1');break}}}catch(e){}";

export function syncSessionHint(signedIn: boolean) {
  if (signedIn) document.documentElement.setAttribute("data-session", "1");
  else document.documentElement.removeAttribute("data-session");
}
