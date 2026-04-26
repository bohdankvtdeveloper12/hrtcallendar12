import { getAuthApiBaseUrl, tryRefreshWithStoredRefresh } from "./authApi";
import type { QuickBoardPayload } from "../../lib/quickBoardStore";

const TRAILING_SLASH = /\/+$/;

/** JWT invalid or expired — callers should sign the user out. */
export class ApiSessionExpiredError extends Error {
  constructor(message = "Session expired") {
    super(message);
    this.name = "ApiSessionExpiredError";
  }
}

export type PutRemoteBoardOk = { kind: "ok"; updatedAt: string };
export type PutRemoteBoardConflict = {
  kind: "conflict";
  board: QuickBoardPayload;
  updatedAt: string;
};
export type PutRemoteBoardError = {
  kind: "error";
  status: number;
  message?: string;
};
export type PutRemoteBoardNetworkError = { kind: "network" };
export type PutRemoteBoardResult =
  | PutRemoteBoardOk
  | PutRemoteBoardConflict
  | PutRemoteBoardError
  | PutRemoteBoardNetworkError;

function boardDebug(label: string, payload?: Record<string, unknown>) {
  if (!__DEV__) return;
  if (payload) {
    console.log(`[boardApi] ${label}`, payload);
  } else {
    console.log(`[boardApi] ${label}`);
  }
}

function isLikelyUnreachableHostError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const m = err.message.toLowerCase();
  return (
    m.includes("network request failed") ||
    m.includes("failed to fetch") ||
    m.includes("load failed")
  );
}

async function parseJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { error: "Invalid response from server" };
  }
}

async function sleep(ms: number) {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function fetchRemoteBoard(token: string): Promise<{
  board: QuickBoardPayload;
  updatedAt: string | null;
}> {
  const base = getAuthApiBaseUrl().replace(TRAILING_SLASH, "");
  const url = `${base}/board`;
  boardDebug("GET /board", { url });

  const request = async (access: string) =>
    fetch(url, {
      method: "GET",
      headers: { Accept: "application/json", Authorization: `Bearer ${access}` },
    });

  let access = token;
  let res: Response;
  try {
    res = await request(access);
  } catch (e) {
    if (isLikelyUnreachableHostError(e)) {
      throw new Error("Network request failed while loading board.");
    }
    throw e instanceof Error ? e : new Error(String(e));
  }
  if (res.status === 401) {
    const next = await tryRefreshWithStoredRefresh();
    if (next) {
      access = next;
      try {
        res = await request(access);
      } catch (e) {
        if (isLikelyUnreachableHostError(e)) {
          throw new Error("Network request failed while loading board.");
        }
        throw e instanceof Error ? e : new Error(String(e));
      }
    }
  }
  const data = (await parseJson(res)) as {
    board?: QuickBoardPayload;
    updatedAt?: string | null;
    error?: string;
  };
  if (res.status === 401) {
    throw new ApiSessionExpiredError(
      typeof data?.error === "string" ? data.error : "Session expired",
    );
  }
  if (!res.ok) {
    throw new Error(typeof data?.error === "string" ? data.error : `Board load failed (${res.status})`);
  }
  if (!data.board) {
    throw new Error("Invalid board response");
  }
  return { board: data.board, updatedAt: data.updatedAt ?? null };
}

const MAX_PUT_ATTEMPTS = 5;
const NETWORK_BACKOFF_MS = [0, 320, 900, 2000];

function buildPutHeaders(access: string, baseUpdatedAt: string | null): Record<string, string> {
  const h: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    Authorization: `Bearer ${access}`,
  };
  if (baseUpdatedAt != null && baseUpdatedAt.length > 0) {
    h["X-Board-Base-Updated-At"] = baseUpdatedAt;
  }
  return h;
}

async function tryPutOnce(
  url: string,
  access: string,
  body: QuickBoardPayload,
  baseUpdatedAt: string | null,
): Promise<Response> {
  try {
    return await fetch(url, {
      method: "PUT",
      headers: buildPutHeaders(access, baseUpdatedAt),
      body: JSON.stringify(body),
    });
  } catch (e) {
    if (isLikelyUnreachableHostError(e)) {
      await sleep(320);
      return await fetch(url, {
        method: "PUT",
        headers: buildPutHeaders(access, baseUpdatedAt),
        body: JSON.stringify(body),
      });
    }
    throw e;
  }
}

/**
 * Saves the board blob. Sends `X-Board-Base-Updated-At` when `baseUpdatedAt` is non-null
 * so the Worker can return 409 if the row changed (optimistic concurrency).
 * Retries transient network failures. When `mergeOnConflict` is set, applies it on 409 and retries.
 */
export async function putRemoteBoard(
  token: string,
  payload: QuickBoardPayload,
  options: {
    baseUpdatedAt: string | null;
    mergeOnConflict?: (
      remoteBoard: QuickBoardPayload,
      attemptedPayload: QuickBoardPayload,
    ) => QuickBoardPayload;
  },
): Promise<PutRemoteBoardResult> {
  const baseUrl = getAuthApiBaseUrl().replace(TRAILING_SLASH, "");
  const url = `${baseUrl}/board`;
  const { baseUpdatedAt, mergeOnConflict } = options;

  let access = token;
  let body = payload;
  let attemptBase = baseUpdatedAt;

  for (let attempt = 0; attempt < MAX_PUT_ATTEMPTS; attempt++) {
    if (attempt > 0) {
      await sleep(NETWORK_BACKOFF_MS[Math.min(attempt - 1, NETWORK_BACKOFF_MS.length - 1)] ?? 900);
    }

    let res: Response;
    try {
      res = await tryPutOnce(url, access, body, attemptBase);
    } catch (e) {
      if (__DEV__) {
        console.warn("[boardApi] PUT /board network error", e);
      }
      continue;
    }

    if (res.status === 401) {
      const next = await tryRefreshWithStoredRefresh();
      if (next) {
        access = next;
        try {
          res = await tryPutOnce(url, access, body, attemptBase);
        } catch (e) {
          if (__DEV__) {
            console.warn("[boardApi] PUT /board after refresh failed", e);
          }
          continue;
        }
      }
    }

    const data = (await parseJson(res)) as {
      ok?: boolean;
      updatedAt?: string;
      error?: string;
      board?: QuickBoardPayload;
    };

    if (res.status === 401) {
      throw new ApiSessionExpiredError(
        typeof data?.error === "string" ? data.error : "Session expired",
      );
    }

    if (res.status === 409 && data.board && typeof data.updatedAt === "string") {
      if (!mergeOnConflict) {
        return {
          kind: "conflict",
          board: data.board,
          updatedAt: data.updatedAt,
        };
      }
      body = mergeOnConflict(data.board, body);
      attemptBase = data.updatedAt;
      continue;
    }

    if (!res.ok) {
      if (__DEV__) {
        console.warn("[boardApi] PUT /board rejected", {
          status: res.status,
          error: data?.error,
        });
      }
      return {
        kind: "error",
        status: res.status,
        message: typeof data?.error === "string" ? data.error : undefined,
      };
    }

    const updatedAt =
      typeof data.updatedAt === "string" && data.updatedAt.length > 0
        ? data.updatedAt
        : new Date().toISOString();
    return { kind: "ok", updatedAt };
  }

  return {
    kind: "error",
    status: 409,
    message: mergeOnConflict
      ? "Could not save after merging with the server. Try again."
      : "Too many retries.",
  };
}
