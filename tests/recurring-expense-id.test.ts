import assert from "node:assert/strict";
import test from "node:test";
import { createRecurringExpenseId } from "../src/client/recurring-expense-id";

test("fixed-expense drafts get a UUID v4 on HTTP LAN connections", (t) => {
  const lanCrypto = { getRandomValues: (bytes: Uint8Array) => bytes.fill(0xff) };
  t.mock.getter(globalThis, "crypto", () => lanCrypto);
  assert.equal(createRecurringExpenseId(), "ffffffff-ffff-4fff-bfff-ffffffffffff");
});
