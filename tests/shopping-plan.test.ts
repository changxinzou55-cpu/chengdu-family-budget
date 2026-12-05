import assert from "node:assert/strict";
import test from "node:test";
import { calculateShoppingPlan, shoppingSearchTerms, taobaoSearchUrl, type ShoppingPlanFields } from "../src/shared/shopping-plan";

const fields: ShoppingPlanFields = {
  item: "降噪耳机", price: "3200.01", income: "8000", spending: "6400", saved: "300", reserve: "600", deadline: "2",
};

test("savings plan deducts expenses and reserves and rounds up a deadline target to the cent", () => {
  assert.deepEqual(calculateShoppingPlan(fields).plan, {
    item: "降噪耳机", price: 320001, saved: 30000, remaining: 290001,
    monthlyBalance: 100000, monthlyTransfer: 100000, months: 3,
    requiredMonthly: 145001, spendingLimit: 594999, requiredCut: 45001,
  });
});

test("no surplus has no estimated buy date, and already funded goals need no further transfers", () => {
  const deficit = calculateShoppingPlan({ ...fields, spending: "7800", deadline: "" }).plan;
  assert.equal(deficit?.monthlyBalance, -40000);
  assert.equal(deficit?.monthlyTransfer, 0);
  assert.equal(deficit?.months, null);
  const saved = calculateShoppingPlan({ ...fields, saved: "4000" }).plan;
  assert.equal(saved?.months, 0);
  assert.equal(saved?.remaining, 0);
  assert.equal(saved?.requiredMonthly, null);
  const oneMonth = calculateShoppingPlan({ ...fields, price: "500", spending: "0.00", saved: "", deadline: "1" }).plan;
  assert.equal(oneMonth?.months, 1);
  assert.equal(oneMonth?.monthlyTransfer, 50000);
});

test("missing expenses are not treated as zero and invalid deadlines are rejected", () => {
  assert.ok(calculateShoppingPlan({ ...fields, spending: "" }).error);
  assert.ok(calculateShoppingPlan({ ...fields, income: "0" }).error);
  assert.ok(calculateShoppingPlan({ ...fields, deadline: "2.5" }).error);
});

test("Taobao navigation encodes arbitrary text as one query parameter on the official domain", () => {
  const term = " 耳机 & q=茶 ?# ";
  const url = new URL(taobaoSearchUrl(term)!);
  assert.equal(url.origin, "https://s.taobao.com");
  assert.equal(url.pathname, "/search");
  assert.deepEqual([...url.searchParams], [["q", term.trim()]]);
  assert.equal(url.hash, "");
  assert.equal(taobaoSearchUrl(" "), null);
});

test("removes financial amounts from the search term without dropping the product", () => {
  for (const [prompt, terms] of [
    ["石头 G20，月薪8000元", "石头 G20"],
    ["工资8,000元，想买一台空气炸锅", "空气炸锅"],
    ["预算2000元，米家空气炸锅 N1", "米家空气炸锅 N1"],
    ["我想买石头 G20，多少钱？月收入8000", "石头 G20"],
    ["月收入8000，预算2000元", ""],
    ["日常开销：约2000元/月，保温杯；月薪是 8000 元/月", "保温杯"],
    ["月薪大约八千元，保温杯", "保温杯"],
  ]) assert.equal(shoppingSearchTerms(prompt), terms, prompt);
});

test("keeps just the product from a time-qualified shopping request", () => {
  assert.equal(shoppingSearchTerms("我最近想要一台洗衣机多少钱？"), "洗衣机");
  assert.equal(shoppingSearchTerms("我们现在想一台洗衣机"), "洗衣机");
  assert.equal(shoppingSearchTerms("计划本"), "计划本");
});
