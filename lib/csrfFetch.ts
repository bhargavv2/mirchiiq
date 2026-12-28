/** POST helper for the browser: attaches the CSRF token of the signed-in session. */
export async function csrfFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const session = await fetch("/api/auth/session", { cache: "no-store" }).then((r) =>
    r.json()
  );
  const headers = new Headers(init.headers);
  if (session.csrfToken) headers.set("x-csrf-token", session.csrfToken);
  return fetch(url, { ...init, headers });
}
