// copy-files.ts against a stand-in for Supabase Storage and a real MariaDB
// (MARIADB_URL; skipped without one).
import { assert, assertEquals } from "@std/assert";
import { connect, loadSchema } from "./db.ts";

const URL_ = Deno.env.get("MARIADB_URL");

Deno.test({ name: "copy-files: every file arrives whole, once, and nothing unsafe is written", ignore: !URL_, fn: async () => {
  const db = await connect(URL_!);
  await loadSchema(db);
  await db.end();
  const files: Record<string, Record<string, Uint8Array>> = {
    library: {
      "2026/maths/fractions.pdf": new TextEncoder().encode("%PDF-1.4 fractions"),
      "2026/reading.mp4": new Uint8Array(300_000).map((_, i) => i % 251),
      "top level.png": new Uint8Array([137, 80, 78, 71]),
      "../escape.txt": new TextEncoder().encode("no"),
    },
    consents: { "learner-1/consent.png": new Uint8Array([137, 80, 78, 71, 1, 2]) },
  };
  const type = (p: string) => p.endsWith(".pdf") ? "application/pdf" : p.endsWith(".mp4") ? "video/mp4" : p.endsWith(".png") ? "image/png" : "text/plain";
  let downloads = 0;
  let badKey = 0;
  const server = Deno.serve({ hostname: "127.0.0.1", port: 0, onListen() {} }, async (req) => {
    const u = new URL(req.url);
    if (u.pathname === "/v1/projects/fwpqytrdlmxymvegvgji/api-keys") {
      if (req.headers.get("authorization") !== "Bearer pat") return new Response("no", { status: 401 });
      return Response.json([{ name: "anon", type: "legacy", api_key: "anon-key" }, { name: "default", type: "secret", api_key: "sb_secret_x" }]);
    }
    if (req.headers.get("apikey") !== "sb_secret_x") { badKey++; return new Response("no", { status: 403 }); }
    const list = u.pathname.match(/^\/storage\/v1\/object\/list\/(\w+)$/);
    if (list) {
      const { prefix, limit, offset } = await req.json();
      const here = new Map<string, { id: string | null; metadata: unknown }>();
      for (const [p, b] of Object.entries(files[list[1]])) {
        const rest = prefix ? (p.startsWith(prefix + "/") ? p.slice(prefix.length + 1) : null) : p;
        if (rest === null) continue;
        const [first, ...more] = rest.split("/");
        if (more.length && first !== "..") here.set(first, { id: null, metadata: null });
        else here.set(rest, { id: crypto.randomUUID(), metadata: { size: b.length, mimetype: type(p) } });
      }
      const all = [...here].map(([name, v]) => ({ name, ...v })).sort((a, b) => a.name < b.name ? -1 : 1);
      return Response.json(all.slice(offset, offset + limit));
    }
    const get = u.pathname.match(/^\/storage\/v1\/object\/authenticated\/(\w+)\/(.+)$/);
    if (get) {
      const p = get[2].split("/").map(decodeURIComponent).join("/");
      const b = files[get[1]][p];
      if (!b) return new Response("missing", { status: 404 });
      downloads++;
      return new Response(b.slice().buffer);
    }
    return new Response("?", { status: 404 });
  });
  const base = `http://127.0.0.1:${server.addr.port}`;
  const dir = await Deno.makeTempDir({ prefix: "hpf-files-" });
  const run = async () => {
    const out = await new Deno.Command(Deno.execPath(), {
      args: ["run", "--allow-env", "--allow-read", "--allow-write", "--allow-net", "--allow-sys", new URL("./copy-files.ts", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")],
      env: { SUPABASE_ACCESS_TOKEN: "pat", SUPABASE_API_URL: base, SUPABASE_STORAGE_URL: `${base}/storage/v1`, HPF_FILES_DIR: dir.replaceAll("\\", "/"), MARIADB_URL: URL_! },
      stdout: "piped", stderr: "piped",
    }).output();
    return { ok: out.success, text: new TextDecoder().decode(out.stdout) + new TextDecoder().decode(out.stderr) };
  };
  try {
    const first = await run();
    assert(first.ok, first.text);
    assert(first.text.includes("Copied 4"), first.text);
    assert(first.text.includes("skipped 1 with unusable names"), first.text);
    // Names never reach the log.
    assert(!first.text.includes("fractions"), first.text);
    for (const [bucket, all] of Object.entries(files)) {
      for (const [p, b] of Object.entries(all)) {
        if (p.startsWith("..")) continue;
        assertEquals(await Deno.readFile(`${dir}/${bucket}/${p}`), b);
      }
    }
    await Deno.stat(`${dir}/escape.txt`).then(() => assert(false, "wrote outside"), () => {});
    const db2 = await connect(URL_!);
    const [rows] = await db2.query("SELECT bucket, name, content_type, size FROM storage_objects ORDER BY bucket, name") as unknown as [Record<string, unknown>[]];
    await db2.end();
    assertEquals(rows.map((r) => `${r.bucket}/${r.name} ${r.content_type} ${r.size}`), [
      "consents/learner-1/consent.png image/png 6",
      "library/2026/maths/fractions.pdf application/pdf 18",
      "library/2026/reading.mp4 video/mp4 300000",
      "library/top level.png image/png 4",
    ]);
    // Again: nothing to fetch.
    const before = downloads;
    const second = await run();
    assert(second.ok && second.text.includes("Copied 0") && second.text.includes("already here 4"), second.text);
    assertEquals(downloads, before);
    // A file changed in Supabase is fetched again; the rest aren't.
    files.library["top level.png"] = new Uint8Array([137, 80, 78, 71, 9, 9]);
    const third = await run();
    assert(third.ok && third.text.includes("Copied 1"), third.text);
    assertEquals(await Deno.readFile(`${dir}/library/top level.png`), files.library["top level.png"]);
    assertEquals(badKey, 0);
    // A refused token stops it with a plain message.
    const refused = await new Deno.Command(Deno.execPath(), {
      args: ["run", "--allow-env", "--allow-read", "--allow-write", "--allow-net", "--allow-sys", new URL("./copy-files.ts", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")],
      env: { SUPABASE_ACCESS_TOKEN: "wrong", SUPABASE_API_URL: base, SUPABASE_STORAGE_URL: `${base}/storage/v1`, HPF_FILES_DIR: dir.replaceAll("\\", "/"), MARIADB_URL: URL_! },
      stdout: "piped", stderr: "piped",
    }).output();
    assert(!refused.success);
    assert(new TextDecoder().decode(refused.stderr).includes("refused the access token"));
  } finally {
    await server.shutdown();
    await Deno.remove(dir, { recursive: true });
  }
} });
