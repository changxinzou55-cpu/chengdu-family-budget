import test from "node:test";
import assert from "node:assert/strict";
import {
  CATEGORIES,
  DEFAULT_ALLOCATIONS,
  DEFAULT_BASKET,
  allocateBudget,
  chinaDate,
  estimateBasket,
  getMonthDayCount,
  isValidDate,
  monthDayMetrics,
  moneyToCents,
  sumCents,
} from "../src/shared/domain";

test("expense categories have unique names and distinct leisure, gift and domestic service choices", () => {
  assert.equal(new Set(CATEGORIES.map(({ id }) => id)).size, CATEGORIES.length);
  assert.equal(new Set(CATEGORIES.map(({ label }) => label)).size, CATEGORIES.length);
  const leisureAndGifts = CATEGORIES.filter(({ label }) => /娱乐|礼金/.test(label));
  assert.deepEqual(leisureAndGifts.map(({ label }) => label), ["休闲娱乐", "人情礼金"]);
  const housekeeping = CATEGORIES.find(({ id }) => id === "housekeeping");
  assert.ok(housekeeping);
  assert.equal(housekeeping.label, "家政服务");
  assert.match(housekeeping.description, /保姆.*月嫂.*钟点工.*保洁/);
});

test("money parsing stores exact cents and rejects invalid or out-of-range values", () => {
  assert.equal(moneyToCents("0.01"), 1);
  assert.equal(moneyToCents("99.9"), 9990);
  assert.equal(moneyToCents("1000000"), 100_000_000);
  for (const value of ["0", "-1", "1.001", "1000000.01", "1e3", "", null, undefined, NaN]) {
    assert.equal(moneyToCents(value), null, String(value));
  }
});

test("sums cents without floating point drift", () => {
  assert.equal(sumCents([1, 2, 10_000, 1]), 10_004);
  assert.equal(sumCents([]), 0);
});

test("budget allocation rounds to cents and always sums to the exact budget", () => {
  for (const cents of [1, 2, 99, 10_001, 500_000]) {
    const allocation = allocateBudget(cents, DEFAULT_ALLOCATIONS);
    assert.equal(Object.values(allocation).reduce((sum, value) => sum + value, 0), cents);
    assert.deepEqual(Object.keys(allocation).sort(), CATEGORIES.map(({ id }) => id).sort());
  }
  assert.throws(() => allocateBudget(-1, DEFAULT_ALLOCATIONS), RangeError);
  assert.throws(() => allocateBudget(100, { ...DEFAULT_ALLOCATIONS, other: 4 }), /total 100/);
});

test("month calculations handle leap years, invalid months and inclusive China days", () => {
  assert.equal(getMonthDayCount("2024-02"), 29);
  assert.equal(getMonthDayCount("2025-02"), 28);
  assert.equal(getMonthDayCount("2024-12"), 31);
  assert.throws(() => getMonthDayCount("2024-13"), RangeError);
  assert.equal(chinaDate(new Date("2024-02-29T15:59:59.000Z")), "2024-02-29");
  assert.equal(chinaDate(new Date("2024-02-29T16:00:00.000Z")), "2024-03-01");
  assert.deepEqual(monthDayMetrics("2024-02", "2024-02-29"), {
    daysInMonth: 29,
    daysRemainingInclusive: 1,
    period: "current",
    allowanceDays: 1,
  });
  assert.deepEqual(monthDayMetrics("2024-02", "2024-03-01"), {
    daysInMonth: 29,
    daysRemainingInclusive: 0,
    period: "past",
    allowanceDays: 29,
  });
  assert.equal(monthDayMetrics("2024-04", "2024-03-01").allowanceDays, 30);
});

test("date validation rejects impossible and malformed dates", () => {
  assert.equal(isValidDate("2024-02-29"), true);
  assert.equal(isValidDate("2023-02-29"), false);
  assert.equal(isValidDate("2024-13-01"), false);
  assert.equal(isValidDate("2024-2-01"), false);
  assert.equal(isValidDate("1800-01-01"), false);
});

test("basket estimate uses whole-unit prices and scales with month and family size", () => {
  const estimate = estimateBasket(DEFAULT_BASKET.map((item) => ({ ...item })), 30, 4);
  assert.equal(estimate.totalCents, 88_686);
  assert.equal(estimate.lines.length, 5);
  assert.equal(estimateBasket([], 31, 1).totalCents, 0);
  assert.throws(() => estimateBasket([], 0, 2), RangeError);
  assert.throws(() => estimateBasket([], 30, 0), RangeError);
});
