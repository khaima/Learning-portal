/**
 * Import this first in a test file whose expectations depend on the school
 * term: the test world's only school year is 2026 (test_world.ts), so the
 * file runs in Term 3 of 2026, whatever the real date is. Time still passes.
 */
const RealDate = Date;
const shift = RealDate.parse("2026-11-16T09:00:00Z") - RealDate.now();
globalThis.Date = class extends RealDate {
  constructor(...args: unknown[]) {
    // deno-lint-ignore no-explicit-any
    super(...((args.length ? args : [RealDate.now() + shift]) as [any]));
  }
  static override now() {
    return RealDate.now() + shift;
  }
} as DateConstructor;
