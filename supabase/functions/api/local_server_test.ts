/**
 * Staff sign-in and files on HPF Kenya's own server (local_auth.ts,
 * local_storage.ts), driven by the very libraries the pages use —
 * @supabase/auth-js and @supabase/storage-js at the portal's versions — so
 * what passes here is what the browser will do. The parts that need a
 * database run with MARIADB_URL set (CI: .github/workflows/mariadb.yml).
 */
import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { AuthClient } from "npm:@supabase/auth-js@2.117.2";
import { StorageClient } from "npm:@supabase/storage-js@2.117.2";
import bcrypt from "bcryptjs";
import { LocalAuth, newSigningKey } from "./local_auth.ts";
import { LocalStorage, safePath } from "./local_storage.ts";
import { verifyAccessToken } from "./jwt.ts";
import { createMariaClient } from "./mariadb.ts";

const KEY32 = btoa(String.fromCharCode(...new Uint8Array(32).map((_, i) => i + 1)));

Deno.test("file names stay inside their bucket", () => {
  assertEquals(safePath("lib/a b.pdf"), "lib/a b.pdf");
  assertEquals(safePath("/lead//slash.pdf"), "lead/slash.pdf");
  for (const bad of ["", "../x", "a/../b", "a/./b", "a\\b", "a\u0000b", "x".repeat(701)]) assertEquals(safePath(bad), null, bad);
});

Deno.test("file links: signed for one bucket, path and use, until they expire", async () => {
  let now = 1_800_000_000_000;
  const s = new LocalStorage({ pool: () => Promise.reject(new Error("no db")), dir: "/nowhere", publicUrl: "https://x/storage/v1", secretsKey: KEY32, now: () => now });
  const t = await s.signToken({ b: "library", p: "a.pdf", op: "get", exp: now / 1000 + 60 });
  assert(await s.readToken(t, "library", "a.pdf", "get"));
  assertEquals(await s.readToken(t, "library", "b.pdf", "get"), null);
  assertEquals(await s.readToken(t, "consents", "a.pdf", "get"), null);
  assertEquals(await s.readToken(t, "library", "a.pdf", "up"), null);
  const [body, sig] = t.split(".");
  assertEquals(await s.readToken(`${body}x.${sig}`, "library", "a.pdf", "get"), null);
  now += 61_000;
  assertEquals(await s.readToken(t, "library", "a.pdf", "get"), null);
});

Deno.test("a signing key is a private P-256 key with an id", async () => {
  const k = JSON.parse(await newSigningKey());
  assertEquals([k.kty, k.crv, typeof k.d, typeof k.kid], ["EC", "P-256", "string", "string"]);
});

const URL_ = Deno.env.get("MARIADB_URL");

