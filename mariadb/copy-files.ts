// Copies the portal's stored files from Supabase Storage to HPF Kenya's
// server: the library's uploads and the consent signatures, into
// HPF_FILES_DIR (as supabase/functions/api/local_storage.ts keeps them),
// with their type and size in MariaDB's storage_objects. Prints counts and
// sizes only — never a file name or its contents.
//
//   SUPABASE_ACCESS_TOKEN=… MARIADB_URL=… HPF_FILES_DIR=… deno task copy-files
//
// Safe to run again: a file already copied with the same size is skipped,
// so a second run only fetches what's new. Reading changes nothing in
// Supabase. The token is used to read the project's service key from
// Supabase's Management API; that key is held in memory only.
import { connect } from "./db.ts";

const REF = Deno.env.get("SUPABASE_PROJECT_REF") ?? "fwpqytrdlmxymvegvgji";
const TOKEN = Deno.env.get("SUPABASE_ACCESS_TOKEN") ?? "";
const DIR = (Deno.env.get("HPF_FILES_DIR") ?? "").replace(/\/+$/, "");
const URL_ = Deno.env.get("MARIADB_URL") ?? "";
const BUCKETS = ["library", "consents"];
// Tests point these at a stand-in (copy-files_test.ts).
const API = (Deno.env.get("SUPABASE_API_URL") ?? "https://api.supabase.com").replace(/\/$/, "");
const BASE = (Deno.env.get("SUPABASE_STORAGE_URL") ?? `https://${REF}.supabase.co/storage/v1`).replace(/\/$/, "");

if (!TOKEN || !DIR || !URL_) throw new Error("Set SUPABASE_ACCESS_TOKEN, HPF_FILES_DIR and MARIADB_URL.");
if (!DIR.startsWith("/") && !/^[A-Za-z]:/.test(DIR)) throw new Error("HPF_FILES_DIR must be an absolute folder.");

async function serviceKey(): Promise<string> {
  const res = await fetch(`${API}/v1/projects/${REF}/api-keys?reveal=true`, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) throw new Error(`Supabase refused the access token (${res.status}).`);
  const keys = await res.json() as { name?: string; type?: string; api_key?: string }[];
  const k = keys.find((x) => x.type === "secret" && x.api_key) ?? keys.find((x) => x.name === "service_role" && x.api_key);
  if (!k?.api_key) throw new Error("No service key found for the project.");
  return k.api_key;
}

const KEY = await serviceKey();
const H = { Authorization: `Bearer ${KEY}`, apikey: KEY };

type Entry = { name: string; id: string | null; metadata: { size?: number; mimetype?: string } | null };

/** Every file under a prefix (folders have no id). */
async function* walk(bucket: string, prefix = ""): AsyncGenerator<{ path: string; size: number; type: string }> {
  for (let offset = 0; ; offset += 1000) {
    const res = await fetch(`${BASE}/object/list/${bucket}`, {
      method: "POST",
      headers: { ...H, "Content-Type": "application/json" },
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }),
    });
    if (!res.ok) throw new Error(`listing ${bucket} failed (${res.status})`);
    const list = await res.json() as Entry[];
    for (const e of list) {
      const path = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.id === null) yield* walk(bucket, path);
      else if (e.name !== ".emptyFolderPlaceholder") {
        yield { path, size: Number(e.metadata?.size ?? -1), type: String(e.metadata?.mimetype ?? "application/octet-stream") };
      }
    }
    if (list.length < 1000) return;
  }
}

// deno-lint-ignore no-control-regex -- control characters are exactly what it refuses
const safe = (p: string) => !p.split("/").some((s) => !s || s === "." || s === "..") && !/[\\\u0000-\u001f]/.test(p) && p.length <= 700;

const db = await connect(URL_);
let copied = 0, skipped = 0, failed = 0, unsafe = 0, bytes = 0;
try {
  for (const bucket of BUCKETS) {
    let n = 0;
    for await (const f of walk(bucket)) {
      n++;
      if (!safe(f.path)) { unsafe++; continue; }
      const target = `${DIR}/${bucket}/${f.path}`;
      try {
        const st = await Deno.stat(target).catch(() => null);
        if (!(st && st.size === f.size)) {
          const res = await fetch(`${BASE}/object/authenticated/${bucket}/${f.path.split("/").map(encodeURIComponent).join("/")}`, { headers: H });
          if (!res.ok) throw new Error(String(res.status));
          const body = new Uint8Array(await res.arrayBuffer());
          if (f.size >= 0 && body.length !== f.size) throw new Error("size");
          await Deno.mkdir(target.slice(0, target.lastIndexOf("/")), { recursive: true });
          await Deno.writeFile(`${target}.part`, body);
          await Deno.rename(`${target}.part`, target);
          copied++;
          bytes += body.length;
        } else skipped++;
        await db.query(
          "INSERT INTO `storage_objects` (`bucket`, `name`, `content_type`, `size`) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE `content_type` = VALUES(`content_type`), `size` = VALUES(`size`)",
          [bucket, f.path, f.type.split(";")[0].trim().toLowerCase(), f.size],
        );
      } catch {
        failed++;
      }
    }
    console.log(`${bucket}: ${n} files in Supabase`);
  }
} finally {
  await db.end();
}
console.log(`Copied ${copied} (${(bytes / 1048576).toFixed(1)} MB), already here ${skipped}, failed ${failed}${unsafe ? `, skipped ${unsafe} with unusable names` : ""}.`);
if (failed) {
  console.log("Run it again to retry the ones that failed.");
  Deno.exit(1);
}
