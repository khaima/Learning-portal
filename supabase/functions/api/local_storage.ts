/* ============================================================
   Files on HPF Kenya's own server (docs/MARIADB-MIGRATION.md, phase 4):
   the part of Supabase Storage the portal uses, answered by the API.

   Files sit in a folder outside the website (HPF_FILES_DIR), one folder
   per bucket — library, consents, backups — and are reached only through
   links the API signs: an upload link (two hours, one path) or a
   download link (as long as the API asks, one path). Links are HMAC-SHA256
   signed with a key derived from HPF_SECRETS_KEY. The buckets keep
   Supabase's limits (library 50 MB; consents 400 kB, PNG or JPEG).

   Two faces, as local_auth.ts:
   - `routes` — what the browser's @supabase/storage-js calls (upload to a
     signed link) and what a signed link opens, in Supabase's shapes;
   - `from(bucket)` — the API's server-side calls (createSignedUploadUrl,
     createSignedUrl, upload, list), in supabase-js's shapes.

   The portal's pages and these files share one address, so a file is
   never allowed to act as a page: HTML, SVG and XML are only ever
   downloaded, and everything is sent with nosniff and a sandbox policy.
   ============================================================ */
import { Hono } from "hono";

// deno-lint-ignore no-explicit-any
type Any = any;
type Pool = { query: (sql: string, args?: unknown[]) => Promise<[Any, Any]> };

export type LocalStorageOptions = {
  pool: () => Promise<Pool>;
  /** HPF_FILES_DIR: an absolute folder outside public_html. */
  dir: string;
  /** `${public address}/storage/v1`, the start of every signed link. */
  publicUrl: string;
  /** HPF_SECRETS_KEY (base64, 32 bytes); the link key is derived from it. */
  secretsKey: string;
  now?: () => number;
};

type Bucket = { maxBytes: number | null; types: string[] | null; uploads: boolean };
export const BUCKETS: Record<string, Bucket> = {
  library: { maxBytes: 52_428_800, types: null, uploads: true },
  consents: { maxBytes: 400_000, types: ["image/png", "image/jpeg"], uploads: true },
  backups: { maxBytes: null, types: null, uploads: false },
};
const UPLOAD_TTL_S = 2 * 3600;
const ACTIVE = /^(text\/html|application\/xhtml\+xml|image\/svg\+xml|text\/xml|application\/xml)/i;
const TYPES: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", wav: "audio/wav",
  txt: "text/plain", csv: "text/csv", doc: "application/msword", xls: "application/vnd.ms-excel", ppt: "application/vnd.ms-powerpoint",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip", gz: "application/gzip", html: "text/html", htm: "text/html", svg: "image/svg+xml",
};

type StorageError = { message: string; statusCode: string; error: string };
const storageError = (status: number, error: string, message: string): StorageError => ({ statusCode: String(status), error, message });
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));

/** A stored name: relative, no "." or ".." parts, no backslashes or control characters. */
export function safePath(p: string): string | null {
  const clean = String(p ?? "").replace(/^\/+/, "").replace(/\/+/g, "/");
  // deno-lint-ignore no-control-regex
  if (!clean || clean.length > 700 || /[\\\u0000-\u001f\u007f]/.test(clean)) return null;
  if (clean.split("/").some((s) => s === "" || s === "." || s === "..")) return null;
  return clean;
}

export class LocalStorage {
  readonly routes: Hono;
  private key: Promise<CryptoKey>;
  private now: () => number;

