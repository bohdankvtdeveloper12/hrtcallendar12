/**
 * Copy into your `hrt-calendar-api` Cloudflare Worker (Hono, itty-router, or `fetch` switch).
 * Your production API at …/api/auth/guest currently returns 404; this route must exist for
 * “Continue as guest” in the Expo app.
 *
 * 1) Run `cf-guest-d1.sql` and extend your `users` / refresh storage to match (or change SQL below).
 * 2) `npm i jose` in the worker project (or reuse your own JWT/refresh code from /auth/login).
 * 3) Expose: POST {origin}/api/auth/guest  with body "{}"  → { token, refreshToken, user }
 *    (same shape as your register/login responses).
 * 4) /auth/me must return `isGuest: true` and `guestNumber` for guest users (see `AuthUser` in the app).
 */

import { SignJWT } from "jose";

type Env = {
  DB: D1Database;
  /** Same secret you use to verify Bearer tokens in /auth/me. */
  JWT_SECRET: string;
};

function textEncoder(s: string) {
  return new TextEncoder().encode(s);
}

async function signAccessToken(
  userId: string,
  secret: string,
) {
  const k = textEncoder(secret);
  return new SignJWT({ typ: "access" as const })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(k);
}

function userJsonFromUserRow(row: {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  is_guest: number;
  guest_number: number | null;
  has_password: number;
}) {
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    isGuest: row.is_guest === 1,
    guestNumber: row.guest_number == null ? undefined : row.guest_number,
    hasPassword: row.has_password !== 0,
  };
}

/**
 * Use from your main fetch handler, e.g. if (url.pathname === "/api/auth/guest" && m === "POST")
 */
export async function handlePostAuthGuest(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  // Optional: if you already have this route, return it from your project’s implementation.

  const userId = crypto.randomUUID();
  const refresh = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");

  try {
    // Next guest number
    await env.DB.prepare("UPDATE app_guest_seq SET n = n + 1 WHERE singleton = 1").run();
    const nRow = await env.DB.prepare("SELECT n FROM app_guest_seq WHERE singleton = 1")
      .first<{ n: number }>();
    const n = nRow?.n;
    if (n == null || n < 1) {
      return json({ error: "Server misconfigured: app_guest_seq" }, 500);
    }

    const email = `guest+${n}@guest.hrtapp.local`;
    const firstName = "guest";
    const lastName = String(n);

    // --- Adopt this INSERT to your real `users` table. Column names are camelCase in TS but use your DB names.
    // Example assumes columns: id, email, first_name, last_name, is_guest, guest_number, has_password, password_hash
    await env.DB
      .prepare(
        `INSERT INTO users
        (id, email, first_name, last_name, is_guest, guest_number, has_password, password_hash)
         VALUES (?, ?, ?, ?, 1, ?, 0, NULL)`,
      )
      .bind(userId, email, firstName, lastName, n)
      .run();

    // Refresh: align with your existing /auth/refresh. Example table:
    // CREATE TABLE IF NOT EXISTS refresh_tokens (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT);
    const createdAt = new Date().toISOString();
    await env.DB
      .prepare("INSERT INTO refresh_tokens (id, user_id, created_at) VALUES (?, ?, ?)")
      .bind(refresh, userId, createdAt)
      .run();

    // If you store plan boards in D1, also INSERT an empty board here to match your GET/PUT /board.

    const token = await signAccessToken(userId, env.JWT_SECRET);
    const row = await env.DB
      .prepare(
        "SELECT id, email, first_name, last_name, is_guest, guest_number, has_password FROM users WHERE id = ?",
      )
      .bind(userId)
      .first<{
        id: string;
        email: string;
        first_name: string;
        last_name: string;
        is_guest: number;
        guest_number: number | null;
        has_password: number;
      }>();

    if (!row) {
      return json({ error: "Insert failed" }, 500);
    }
    const user = userJsonFromUserRow(row);
    return json({ token, refreshToken: refresh, user });
  } catch (e) {
    return json(
      { error: e instanceof Error ? e.message : "Guest create failed" },
      500,
    );
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
