import test from "node:test";
import assert from "node:assert/strict";
import { parseReceiptAmount } from "../src/shared/receipt-parser";

test("prefers a Chinese amount actually paid over subtotal and discount", () => {
  const result = parseReceiptAmount("商品合计 ¥38.00\n优惠 -5.00\n实付金额：￥33.00");
  assert.equal(result.status, "found");
  assert.equal(result.amountCents, 3300);
});

test("recognizes English paid and total labels after discounts", () => {
  const result = parseReceiptAmount("Subtotal 18.00\nDiscount -3.00\nTOTAL PAID $15.00");
  assert.equal(result.status, "found");
  assert.equal(result.amountCents, 1500);
});

test("does not mistake cash tendered or change for the payable total", () => {
  const receipt = "应付金额 15.00 现金收款 20.00 找零 5.00\nCash tendered 20.00\nChange due 5.00";
  const result = parseReceiptAmount(receipt);
  assert.equal(result.status, "found");
  assert.equal(result.amountCents, 1500);
});

test("uses the payable amount when subtotal and paid totals differ", () => {
  const result = parseReceiptAmount("合计 48.00\n实付 39.50");
  assert.equal(result.status, "found");
  assert.equal(result.amountCents, 3950);
});

test("does not infer a total from tender, change, date, phone or unlabeled prices", () => {
  const result = parseReceiptAmount("日期 2026-11-23\n电话 13800138000\n现金 100.00\n找零 20.00\n商品价格 ¥80.00");
  assert.equal(result.status, "not-found");
  assert.equal(result.amountCents, null);
  assert.deepEqual(parseReceiptAmount("").candidates, []);
});

test("reports multiple equally plausible totals instead of guessing", () => {
  const result = parseReceiptAmount("实付金额 12.00\n应付金额 10.00");
  assert.equal(result.status, "ambiguous");
  assert.equal(result.amountCents, null);
  assert.deepEqual(result.candidates.sort((a, b) => a - b), [1000, 1200]);
});

test("does not treat a subtotal as the receipt total", () => {
  const result = parseReceiptAmount("SUBTOTAL 20.00\nDiscount 5.00");
  assert.equal(result.status, "not-found");
  assert.equal(result.amountCents, null);
});

test("parses correctly grouped thousands and rejects decimal-comma ambiguity", () => {
  assert.equal(parseReceiptAmount("TOTAL 1,234.56").amountCents, 123456);
  assert.equal(parseReceiptAmount("TOTAL 12,34").status, "not-found");
});

test("rejects malformed decimals, oversized values and date-like totals without partial matches", () => {
  for (const text of ["TOTAL 12.345", "TOTAL 10000001", "TOTAL 2026-11-23", "TOTAL 2026年11月23日"]) {
    const result = parseReceiptAmount(text);
    assert.equal(result.status, "not-found", text);
    assert.equal(result.amountCents, null, text);
  }
});

test("does not use item counts or quantity labels as amounts", () => {
  for (const text of ["TOTAL ITEMS 3", "TOTAL COUNT 3", "商品数量 3", "总计商品数量 3"]) {
    assert.equal(parseReceiptAmount(text).status, "not-found", text);
  }
});

test("ignores tender and change before a same-line payable amount", () => {
  const result = parseReceiptAmount("实收100 找零80 应付20");
  assert.equal(result.status, "found");
  assert.equal(result.amountCents, 2000);
});

test("supports OCR whitespace inside Chinese payment labels", () => {
  const result = parseReceiptAmount("实 付 金 额：33.00");
  assert.equal(result.status, "found");
  assert.equal(result.amountCents, 3300);
});

test("does not absorb the next label or choose between same-line totals", () => {
  assert.equal(parseReceiptAmount("应付金额 日期 2026-11-23 电话 13800138000").status, "not-found");
  const result = parseReceiptAmount("TOTAL 20 合计 15");
  assert.equal(result.status, "ambiguous");
  assert.deepEqual(result.candidates.sort((a, b) => a - b), [1500, 2000]);
});

test("returns empty result for unrelated text and invalid amount", () => {
  assert.deepEqual(parseReceiptAmount("欢迎再次光临"), {
    amountCents: null,
    status: "not-found",
    candidates: [],
    matchedText: null,
  });
  assert.equal(parseReceiptAmount("实付 1000000.01").status, "not-found");
});
