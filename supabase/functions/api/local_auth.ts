/* ============================================================
   Staff sign-in on HPF Kenya's own server (docs/MARIADB-MIGRATION.md,
   phase 4): the part of Supabase Auth the portal uses, answered by the
   API itself from MariaDB.

   Two faces:
   - `routes` — the HTTP endpoints the browser's @supabase/auth-js calls
     (sign in with a password, refresh, sign out, who am I, "forgot
     password" and its emailed link, settings, public keys), in Supabase
     Auth's shapes, so the pages need only a new address.
   - the server-side calls the API makes (`admin.createUser`,
     `admin.updateUserById`, `admin.listUsers`, `getUser`,
     `resetPasswordForEmail`), in supabase-js's shapes.

   Accounts live in `auth_users` (copied from Supabase with their bcrypt
   password hashes, so nobody has to choose a new password). Access tokens
   are ES256 JWTs, an hour long, signed with HPF_AUTH_SIGNING_KEY; the API
   checks them with the matching public key, as it checks Supabase's.
   Refresh tokens are random, stored only as SHA-256 hashes, and rotate on
   every use; one used twice (outside a 10-second grace for two tabs
   refreshing at once) ends the whole session. Recovery links work once,
   for an hour, and only lead back to one of the portal's own addresses.
   ============================================================ */
import { Hono } from "hono";
import bcrypt from "bcryptjs";
import { type Jwk, verifyAccessToken } from "./jwt.ts";

// deno-lint-ignore no-explicit-any
type Any = any;
type Row = Record<string, Any>;
type Pool = { query: (sql: string, args?: unknown[]) => Promise<[Any, Any]> };

export type LocalAuthOptions = {
  pool: () => Promise<Pool>;
  /** `${public address}/auth/v1` — the tokens' issuer, as SUPABASE_URL's was. */
  issuer: string;
  /** HPF_AUTH_SIGNING_KEY: a private EC P-256 JWK (with kid), as JSON. */
  signingKey: string;
  /** Where an emailed link may lead (the portal's addresses); the first is the default. */
  siteUrls: string[];
  /** Sends a recovery email; false or an error when mail isn't set up. */
  sendRecoveryEmail: (to: string, link: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  /** Tests: the clock. */
  now?: () => number;
};

const ACCESS_TTL_S = 3600;
const REFRESH_IDLE_DAYS = 30;
const REUSE_GRACE_MS = 10_000;
const RECOVERY_TTL_MS = 3600_000;
const RECOVERY_EVERY_MS = 60_000;
const BCRYPT_COST = 10;

type AuthError = { message: string; status: number; code: string; name: "AuthApiError" };
const authError = (status: number, code: string, message: string): AuthError => ({ message, status, code, name: "AuthApiError" });

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlText = (s: string) => b64url(new TextEncoder().encode(s));
const randomToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
async function sha256(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const iso = (v: unknown) => v ? new Date(String(v).replace(" ", "T") + (String(v).includes("Z") || String(v).includes("+") ? "" : "Z")).toISOString() : null;
const dbTime = (ms: number) => new Date(ms).toISOString().replace("T", " ").replace("Z", "");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Makes a new signing key (for HPF_AUTH_SIGNING_KEY): `deno run local_auth.ts --new-key`. */
export async function newSigningKey(): Promise<string> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  return JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d, kid: crypto.randomUUID() });
}

export class LocalAuth {
  readonly admin: Any;
  readonly routes: Hono;
  private priv: Promise<CryptoKey>;
  private pub: Jwk;
  private now: () => number;
  /** Failed password attempts, by email and by address (one server process). */
  private failures = new Map<string, number[]>();
  private dummy: Promise<string> | null = null;