  constructor(private o: LocalStorageOptions) {
    const raw = Uint8Array.from(atob(o.secretsKey), (c) => c.charCodeAt(0));
    if (raw.length !== 32) throw new Error("HPF_SECRETS_KEY must be 32 bytes, base64");
    // The link key: HMAC(HPF_SECRETS_KEY, "hpf-files-v1"), so the two keys are never the same.
    this.key = crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
      .then((k) => crypto.subtle.sign("HMAC", k, new TextEncoder().encode("hpf-files-v1")))
      .then((d) => crypto.subtle.importKey("raw", d, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]));
    this.now = o.now ?? (() => Date.now());
    this.routes = this.buildRoutes();
  }

  private file(bucket: string, path: string) {
    return `${this.o.dir.replace(/[\\/]+$/, "")}/${bucket}/${path}`;
  }

  // ── Signed links ─────────────────────────────────────────────────────

  async signToken(claims: { b: string; p: string; op: "up" | "get"; exp: number; dl?: string }): Promise<string> {
    const body = b64url(new TextEncoder().encode(JSON.stringify(claims)));
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await this.key, new TextEncoder().encode(body)));
    return `${body}.${b64url(sig)}`;
  }
  async readToken(token: string, bucket: string, path: string, op: "up" | "get"): Promise<{ dl?: string } | null> {
    const [body, sig] = String(token ?? "").split(".");
    if (!body || !sig) return null;
    let good = false;
    try {
      good = await crypto.subtle.verify("HMAC", await this.key, fromB64url(sig), new TextEncoder().encode(body));
    } catch {
      return null;
    }
    if (!good) return null;
    try {
      const c = JSON.parse(new TextDecoder().decode(fromB64url(body)));
      if (c.b !== bucket || c.p !== path || c.op !== op || !(Number(c.exp) * 1000 > this.now())) return null;
      return { dl: typeof c.dl === "string" ? c.dl : undefined };
    } catch {
      return null;
    }
  }

  // ── The API's calls (supabase-js shapes) ─────────────────────────────

  from(bucket: string) {
    const ok = <T>(data: T) => ({ data, error: null });
    const bad = (e: StorageError) => ({ data: null, error: { ...e, name: "StorageApiError", status: Number(e.statusCode) } });
    const known = () => BUCKETS[bucket] ? null : storageError(404, "Bucket not found", "Bucket not found");
    return {
      createSignedUploadUrl: async (path: string) => {
        const p = safePath(path);
        if (known() || !p || !BUCKETS[bucket].uploads) return bad(known() ?? storageError(400, "InvalidKey", `Invalid key: ${path}`));
        const token = await this.signToken({ b: bucket, p, op: "up", exp: Math.floor(this.now() / 1000) + UPLOAD_TTL_S });
        return ok({ signedUrl: `${this.o.publicUrl}/object/upload/sign/${bucket}/${encodePath(p)}?token=${token}`, token, path: p });
      },
      createSignedUrl: async (path: string, expiresIn: number, opts: { download?: string | boolean } = {}) => {
        const p = safePath(path);
        if (known() || !p) return bad(known() ?? storageError(400, "InvalidKey", `Invalid key: ${path}`));
        if (!(await exists(this.file(bucket, p)))) return bad(storageError(404, "not_found", "Object not found"));
        const dl = opts.download === true ? p.split("/").pop()! : typeof opts.download === "string" ? opts.download : undefined;
        const token = await this.signToken({ b: bucket, p, op: "get", exp: Math.floor(this.now() / 1000) + Math.max(1, Math.floor(expiresIn)), ...(dl ? { dl } : {}) });
        const tail = dl !== undefined ? `&download=${encodeURIComponent(dl)}` : "";
        return ok({ signedUrl: `${this.o.publicUrl}/object/sign/${bucket}/${encodePath(p)}?token=${token}${tail}` });
      },
      upload: async (path: string, body: Uint8Array | Blob | ArrayBuffer, opts: { contentType?: string; upsert?: boolean } = {}) => {
        const p = safePath(path);
        if (known() || !p) return bad(known() ?? storageError(400, "InvalidKey", `Invalid key: ${path}`));
        const bytes = body instanceof Blob ? new Uint8Array(await body.arrayBuffer()) : new Uint8Array(body as ArrayBuffer);
        const type = opts.contentType ?? (body instanceof Blob ? body.type : "") ?? "";
        const e = await this.store(bucket, p, bytes, type, !!opts.upsert);
        return e ? bad(e) : ok({ path: p, fullPath: `${bucket}/${p}` });
      },
      list: async (prefix = "", opts: { limit?: number } = {}) => {
        if (known()) return bad(known()!);
        const dir = prefix ? safePath(prefix) : "";
        if (dir === null) return ok([]);
        const out: { name: string; id: string; updated_at: string; created_at: string; metadata: { size: number } }[] = [];
        const folder = dir ? this.file(bucket, dir) : `${this.o.dir.replace(/[\\/]+$/, "")}/${bucket}`;
        try {
          for await (const e of Deno.readDir(folder)) {
            if (!e.isFile) continue;
            const st = await Deno.stat(`${folder}/${e.name}`);
            const at = (st.mtime ?? new Date(0)).toISOString();
            out.push({ name: e.name, id: `${bucket}/${dir}/${e.name}`, updated_at: at, created_at: at, metadata: { size: st.size } });
          }
        } catch {
          return ok([]); // no folder yet: nothing stored
        }
        out.sort((a, b) => a.name < b.name ? -1 : 1);
        return ok(out.slice(0, opts.limit ?? 100));
      },
    };
  }

  /** Writes a file (refusing to replace one unless asked), within its bucket's limits. */
  private async store(bucket: string, path: string, bytes: Uint8Array, type: string, upsert: boolean): Promise<StorageError | null> {
    const b = BUCKETS[bucket];
    const mime = (type || TYPES[path.split(".").pop()!.toLowerCase()] || "application/octet-stream").split(";")[0].trim().toLowerCase();
    if (b.maxBytes !== null && bytes.length > b.maxBytes) return storageError(413, "Payload too large", "The object exceeded the maximum allowed size");
    if (b.types && !b.types.includes(mime)) return storageError(415, "invalid_mime_type", `mime type ${mime} is not supported`);
    const target = this.file(bucket, path);
    await Deno.mkdir(target.slice(0, target.lastIndexOf("/")), { recursive: true });
    try {
      // createNew: two uploads to one path can't both win.
      const f = await Deno.open(target, upsert ? { write: true, create: true, truncate: true } : { write: true, createNew: true });
      try {
        await writeAll(f, bytes);
      } finally {
        f.close();
      }
    } catch (e) {
      if (e instanceof Deno.errors.AlreadyExists) return storageError(409, "Duplicate", "The resource already exists");
      throw e;
    }
    await (await this.o.pool()).query(
      "INSERT INTO `storage_objects` (`bucket`, `name`, `content_type`, `size`) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE `content_type` = VALUES(`content_type`), `size` = VALUES(`size`), `updated_at` = CURRENT_TIMESTAMP(6)",
      [bucket, path, mime, bytes.length],
    );
    return null;
  }

  // ── HTTP, as Supabase Storage ────────────────────────────────────────

  private buildRoutes(): Hono {
    const r = new Hono().basePath("/storage/v1");
    const reply = (c: Any, e: StorageError) => c.json(e, Number(e.statusCode));
    const parse = (c: Any, prefix: string) => {
      const rest = decodeURIComponent(new URL(c.req.url).pathname.split(prefix)[1] ?? "");
      const i = rest.indexOf("/");
      return { bucket: rest.slice(0, i), path: safePath(rest.slice(i + 1)) };
    };

    const upload = async (c: Any) => {
      const { bucket, path } = parse(c, "/object/upload/sign/");
      if (!BUCKETS[bucket] || !path) return reply(c, storageError(400, "InvalidKey", "Invalid key"));
      if (!(await this.readToken(c.req.query("token") ?? "", bucket, path, "up"))) return reply(c, storageError(400, "InvalidJWT", "invalid signature"));
      const max = BUCKETS[bucket].maxBytes;
      const declared = Number(c.req.header("content-length") ?? 0);
      if (max !== null && declared > max + 64 * 1024) return reply(c, storageError(413, "Payload too large", "The object exceeded the maximum allowed size"));
      let bytes: Uint8Array, type: string;
      const ct = c.req.header("content-type") ?? "";
      if (ct.startsWith("multipart/form-data")) {
        // storage-js names the file field "" — which Request.formData() drops — so it's read here.
        const f = fileFromMultipart(new Uint8Array(await c.req.arrayBuffer()), ct);
        if (!f) return reply(c, storageError(400, "InvalidRequest", "No file in the upload"));
        ({ bytes, type } = f);
      } else {
        bytes = new Uint8Array(await c.req.arrayBuffer());
        type = ct;
      }
      const e = await this.store(bucket, path, bytes, type, c.req.header("x-upsert") === "true");
      return e ? reply(c, e) : c.json({ Key: `${bucket}/${path}`, Id: crypto.randomUUID() });
    };
    r.put("/object/upload/sign/*", upload);
    r.post("/object/upload/sign/*", upload);

    r.get("/object/sign/*", async (c) => {
      const { bucket, path } = parse(c, "/object/sign/");
      if (!BUCKETS[bucket] || !path) return reply(c, storageError(400, "InvalidKey", "Invalid key"));
      const t = await this.readToken(c.req.query("token") ?? "", bucket, path, "get");
      if (!t) return reply(c, storageError(400, "InvalidJWT", "invalid signature"));
      const target = this.file(bucket, path);
      let st: Deno.FileInfo;
      try {
        st = await Deno.stat(target);
      } catch {
        return reply(c, storageError(404, "not_found", "Object not found"));
      }
      const [rows] = await (await this.o.pool()).query("SELECT `content_type` FROM `storage_objects` WHERE `bucket` = ? AND `name` = ?", [bucket, path]);
      const type = String((rows as Any[])[0]?.content_type || TYPES[path.split(".").pop()!.toLowerCase()] || "application/octet-stream");
      const active = ACTIVE.test(type);
      const name = t.dl || (active ? path.split("/").pop()! : "");
      const headers: Record<string, string> = {
        "Content-Type": active ? "application/octet-stream" : type,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; sandbox",
        "Cache-Control": "private, max-age=3600",
        "Accept-Ranges": "bytes",
        "Content-Disposition": name ? `attachment; filename*=UTF-8''${encodeURIComponent(name)}` : "inline",
      };
      // PDFs open in the browser's own viewer, which a sandbox would block.
      if (type === "application/pdf" && !name) delete headers["Content-Security-Policy"];
      const range = /^bytes=(\d*)-(\d*)$/.exec(c.req.header("range") ?? "");
      let start = 0, end = st.size - 1, status = 200;
      if (range && st.size > 0) {
        start = range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]));
        end = range[1] && range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
        if (start > end || start >= st.size) return c.body(null, 416, { "Content-Range": `bytes */${st.size}` });
        status = 206;
        headers["Content-Range"] = `bytes ${start}-${end}/${st.size}`;
      }
      headers["Content-Length"] = String(end - start + 1);
      const f = await Deno.open(target, { read: true });
      if (start) await f.seek(start, Deno.SeekMode.Start);
      const body = status === 206 ? limited(f.readable, end - start + 1) : f.readable;
      return new Response(body, { status, headers });
    });

    r.all("*", (c) => reply(c, storageError(404, "not_found", "Not found")));
    return r;
  }
}

