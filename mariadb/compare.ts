// How copy.ts decides a PostgreSQL value and its MariaDB copy are the same.


export function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
}

export function decimal(s: string): string {
  let [i, f = ""] = String(s).split(".");
  f = f.replace(/0+$/, "");
  i = i.replace(/^(-?)0+(?=\d)/, "$1");
  const out = f ? `${i}.${f}` : i;
  return out === "-0" ? "0" : out;
}

export function norm(udt: string, v: unknown): string | null {
  if (v === null || v === undefined) return null;
  switch (udt) {
    case "jsonb":
    case "json":
    case "_text": return canonical(typeof v === "string" ? JSON.parse(v) : v);
    case "bool": return v === true || v === 1 || v === "1" ? "1" : "0";
    case "numeric": return decimal(String(v));
    case "int2":
    case "int4":
    case "int8": return String(BigInt(v as string | number));
    case "uuid": return String(v).toLowerCase();
    default: return String(v);
  }
}