  constructor(private o: LocalAuthOptions) {
    const jwk = JSON.parse(o.signingKey) as Jwk & { d?: string };
    if (jwk.kty !== "EC" || jwk.crv !== "P-256" || !jwk.d || !jwk.kid) throw new Error("HPF_AUTH_SIGNING_KEY must be a private P-256 JWK with a kid");
    this.priv = crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d, ext: false },
      { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    this.pub = { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, kid: jwk.kid, alg: "ES256", use: "sig", key_ops: ["verify"] } as Jwk;
    this.now = o.now ?? (() => Date.now());
    this.admin = {
      createUser: (a: Row) => this.createUser(a),
      updateUserById: (id: string, a: Row) => this.updateUserById(id, a),
      listUsers: (a: Row = {}) => this.listUsers(a),
    };
    this.routes = this.buildRoutes();
  }

  /** The public keys, for the API's own token check (as Supabase's JWKS). */
  publicKeys(): Jwk[] {
    return [this.pub];
  }

  private async db(): Promise<Pool> {
    return await this.o.pool();
  }
  private async one(sql: string, args: unknown[] = []): Promise<Row | null> {
    const [rows] = await (await this.db()).query(sql, args);
    return (rows as Row[])[0] ?? null;
  }

  // ── Users ────────────────────────────────────────────────────────────