Deno.test({ name: "sign-in and files on MariaDB, through the browser's own libraries", ignore: !URL_, sanitizeResources: false, sanitizeOps: false, fn: async (t) => {
  const { connect, loadSchema } = await import("../../../mariadb/db.ts");
  const setup = await connect(URL_!);
  await loadSchema(setup);
  await setup.end();

  const maria = createMariaClient({ url: URL_!, secretsKey: KEY32 });
  const pool = () => maria.pool();
  const dir = await Deno.makeTempDir({ prefix: "hpf-files-" });
  let clock: number | null = null;
  const now = () => clock ?? Date.now();
  const mails: { to: string; link: string }[] = [];
  let mailUp = true;

  let auth!: LocalAuth, files!: LocalStorage;
  const server = Deno.serve({ hostname: "127.0.0.1", port: 0, onListen: () => {} }, (req) => {
    const p = new URL(req.url).pathname;
    return p.startsWith("/auth/v1/") ? auth.routes.fetch(req) : p.startsWith("/storage/v1/") ? files.routes.fetch(req) : new Response("no", { status: 404 });
  });
  const base = `http://127.0.0.1:${server.addr.port}`;
  const site = "https://portal.example.org/";
  auth = new LocalAuth({
    pool, issuer: `${base}/auth/v1`, signingKey: await newSigningKey(), siteUrls: [site, "https://other.example.org/app/"], now,
    sendRecoveryEmail: (to, link) => Promise.resolve(mailUp ? (mails.push({ to, link }), { ok: true as const }) : { ok: false as const, error: "mail isn't set up" }),
  });
  files = new LocalStorage({ pool, dir, publicUrl: `${base}/storage/v1`, secretsKey: KEY32, now });
  const store = new Map<string, string>();
  const browser = () => new AuthClient({
    url: `${base}/auth/v1`, headers: { apikey: "k" }, storageKey: "sb-test-auth-token",
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) },
    persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, flowType: "implicit",
  });

  try {
    // An account copied from Supabase keeps its bcrypt hash ($2a$, cost 10).
    const id = crypto.randomUUID();
    await (await pool()).query(
      "INSERT INTO auth_users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data) VALUES (?, 'naomi@hpf.org', ?, CURRENT_TIMESTAMP(6), '{\"provider\":\"email\",\"providers\":[\"email\"]}')",
      [id, await bcrypt.hash("Old-pass-123!", 10)]);

    await t.step("settings: email only, no Google, no open sign-ups", async () => {
      const s = await (await fetch(`${base}/auth/v1/settings`)).json();
      assertEquals([s.external.email, s.external.google, s.disable_signup], [true, false, true]);
    });

    let first!: { access_token: string; refresh_token: string };
    await t.step("a copied account signs in with its old password; tokens check out", async () => {
      const a = browser();
      const bad = await a.signInWithPassword({ email: "naomi@hpf.org", password: "nope" });
      assertMatch(bad.error!.message, /invalid login credentials/i); // auth.js shows "Wrong email or password."
      const { data, error } = await a.signInWithPassword({ email: " Naomi@HPF.org ".trim(), password: "Old-pass-123!" });
      assertEquals(error, null);
      first = data.session!;
      assertEquals(data.user!.id, id);
      const v = await verifyAccessToken(first.access_token, auth.publicKeys(), `${base}/auth/v1`);
      assert(v.ok);
      if (v.ok) {
        assertEquals([v.claims.sub, v.claims.email], [id, "naomi@hpf.org"]);
        assert(Array.isArray(v.claims.amr) && Number((v.claims.amr as { timestamp: number }[])[0].timestamp) > 0);
      }
      assertEquals((await a.getUser()).data.user!.email, "naomi@hpf.org");
    });

    await t.step("refresh rotates; an old token used again ends the session", async () => {
      const a = browser();
      const r1 = await a.refreshSession({ refresh_token: first.refresh_token });
      assertEquals(r1.error, null);
      assert(r1.data.session!.refresh_token !== first.refresh_token);
      // Two tabs at once: the same token again within seconds still works.
      assertEquals((await a.refreshSession({ refresh_token: first.refresh_token })).error, null);
      clock = Date.now() + 15_000;
      const again = await a.refreshSession({ refresh_token: first.refresh_token });
      assertEquals(again.error?.code, "refresh_token_already_used");
      clock = null;
      const r = await fetch(`${base}/auth/v1/user`, { headers: { Authorization: `Bearer ${r1.data.session!.access_token}` } });
      assertEquals([r.status, (await r.json()).code], [403, "session_not_found"]);
    });

    await t.step("signing out ends the session", async () => {
      const a = browser();
      const { data } = await a.signInWithPassword({ email: "naomi@hpf.org", password: "Old-pass-123!" });
      assertEquals((await a.signOut()).error, null);
      const r = await a.refreshSession({ refresh_token: data.session!.refresh_token });
      assert(r.error);
    });

    await t.step("the API's calls: create, duplicate, block, new password, list", async () => {
      const made = await auth.admin.createUser({ email: "New.Teacher@hpf.org", password: "Teach-me-123!", email_confirm: true });
      assertEquals(made.error, null);
      assertEquals(made.data.user.email, "new.teacher@hpf.org");
      const dup = await auth.admin.createUser({ email: "new.teacher@hpf.org", password: "x", email_confirm: true });
      assertMatch(dup.error.message, /already been registered/); // index.ts: "That email already has an account"
      const uid = made.data.user.id;
      await auth.admin.updateUserById(uid, { ban_duration: "876000h" });
      assertMatch((await browser().signInWithPassword({ email: "new.teacher@hpf.org", password: "Teach-me-123!" })).error!.message, /banned/i);
      await auth.admin.updateUserById(uid, { ban_duration: "none", password: "Brand-new-456!" });
      assertEquals((await browser().signInWithPassword({ email: "new.teacher@hpf.org", password: "Brand-new-456!" })).error, null);
      const other = await auth.admin.updateUserById(uid, { email: "naomi@hpf.org" });
      assertMatch(other.error.message, /already been registered/);
      const list = await auth.admin.listUsers({ page: 1, perPage: 1000 });
      assertEquals(list.data.users.length, 2);
      assert(list.data.users.every((u: { last_sign_in_at: string | null }) => u.last_sign_in_at));
      assertEquals((await auth.getUser("not-a-token")).data.user, null);
    });

    await t.step("forgot password: one email a minute, a link that works once, only to the portal", async () => {
      const a = browser();
      assertEquals((await a.resetPasswordForEmail("naomi@hpf.org", { redirectTo: `${site}index.html?flow=recovery` })).error, null);
      assertEquals((await a.resetPasswordForEmail("nobody@hpf.org", { redirectTo: site })).error, null); // never says who has an account
      assertEquals(mails.length, 1);
      assertEquals((await a.resetPasswordForEmail("naomi@hpf.org", { redirectTo: site })).error?.status, 429);
      const go = await fetch(mails[0].link, { redirect: "manual" });
      assertEquals(go.status, 303);
      const to = new URL(go.headers.get("location")!);
      assertEquals(`${to.origin}${to.pathname}${to.search}`, `${site}index.html?flow=recovery`);
      const frag = new URLSearchParams(to.hash.slice(1));
      assertEquals(frag.get("type"), "recovery");
      // index.js: setSession with the fragment's tokens.
      const s = await browser().setSession({ access_token: frag.get("access_token")!, refresh_token: frag.get("refresh_token")! });
      assertEquals(s.data.user?.email, "naomi@hpf.org");
      const twice = await fetch(mails[0].link, { redirect: "manual" });
      assertMatch(twice.headers.get("location")!, /#error=access_denied&error_code=otp_expired/);
      // A link that asks to go elsewhere lands on the portal instead.
      assertEquals(auth.safeRedirect("https://evil.example.com/"), site);
      assertEquals(auth.safeRedirect("https://other.example.org/app/index.html"), "https://other.example.org/app/index.html");
      assertEquals(auth.safeRedirect("https://other.example.org/elsewhere"), site);
      clock = Date.now() + 61_000;
      mailUp = false;
      const down = await auth.resetPasswordForEmail("naomi@hpf.org", { redirectTo: site });
      assertMatch(down.error!.message, /mail isn't set up/);
      clock = null;
    });

    const pdf = new Uint8Array(3000).map((_, i) => i % 251);
    const sc = new StorageClient(`${base}/storage/v1`, { apikey: "k" });

    await t.step("upload to a signed link, as store.js does; never twice to one path", async () => {
      const { data, error } = await files.from("library").createSignedUploadUrl("teacher-1/lesson one.pdf");
      assertEquals(error, null);
      const up = await sc.from("library").uploadToSignedUrl(data!.path, data!.token, new Blob([pdf], { type: "application/pdf" }), { contentType: "application/pdf" });
      assertEquals(up.error, null);
      assertEquals(up.data!.path, "teacher-1/lesson one.pdf");
      const again = await sc.from("library").uploadToSignedUrl(data!.path, data!.token, new Blob([pdf], { type: "application/pdf" }));
      assertMatch(String(again.error?.message), /already exists/);
      const wrong = await sc.from("library").uploadToSignedUrl("teacher-1/other.pdf", data!.token, new Blob([pdf]));
      assert(wrong.error);
    });

    await t.step("signed links open the file, in pieces too, and download when asked", async () => {
      const view = (await files.from("library").createSignedUrl("teacher-1/lesson one.pdf", 3600)).data!.signedUrl;
      const r = await fetch(view);
      assertEquals([r.status, r.headers.get("content-type"), r.headers.get("content-disposition")], [200, "application/pdf", "inline"]);
      assertEquals(r.headers.get("x-content-type-options"), "nosniff");
      assertEquals(new Uint8Array(await r.arrayBuffer()), pdf);
      const part = await fetch(view, { headers: { Range: "bytes=100-199" } });
      assertEquals([part.status, part.headers.get("content-range")], [206, "bytes 100-199/3000"]);
      assertEquals(new Uint8Array(await part.arrayBuffer()), pdf.slice(100, 200));
      const dl = (await files.from("library").createSignedUrl("teacher-1/lesson one.pdf", 3600, { download: "Lesson 1.pdf" })).data!.signedUrl;
      const d = await fetch(dl);
      assertEquals(d.headers.get("content-disposition"), "attachment; filename*=UTF-8''Lesson%201.pdf");
      await d.body?.cancel();
      const tampered = await fetch(view.replace("lesson%20one", "lesson%20two"));
      assertEquals(tampered.status, 400);
      await tampered.body?.cancel();
      clock = Date.now() + 3601_000;
      const late = await fetch(view);
      assertEquals(late.status, 400);
      await late.body?.cancel();
      clock = null;
      assertEquals((await files.from("library").createSignedUrl("teacher-1/missing.pdf", 60)).error?.message, "Object not found");
    });

    await t.step("a file can never act as a page", async () => {
      const { data } = await files.from("library").createSignedUploadUrl("x/page.html");
      await sc.from("library").uploadToSignedUrl(data!.path, data!.token, new Blob(["<script>alert(1)</script>"], { type: "text/html" }));
      const r = await fetch((await files.from("library").createSignedUrl("x/page.html", 60)).data!.signedUrl);
      assertEquals(r.headers.get("content-type"), "application/octet-stream");
      assertMatch(r.headers.get("content-disposition")!, /^attachment/);
      assertMatch(r.headers.get("content-security-policy")!, /sandbox/);
      await r.body?.cancel();
    });

    await t.step("consent signatures: the API's own upload, PNG or JPEG, 400 kB at most", async () => {
      const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
      assertEquals((await files.from("consents").upload("2026/sig.png", png, { contentType: "image/png", upsert: false })).error, null);
      assertEquals((await files.from("consents").upload("2026/sig.png", png, { contentType: "image/png", upsert: false })).error?.statusCode, "409");
      assertEquals((await files.from("consents").upload("2026/x.txt", png, { contentType: "text/plain" })).error?.statusCode, "415");
      assertEquals((await files.from("consents").upload("2026/big.png", new Uint8Array(400_001), { contentType: "image/png" })).error?.statusCode, "413");
      assertEquals((await files.from("library").createSignedUploadUrl("../escape.pdf")).error?.statusCode, "400");
      assertEquals((await files.from("nope").createSignedUploadUrl("a.pdf")).error?.message, "Bucket not found");
      assertEquals((await files.from("backups").createSignedUploadUrl("a.pdf")).error?.statusCode, "400");
    });

    await t.step("backups: the nightly job's files are listed for the operations page", async () => {
      await Deno.mkdir(`${dir}/backups/daily`, { recursive: true });
      await Deno.writeFile(`${dir}/backups/daily/hpf-db-2026-12-21.tar.gz`, new Uint8Array([1]));
      await Deno.writeFile(`${dir}/backups/daily/hpf-db-2026-12-22.tar.gz`, new Uint8Array([1]));
      const { data } = await files.from("backups").list("daily", { limit: 1000 });
      assertEquals(data!.map((f) => f.name), ["hpf-db-2026-12-21.tar.gz", "hpf-db-2026-12-22.tar.gz"]);
      assertEquals((await files.from("backups").list("nothing-here")).data, []);
    });
  } finally {
    await server.shutdown();
    await maria.close();
    await Deno.remove(dir, { recursive: true });
  }
} });

