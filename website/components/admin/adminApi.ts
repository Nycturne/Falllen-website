export interface AdminFetchResult<T> {
  ok: boolean;
  data: T | null;
  error: string | null;
}

export async function adminFetch<T>(
  url: string,
  options?: RequestInit,
): Promise<AdminFetchResult<T>> {
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers ?? {}),
      },
      cache: "no-store",
    });
    const json = (await res.json()) as {
      success?: boolean;
      data?: T | null;
      error?: string | null;
    };
    if (!res.ok || !json.success) {
      return {
        ok: false,
        data: null,
        error: json.error || `Request failed (${res.status}).`,
      };
    }
    return {
      ok: true,
      data: (json.data ?? null) as T | null,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      data: null,
      error: err instanceof Error ? err.message : "Network error.",
    };
  }
}