  private userJson(u: Row) {
    const parse = (v: unknown, d: unknown) => {
      if (v == null) return d;
      try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return d; }
    };
    return {
      id: u.id,
      aud: "authenticated",
      role: "authenticated",
      email: u.email ?? "",
      email_confirmed_at: iso(u.email_confirmed_at),
      confirmed_at: iso(u.email_confirmed_at),
      phone: "",
      last_sign_in_at: iso(u.last_sign_in_at),
      app_metadata: parse(u.raw_app_meta_data, { provider: "email", providers: ["email"] }),
      user_metadata: parse(u.raw_user_meta_data, {}),
      identities: [],
      created_at: iso(u.created_at),
      updated_at: iso(u.updated_at ?? u.created_at),
      banned_until: iso(u.banned_until),
      is_anonymous: false,
    };
  }
  private userById(id: string) {
    return this.one("SELECT * FROM `auth_users` WHERE `id` = ? AND `deleted_at` IS NULL", [id]);
  }
  private userByEmail(email: string) {
    return this.one("SELECT * FROM `auth_users` WHERE `email` = ? AND `deleted_at` IS NULL", [email.trim().toLowerCase()]);
  }
  private banned(u: Row) {
    return u.banned_until != null && Date.parse(iso(u.banned_until)!) > this.now();
  }

  async createUser(a: Row) {
    const email = String(a.email ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return { data: { user: null }, error: authError(400, "validation_failed", "Unable to validate email address: invalid format") };
    if (await this.userByEmail(email)) {
      return { data: { user: null }, error: authError(422, "email_exists", "A user with this email address has already been registered") };
    }
    const id = crypto.randomUUID();
    const hash = a.password ? await bcrypt.hash(String(a.password), BCRYPT_COST) : null;
    try {
      await (await this.db()).query(
        "INSERT INTO `auth_users` (`id`, `email`, `encrypted_password`, `email_confirmed_at`, `raw_app_meta_data`, `raw_user_meta_data`, `updated_at`) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6))",
        [id, email, hash, a.email_confirm ? dbTime(this.now()) : null, JSON.stringify({ provider: "email", providers: ["email"] }), JSON.stringify(a.user_metadata ?? {})],
      );
    } catch (e) {
      if ((e as { errno?: number }).errno === 1062) return { data: { user: null }, error: authError(422, "email_exists", "A user with this email address has already been registered") };
      throw e;
    }
    return { data: { user: this.userJson((await this.userById(id))!) }, error: null };
  }

  async updateUserById(id: string, a: Row) {
    const u = await this.userById(id);
    if (!u) return { data: { user: null }, error: authError(404, "user_not_found", "User not found") };
    const sets: string[] = [], args: unknown[] = [];
    if (a.password !== undefined) {
      sets.push("`encrypted_password` = ?");
      args.push(await bcrypt.hash(String(a.password), BCRYPT_COST));
    }
    if (a.email !== undefined) {
      const email = String(a.email).trim().toLowerCase();
      if (!EMAIL_RE.test(email)) return { data: { user: null }, error: authError(400, "validation_failed", "Unable to validate email address: invalid format") };
      const other = await this.userByEmail(email);
      if (other && other.id !== id) return { data: { user: null }, error: authError(422, "email_exists", "A user with this email address has already been registered") };
      sets.push("`email` = ?");
      args.push(email);
      if (a.email_confirm) { sets.push("`email_confirmed_at` = ?"); args.push(dbTime(this.now())); }
    }
    if (a.ban_duration !== undefined) {
      const m = /^(\d+)h$/.exec(String(a.ban_duration));
      sets.push("`banned_until` = ?");
      args.push(a.ban_duration === "none" ? null : m ? dbTime(this.now() + Number(m[1]) * 3600_000) : null);
    }
    if (sets.length) {
      await (await this.db()).query(`UPDATE \`auth_users\` SET ${sets.join(", ")}, \`updated_at\` = CURRENT_TIMESTAMP(6) WHERE \`id\` = ?`, [...args, id]);
    }
    // As Supabase: sessions carry on after a new password; a blocked account can't refresh (refresh()).
    return { data: { user: this.userJson((await this.userById(id))!) }, error: null };
  }

  async listUsers(a: Row = {}) {
    const perPage = Math.min(Math.max(Number(a.perPage) || 50, 1), 1000);
    const page = Math.max(Number(a.page) || 1, 1);
    const [rows] = await (await this.db()).query(
      "SELECT * FROM `auth_users` WHERE `deleted_at` IS NULL ORDER BY `created_at`, `id` LIMIT ? OFFSET ?", [perPage, (page - 1) * perPage]);
    return { data: { users: (rows as Row[]).map((u) => this.userJson(u)), aud: "authenticated" }, error: null };
  }

  /** The user a token belongs to (the API's fallback check, as Supabase's getUser). */
  async getUser(jwt: string) {
    const r = await this.userFromAccess(jwt);
    return "error" in r ? { data: { user: null }, error: r.error } : { data: { user: this.userJson(r.user) }, error: null };
  }

  // ── Tokens ───────────────────────────────────────────────────────────

  private async sign(claims: Row): Promise<string> {
    const head = b64urlText(JSON.stringify({ alg: "ES256", kid: this.pub.kid, typ: "JWT" }));
    const body = b64urlText(JSON.stringify(claims));
    const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await this.priv, new TextEncoder().encode(`${head}.${body}`)));
    return `${head}.${body}.${b64url(sig)}`;
  }

  /** A new access token and refresh token for a session. */
  private async session(u: Row, sessionId: string, signedInAt: number, method: string, parentHash: string | null) {
    const refresh = randomToken();
    await (await this.db()).query(
      "INSERT INTO `auth_refresh_tokens` (`token_hash`, `session_id`, `user_id`, `parent_hash`, `signed_in_at`, `method`, `created_at`) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [await sha256(refresh), sessionId, u.id, parentHash, signedInAt, method, dbTime(this.now())],
    );
    const iat = Math.floor(this.now() / 1000);
    const user = this.userJson(u);
    const access = await this.sign({
      iss: this.o.issuer, sub: u.id, aud: "authenticated", exp: iat + ACCESS_TTL_S, iat,
      email: u.email ?? "", phone: "", app_metadata: user.app_metadata, user_metadata: user.user_metadata,
      role: "authenticated", aal: "aal1", amr: [{ method, timestamp: signedInAt }], session_id: sessionId, is_anonymous: false,
    });
    return { access_token: access, token_type: "bearer", expires_in: ACCESS_TTL_S, expires_at: iat + ACCESS_TTL_S, refresh_token: refresh, user };
  }

  private async newSession(u: Row, method: string) {
    await (await this.db()).query("UPDATE `auth_users` SET `last_sign_in_at` = ? WHERE `id` = ?", [dbTime(this.now()), u.id]);
    return this.session({ ...u, last_sign_in_at: dbTime(this.now()) }, crypto.randomUUID(), Math.floor(this.now() / 1000), method, null);
  }

  private async userFromAccess(jwt: string): Promise<{ user: Row; sessionId: string } | { error: AuthError }> {
    const v = await verifyAccessToken(jwt, [this.pub], this.o.issuer, this.now());
    if (!v.ok) return { error: authError(403, "bad_jwt", `invalid JWT: ${v.reason}`) };
    const u = await this.userById(v.claims.sub);
    if (!u) return { error: authError(403, "user_not_found", "User from sub claim in JWT does not exist") };
    const sid = String(v.claims.session_id ?? "");
    const live = await this.one("SELECT 1 AS ok FROM `auth_refresh_tokens` WHERE `session_id` = ? AND `revoked_at` IS NULL LIMIT 1", [sid]);
    if (!live) return { error: authError(403, "session_not_found", "Session from session_id claim in JWT does not exist") };
    return { user: u, sessionId: sid };
  }

  private async revokeUser(userId: string) {
    await (await this.db()).query("UPDATE `auth_refresh_tokens` SET `revoked_at` = ? WHERE `user_id` = ? AND `revoked_at` IS NULL", [dbTime(this.now()), userId]);
  }
  private async revokeSession(sessionId: string) {
    await (await this.db()).query("UPDATE `auth_refresh_tokens` SET `revoked_at` = ? WHERE `session_id` = ? AND `revoked_at` IS NULL", [dbTime(this.now()), sessionId]);
  }

  // ── Password sign-in, with a brake on guessing ───────────────────────

  private tooMany(keys: string[], limit: number[]): boolean {
    const since = this.now() - 15 * 60_000;
    return keys.some((k, i) => (this.failures.get(k) ?? []).filter((t) => t > since).length >= limit[i]);
  }
  private failed(keys: string[]) {
    const since = this.now() - 15 * 60_000;
    for (const k of keys) this.failures.set(k, [...(this.failures.get(k) ?? []).filter((t) => t > since), this.now()]);
    if (this.failures.size > 10_000) this.failures.clear();
  }

  async passwordSignIn(email: string, password: string, address: string | null) {
    const keys = [`e:${email.trim().toLowerCase()}`, `a:${address ?? "?"}`];
    if (this.tooMany(keys, [10, 50])) {
      return { error: authError(429, "over_request_rate_limit", "Too many sign-in attempts. Wait a few minutes and try again.") };
    }
    const u = email ? await this.userByEmail(email) : null;
    // Compare against a hash even when there's no account, so the answer takes as long.
    this.dummy ??= bcrypt.hash(randomToken(), BCRYPT_COST);
    const hash = String(u?.encrypted_password || await this.dummy);
    const good = await bcrypt.compare(password, hash.replace(/^\$2y\$/, "$2a$")).catch(() => false);
    if (!u || !good || !u.encrypted_password) {
      this.failed(keys);
      return { error: authError(400, "invalid_credentials", "Invalid login credentials") };
    }
    if (this.banned(u)) return { error: authError(400, "user_banned", "User is banned") };
    if (!u.email_confirmed_at) return { error: authError(400, "email_not_confirmed", "Email not confirmed") };
    return { data: await this.newSession(u, "password") };
  }

  async refresh(token: string) {
    const row = token ? await this.one("SELECT * FROM `auth_refresh_tokens` WHERE `token_hash` = ?", [await sha256(token)]) : null;
    if (!row) return { error: authError(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found") };
    const created = Date.parse(iso(row.created_at)!);
    if (this.now() - created > REFRESH_IDLE_DAYS * 86400_000) return { error: authError(400, "session_expired", "Session Expired") };
    if (row.revoked_at) {
      const revoked = Date.parse(iso(row.revoked_at)!);
      const child = await this.one("SELECT 1 AS ok FROM `auth_refresh_tokens` WHERE `parent_hash` = ? LIMIT 1", [row.token_hash]);
      if (!(child && this.now() - revoked < REUSE_GRACE_MS)) {
        await this.revokeSession(row.session_id); // a stolen token used after its owner: end the session
        return { error: authError(400, "refresh_token_already_used", "Invalid Refresh Token: Already Used") };
      }
    }
    const u = await this.userById(row.user_id);
    if (!u) return { error: authError(400, "user_not_found", "User not found") };
    if (this.banned(u)) return { error: authError(400, "user_banned", "User is banned") };
    await (await this.db()).query("UPDATE `auth_refresh_tokens` SET `revoked_at` = COALESCE(`revoked_at`, ?) WHERE `token_hash` = ?", [dbTime(this.now()), row.token_hash]);
    return { data: await this.session(u, row.session_id, Number(row.signed_in_at), String(row.method), row.token_hash) };
  }

  // ── "Forgot password?" ───────────────────────────────────────────────

  /** Only one of the portal's own addresses; anything else becomes the first. */
  safeRedirect(asked: unknown): string {
    const bases = this.o.siteUrls.map((u) => new URL(u.endsWith("/") ? u : u + "/"));
    try {
      const u = new URL(String(asked ?? ""));
      if (bases.some((b) => u.origin === b.origin && u.pathname.startsWith(b.pathname))) return u.href;
    } catch { /* not a URL */ }
    return bases[0].href;
  }

  async resetPasswordForEmail(email: string, opts: { redirectTo?: string } = {}) {
    const u = await this.userByEmail(String(email ?? ""));
    if (!u || this.banned(u)) return { data: {}, error: null }; // never says whether an account exists
    const last = await this.one("SELECT MAX(`created_at`) AS at FROM `auth_one_time_tokens` WHERE `user_id` = ? AND `kind` = 'recovery'", [u.id]);
    if (last?.at && this.now() - Date.parse(iso(last.at)!) < RECOVERY_EVERY_MS) {
      return { data: null, error: authError(429, "over_email_send_rate_limit", "For security purposes, you can only request this after 60 seconds.") };
    }
    const token = randomToken();
    await (await this.db()).query(
      "INSERT INTO `auth_one_time_tokens` (`token_hash`, `user_id`, `kind`, `expires_at`, `created_at`) VALUES (?, ?, 'recovery', ?, ?)",
      [await sha256(token), u.id, dbTime(this.now() + RECOVERY_TTL_MS), dbTime(this.now())],
    );
    const link = `${this.o.issuer}/verify?token=${token}&type=recovery&redirect_to=${encodeURIComponent(this.safeRedirect(opts.redirectTo))}`;
    const sent = await this.o.sendRecoveryEmail(String(u.email), link);
    if (!sent.ok) {
      await (await this.db()).query("DELETE FROM `auth_one_time_tokens` WHERE `token_hash` = ?", [await sha256(token)]);
      return { data: null, error: authError(500, "unexpected_failure", `Error sending recovery email: ${sent.error}`) };
    }
    return { data: {}, error: null };
  }

  /** The emailed link: once, within the hour, then into the portal signed in. */
  async verifyRecovery(token: string, redirectTo: unknown): Promise<string> {
    const to = this.safeRedirect(redirectTo);
    const fail = `${to}#error=access_denied&error_code=otp_expired&error_description=${encodeURIComponent("Email link is invalid or has expired")}`;
    if (!token) return fail;
    const hash = await sha256(token);
    const [res] = await (await this.db()).query(
      "UPDATE `auth_one_time_tokens` SET `used_at` = ? WHERE `token_hash` = ? AND `kind` = 'recovery' AND `used_at` IS NULL AND `expires_at` > ?",
      [dbTime(this.now()), hash, dbTime(this.now())],
    );
    if (!(res as { affectedRows: number }).affectedRows) return fail;
    const row = await this.one("SELECT `user_id` FROM `auth_one_time_tokens` WHERE `token_hash` = ?", [hash]);
    const u = row ? await this.userById(row.user_id) : null;
    if (!u || this.banned(u)) return fail;
    const s = await this.newSession(u, "recovery");
    const frag = new URLSearchParams({
      access_token: s.access_token, expires_at: String(s.expires_at), expires_in: String(s.expires_in),
      refresh_token: s.refresh_token, token_type: "bearer", type: "recovery",
    });
    return `${to}#${frag}`;
  }

  // ── HTTP, as Supabase Auth ───────────────────────────────────────────

  private buildRoutes(): Hono {
    const r = new Hono().basePath("/auth/v1");
    const reply = (c: Any, e: AuthError) =>
      c.json({ code: e.code, error_code: e.code, msg: e.message }, e.status, { "x-supabase-api-version": "2024-01-01" });
    const bearer = (c: Any) => /^Bearer (.+)$/i.exec(c.req.header("authorization") ?? "")?.[1] ?? "";
    r.use("*", async (c, next) => {
      await next();
      c.header("Cache-Control", "no-store");
      c.header("x-supabase-api-version", "2024-01-01");
    });

    r.get("/settings", (c) => c.json({
      external: { email: true, phone: false, google: false, anonymous_users: false },
      disable_signup: true, mailer_autoconfirm: true, phone_autoconfirm: false, sms_provider: "", saml_enabled: false,
    }));
    r.get("/.well-known/jwks.json", (c) => c.json({ keys: this.publicKeys() }));
    r.get("/health", (c) => c.json({ name: "HPF Auth", description: "Staff sign-in on HPF Kenya's server" }));

    r.post("/token", async (c) => {
      const b = await c.req.json().catch(() => ({})) as Row;
      const grant = c.req.query("grant_type");
      const res = grant === "password"
        ? await this.passwordSignIn(String(b.email ?? ""), String(b.password ?? ""), c.req.header("x-real-ip") ?? null)
        : grant === "refresh_token"
        ? await this.refresh(String(b.refresh_token ?? ""))
        : { error: authError(400, "validation_failed", "unsupported_grant_type") };
      return "error" in res && res.error ? reply(c, res.error) : c.json((res as { data: Row }).data);
    });

    r.get("/user", async (c) => {
      const res = await this.userFromAccess(bearer(c));
      return "error" in res ? reply(c, res.error) : c.json(this.userJson(res.user));
    });
    r.put("/user", (c) => reply(c, authError(403, "not_admin", "Change your password in the portal: My profile → Password.")));

    r.post("/logout", async (c) => {
      const res = await this.userFromAccess(bearer(c));
      if ("error" in res) return res.error.code === "session_not_found" ? c.body(null, 204) : reply(c, res.error);
      const scope = c.req.query("scope") ?? "global";
      if (scope === "local") await this.revokeSession(res.sessionId);
      else if (scope === "others") {
        await (await this.db()).query("UPDATE `auth_refresh_tokens` SET `revoked_at` = ? WHERE `user_id` = ? AND `session_id` <> ? AND `revoked_at` IS NULL",
          [dbTime(this.now()), res.user.id, res.sessionId]);
      } else await this.revokeUser(res.user.id);
      return c.body(null, 204);
    });

    r.post("/recover", async (c) => {
      const b = await c.req.json().catch(() => ({})) as Row;
      const res = await this.resetPasswordForEmail(String(b.email ?? ""), { redirectTo: c.req.query("redirect_to") });
      return res.error ? reply(c, res.error) : c.json({});
    });
    r.get("/verify", async (c) => {
      if (c.req.query("type") !== "recovery") return reply(c, authError(400, "validation_failed", "Only password recovery links are used here"));
      return c.redirect(await this.verifyRecovery(c.req.query("token") ?? "", c.req.query("redirect_to")), 303);
    });

    r.post("/signup", (c) => reply(c, authError(422, "signup_disabled", "Signups not allowed for this instance")));
    r.all("*", (c) => reply(c, authError(404, "not_found", "Not found")));
    return r;
  }
}

if (import.meta.main && Deno.args.includes("--new-key")) console.log(await newSigningKey());
