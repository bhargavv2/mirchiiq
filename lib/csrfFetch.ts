export interface SessionFetchPayload {
  authenticated?: boolean;
  userId?: string | null;
  displayNameEn?: string | null;
  displayNameTe?: string | null;
  regionLabel?: string | null;
  defaultPassportToken?: string | null;
  primaryLotId?: string | null;
  role?: string;
  organizationId?: string | null;
  csrfToken?: string | null;
}

// `undefined` = unknown (not fetched yet); `null` = confirmed unauthenticated (no CSRF needed).
let cachedCsrfToken: string | null | undefined = undefined;
let inflightSessionFetch: Promise<SessionFetchPayload> | null = null;

export function setCachedCsrfToken(token: string | null): void {
  cachedCsrfToken = token;
}

/**
 * Shared, in-flight deduplicated `/api/auth/session` fetcher so AppContext and
 * mutation helpers never emit duplicate session round-trips on page load.
 */
export async function fetchSessionShared(forceRefresh = false): Promise<SessionFetchPayload> {
  if (!forceRefresh && inflightSessionFetch) {
    return inflightSessionFetch;
  }

  const task = fetch("/api/auth/session", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) {
        cachedCsrfToken = null;
        return { authenticated: false } as SessionFetchPayload;
      }
      const data = (await res.json()) as SessionFetchPayload;
      cachedCsrfToken = data.csrfToken ?? null;
      return data;
    })
    .catch(() => {
      cachedCsrfToken = null;
      return { authenticated: false } as SessionFetchPayload;
    })
    .finally(() => {
      inflightSessionFetch = null;
    });

  inflightSessionFetch = task;
  return task;
}

/**
 * Eliminates the extra sequential `/api/auth/session` waterfall on mutations
 * by reusing cached/known CSRF tokens, and automatically updates cache on response.
 */
export async function csrfFetch(url: string, init: RequestInit = {}): Promise<Response> {
  let token = cachedCsrfToken;
  if (token === undefined) {
    const session = await fetchSessionShared();
    token = session.csrfToken ?? null;
  }

  const headers = new Headers(init.headers);
  if (token) {
    headers.set("x-csrf-token", token);
  }

  let res = await fetch(url, { ...init, headers });

  // Automatic single retry if CSRF token rotated after login/tab switch
  if (res.status === 403) {
    const fresh = await fetchSessionShared(true);
    if (fresh.csrfToken && fresh.csrfToken !== token) {
      const retryHeaders = new Headers(init.headers);
      retryHeaders.set("x-csrf-token", fresh.csrfToken);
      res = await fetch(url, { ...init, headers: retryHeaders });
    }
  }

  // Update cached CSRF token immediately when auth endpoints return a fresh token
  if (res.ok && url.startsWith("/api/auth/")) {
    const clone = res.clone();
    void clone
      .json()
      .then((body: { csrfToken?: string | null; loggedOut?: boolean }) => {
        if (body?.loggedOut) {
          cachedCsrfToken = null;
        } else if (body && "csrfToken" in body) {
          cachedCsrfToken = body.csrfToken ?? null;
        }
      })
      .catch(() => undefined);
  }

  return res;
}