/** The first file part of a multipart/form-data body: its bytes and declared type. */
export function fileFromMultipart(body: Uint8Array, contentType: string): { bytes: Uint8Array; type: string } | null {
  const boundary = /boundary="?([^";]+)"?/i.exec(contentType)?.[1];
  if (!boundary) return null;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const delim = enc.encode(`--${boundary}`);
  const find = (from: number, what: Uint8Array) => {
    outer: for (let i = from; i <= body.length - what.length; i++) {
      for (let j = 0; j < what.length; j++) if (body[i + j] !== what[j]) continue outer;
      return i;
    }
    return -1;
  };
  let at = find(0, delim);
  while (at !== -1) {
    const headStart = at + delim.length + 2; // past the boundary's CRLF
    const headEnd = find(headStart, enc.encode("\r\n\r\n"));
    if (headEnd === -1) return null;
    const next = find(headEnd + 4, enc.encode(`\r\n--${boundary}`));
    if (next === -1) return null;
    const head = dec.decode(body.subarray(headStart, headEnd));
    if (/content-disposition:[^\r\n]*filename=/i.test(head)) {
      const type = /content-type:\s*([^\r\n]+)/i.exec(head)?.[1]?.trim() ?? "";
      return { bytes: body.slice(headEnd + 4, next), type };
    }
    at = next + 2;
  }
  return null;
}

const encodePath = (p: string) => p.split("/").map(encodeURIComponent).join("/");
async function exists(p: string) {
  try {
    return (await Deno.stat(p)).isFile;
  } catch {
    return false;
  }
}
async function writeAll(f: Deno.FsFile, bytes: Uint8Array) {
  let off = 0;
  while (off < bytes.length) off += await f.write(bytes.subarray(off));
}
function limited(src: ReadableStream<Uint8Array>, n: number): ReadableStream<Uint8Array> {
  let left = n;
  const reader = src.getReader();
  return new ReadableStream({
    async pull(ctl) {
      if (left <= 0) { ctl.close(); await reader.cancel(); return; }
      const { value, done } = await reader.read();
      if (done) { ctl.close(); return; }
      const chunk = value.length > left ? value.subarray(0, left) : value;
      left -= chunk.length;
      ctl.enqueue(chunk);
    },
    cancel() { return reader.cancel(); },
  });
}