Deno.test({ name: "the server as it runs at HPF Kenya: one process, Supabase's addresses", ignore: !URL_, sanitizeResources: false, sanitizeOps: false, fn: async () => {
  const { connect, loadSchema } = await import("../../../mariadb/db.ts");
  const setup = await connect(URL_!);
  await loadSchema(setup);
  const id = crypto.randomUUID();
  await setup.query("INSERT INTO auth_users (id, email, encrypted_password, email_confirmed_at) VALUES (?, 'field@hpf.org', ?, CURRENT_TIMESTAMP(6))",
    [id, await bcrypt.hash("Field-pass-123!", 10)]);
  await setup.end();
  const dir = await Deno.makeTempDir({ prefix: "hpf-files-" });
  const port = 18000 + Math.floor(Math.random() * 1000);
  const base = `http://127.0.0.1:${port}`;
  const proc = new Deno.Command(Deno.execPath(), {
    args: ["run", "--allow-net", "--allow-env", "--allow-read", "--allow-write", "index.ts"],
    cwd: new URL(".", import.meta.url),
    env: {
      HPF_SERVER: "1", PORT: String(port), SUPABASE_URL: base, MARIADB_URL: URL_!, HPF_FILES_DIR: dir,
      HPF_AUTH_SIGNING_KEY: await newSigningKey(), HPF_SECRETS_KEY: KEY32, NOTIFY_CRON_SECRET: "c".repeat(64),
    },
    stdout: "null", stderr: "piped",
  }).spawn();
  try {
    let up = false;
    for (let i = 0; i < 100 && !up; i++) {
      try {
        const r = await fetch(`${base}/functions/v1/api/health`);
        up = r.ok;
        await r.body?.cancel();
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    assert(up, "the server didn't start");
    const store = new Map<string, string>();
    const a = new AuthClient({
      url: `${base}/auth/v1`, headers: { apikey: "k" }, storageKey: "k",
      storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) },
      persistSession: true, autoRefreshToken: false, detectSessionInUrl: false,
    });
    const { data, error } = await a.signInWithPassword({ email: "field@hpf.org", password: "Field-pass-123!" });
    assertEquals(error, null);
    // The API takes a token signed here, as it took Supabase's: this account has no profile yet.
    const me = await fetch(`${base}/functions/v1/api/me`, { headers: { Authorization: `Bearer ${data.session!.access_token}` } });
    assertEquals(me.status, 200);
    assertEquals(await me.json(), { needsOnboarding: true, email: "field@hpf.org" });
    const none = await fetch(`${base}/functions/v1/api/me`, { headers: { Authorization: "Bearer nonsense" } });
    assertEquals(none.status, 401);
    await none.body?.cancel();
    // The old address (after the switch) signs in and uploads here too; other sites can't.
    for (const [path, method] of [["/auth/v1/token?grant_type=password", "POST"], ["/storage/v1/object/upload/sign/library/a.pdf", "PUT"]]) {
      for (const [origin, allowed] of [["https://khaima.github.io", "https://khaima.github.io"], ["https://evil.example", null]] as const) {
        const ask = await fetch(base + path, { method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": method, "Access-Control-Request-Headers": "apikey,authorization,content-type,x-client-info" } });
        await ask.body?.cancel();
        assertEquals(ask.headers.get("access-control-allow-origin"), allowed, `${path} from ${origin}`);
        if (allowed) assertEquals([ask.status, ask.headers.get("access-control-allow-headers")], [204, "apikey,authorization,content-type,x-client-info"]);
      }
    }
    const signIn = await fetch(`${base}/auth/v1/token?grant_type=password`, {
      method: "POST", headers: { Origin: "https://khaima.github.io", "Content-Type": "application/json" },
      body: JSON.stringify({ email: "field@hpf.org", password: "Field-pass-123!" }),
    });
    assertEquals([signIn.status, signIn.headers.get("access-control-allow-origin")], [200, "https://khaima.github.io"]);
    assert((await signIn.json()).access_token);
    const nowhere = await fetch(`${base}/rest/v1/profiles`);
    assertEquals(nowhere.status, 404);
    await nowhere.body?.cancel();
  } finally {
    proc.kill();
    const err = new TextDecoder().decode((await proc.output()).stderr);
    if (/error/i.test(err)) console.error(err.slice(0, 2000));
    await Deno.remove(dir, { recursive: true });
  }
} });
