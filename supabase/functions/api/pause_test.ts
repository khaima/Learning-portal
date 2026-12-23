/**
 * The pause switch (HPF_PAUSED=1): reads still work, every change is
 * refused as "retryable", so offline work waits on the device.
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { call, freshWorld, tokenFor } from "./test_world.ts";

async function paused(fn: () => Promise<void>) {
  const before = Deno.env.get("HPF_PAUSED");
  Deno.env.set("HPF_PAUSED", "1");
  try { await fn(); } finally {
    if (before === undefined) Deno.env.delete("HPF_PAUSED"); else Deno.env.set("HPF_PAUSED", before);
  }
}

Deno.test("pause: changes are refused as retryable; nothing is written", () => paused(async () => {
  const db = freshWorld();
  const before = JSON.stringify(db);
  for (const [method, path, body] of [
    ["POST", "/learners", { first_name: "A", last_name: "B" }],
    ["PATCH", "/me", { full_name: "X" }],
    ["DELETE", "/learners/1", undefined],
    ["POST", "/notifications/run", {}],
    ["POST", "/kobo/hook", {}],
  ] as const) {
    const r = await call(method, path, tokenFor("super_admin"), body);
    assertEquals(r.status, 409, `${method} ${path}`);
    assertEquals(r.json.retryable, true);
    assertEquals(r.json.paused, true);
    assert(String(r.json.error).includes("moving"));
    assertEquals(r.headers.get("retry-after"), "300");
  }
  assertEquals(JSON.stringify(db), before);
}));

Deno.test("pause: reading still works", () => paused(async () => {
  freshWorld();
  assertEquals((await call("GET", "/health")).status !== 409, true);
  const me = await call("GET", "/me", tokenFor("super_admin"));
  assertEquals(me.status, 200);
}));

Deno.test("pause: off unless exactly 1", async () => {
  freshWorld();
  for (const v of [undefined, "0", "true", ""]) {
    if (v === undefined) Deno.env.delete("HPF_PAUSED"); else Deno.env.set("HPF_PAUSED", v);
    const r = await call("POST", "/learners", tokenFor("super_admin"), {});
    assert(r.status !== 409 || !r.json.paused, String(v));
  }
  Deno.env.delete("HPF_PAUSED");
});
