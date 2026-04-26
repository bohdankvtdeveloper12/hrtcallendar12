/**
 * Local dev API matching the Expo app’s `EXPO_PUBLIC_API_URL` (e.g. http://localhost:3000/api).
 * Implements: POST /auth/guest, GET/POST /auth/* used by the client, GET/PUT /board.
 * Production deployments should provide the same contract (or extend this server).
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";

import cors from "cors";
import express from "express";
import jwt from "jsonwebtoken";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "data");
const DATA_FILE = join(DATA_DIR, "app-state.json");
const GUEST_LOCALPART = "guest+";

const JWT_SECRET = (process.env.JWT_SECRET || "hrt-dev-jwt-secret-change-in-production").trim();
const PORT = Math.max(0, parseInt(String(process.env.PORT || "3000"), 10)) || 3000;
const API_PREFIX = "/api";

const EMPTY_BOARD = {
  nodes: [],
  nodesByDate: {},
  linksByDate: {},
  entries: [],
  boardViewportByDate: {},
};

function nowIso() {
  return new Date().toISOString();
}

function loadState() {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!existsSync(DATA_FILE)) {
    return {
      nextGuestNumber: 1,
      usersById: {},
      refreshById: {},
      boardByUserId: {},
    };
  }
  try {
    return JSON.parse(readFileSync(DATA_FILE, "utf8"));
  } catch {
    return {
      nextGuestNumber: 1,
      usersById: {},
      refreshById: {},
      boardByUserId: {},
    };
  }
}

let state = loadState();

function persist() {
  writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), "utf8");
}

function toPublicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    hasPassword: u.hasPassword !== false,
    isGuest: u.isGuest === true,
    guestNumber: typeof u.guestNumber === "number" ? u.guestNumber : undefined,
  };
}

function makeAccessToken(userId) {
  return jwt.sign({ sub: userId, typ: "access" }, JWT_SECRET, { expiresIn: "7d" });
}

function issueRefreshId() {
  return randomBytes(32).toString("hex");
}

const app = express();
app.use(
  cors({
    origin: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Accept", "Authorization"],
  }),
);
app.use(express.json({ limit: "4mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

function getBearerUserId(req) {
  const h = req.headers.authorization;
  if (!h || typeof h !== "string" || !h.startsWith("Bearer ")) return null;
  const t = h.slice(7);
  try {
    const p = jwt.verify(t, JWT_SECRET);
    if (p.typ !== "access" || typeof p.sub !== "string") return null;
    return p.sub;
  } catch {
    return null;
  }
}

const authRouter = express.Router();

/** POST /auth/guest */
authRouter.post("/guest", (_req, res) => {
  state = loadState();
  const n = state.nextGuestNumber;
  const id = randomBytes(16).toString("hex");
  const email = `${GUEST_LOCALPART}${n}@guest.hrtapp.local`;
  const user = {
    id,
    email,
    firstName: "guest",
    lastName: String(n),
    hasPassword: false,
    isGuest: true,
    guestNumber: n,
  };
  state.usersById[id] = user;
  state.nextGuestNumber = n + 1;
  const access = makeAccessToken(id);
  const refresh = issueRefreshId();
  state.refreshById[refresh] = { userId: id, createdAt: nowIso() };
  if (!state.boardByUserId[id]) {
    state.boardByUserId[id] = { board: { ...EMPTY_BOARD }, updatedAt: null };
  }
  persist();
  res.json({ token: access, refreshToken: refresh, user: toPublicUser(user) });
});

/** GET /auth/me */
authRouter.get("/me", (req, res) => {
  const userId = getBearerUserId(req);
  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  state = loadState();
  const u = state.usersById[userId];
  if (!u) {
    return res.status(401).json({ error: "Unknown user" });
  }
  res.json({ user: toPublicUser(u) });
});

/** POST /auth/refresh */
authRouter.post("/refresh", (req, res) => {
  const refreshToken = req.body && typeof req.body.refreshToken === "string" ? req.body.refreshToken : "";
  if (!refreshToken) {
    return res.status(401).json({ error: "Invalid refresh" });
  }
  state = loadState();
  const r = state.refreshById[refreshToken];
  if (!r) {
    return res.status(401).json({ error: "Invalid refresh" });
  }
  const u = state.usersById[r.userId];
  if (!u) {
    delete state.refreshById[refreshToken];
    persist();
    return res.status(401).json({ error: "Unknown user" });
  }
  delete state.refreshById[refreshToken];
  const newRefresh = issueRefreshId();
  state.refreshById[newRefresh] = { userId: u.id, createdAt: nowIso() };
  const token = makeAccessToken(u.id);
  persist();
  res.json({ token, refreshToken: newRefresh, user: toPublicUser(u) });
});

/** Stubs: register / login return 501 so dev knows to add real handlers if needed. */
authRouter.post("/register", (_req, res) => {
  res.status(501).json({ error: "Not implemented in api-dev. Use your production /auth/register." });
});
authRouter.post("/login", (_req, res) => {
  res.status(501).json({ error: "Not implemented in api-dev. Use your production /auth/login." });
});
authRouter.post("/google", (_req, res) => {
  res.status(501).json({ error: "Not implemented in api-dev." });
});

/** DELETE /auth/account */
authRouter.delete("/account", (req, res) => {
  const userId = getBearerUserId(req);
  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  state = loadState();
  if (!state.usersById[userId]) {
    return res.status(401).json({ error: "Unknown user" });
  }
  for (const [k, v] of Object.entries(state.refreshById)) {
    if (v.userId === userId) {
      delete state.refreshById[k];
    }
  }
  delete state.usersById[userId];
  delete state.boardByUserId[userId];
  persist();
  return res.status(204).end();
});

app.use(`${API_PREFIX}/auth`, authRouter);

const boardRouter = express.Router();

boardRouter.get("/", (req, res) => {
  const userId = getBearerUserId(req);
  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  state = loadState();
  if (!state.usersById[userId]) {
    return res.status(401).json({ error: "Unknown user" });
  }
  const b = state.boardByUserId[userId];
  if (!b) {
    return res.json({ board: { ...EMPTY_BOARD }, updatedAt: null });
  }
  return res.json({ board: b.board, updatedAt: b.updatedAt });
});

boardRouter.put("/", (req, res) => {
  const userId = getBearerUserId(req);
  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  state = loadState();
  if (!state.usersById[userId]) {
    return res.status(401).json({ error: "Unknown user" });
  }
  const body = req.body;
  if (!body || typeof body !== "object") {
    return res.status(400).json({ error: "Invalid body" });
  }
  const updatedAt = nowIso();
  state.boardByUserId[userId] = { board: body, updatedAt };
  persist();
  return res.json({ ok: true, updatedAt });
});

app.use(`${API_PREFIX}/board`, boardRouter);

app.listen(PORT, () => {
  console.log(`[api-dev] http://127.0.0.1:${PORT}${API_PREFIX} (e.g. POST /api/auth/guest)`);
  console.log(`[api-dev] data file: ${DATA_FILE}`);
});
