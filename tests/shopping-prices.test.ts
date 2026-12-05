import assert from "node:assert/strict";
import test from "node:test";
import { lookupShoppingPrices, shoppingPriceCategories } from "../src/shared/shopping-prices";

test("a Chinese prompt returns dated CNY prices for the requested model and storage", () => {
  const result = lookupShoppingPrices("我想买个 ｉＰｈｏｎｅ 17 512 GB，月收入8000元");
  assert.equal(result.kind, "model");
  if (result.kind !== "model") return;
  assert.deepEqual(result.prices.map(({ cents, spec }) => [cents, spec]), [[879900, "512GB"]]);
  assert.equal(new URL(result.prices[0].url).hostname, "www.apple.com.cn");
  assert.match(result.prices[0].date, /^\d{4}-\d{2}-\d{2}$/);
});

test("similar model names don't leak base model prices into Pro and 17e results", () => {
  const max = lookupShoppingPrices("苹果17 Pro Max 多少钱");
  assert.equal(max.kind, "model");
  if (max.kind === "model") assert.deepEqual(max.prices.map(({ cents }) => cents), [999900]);
  const robot = lookupShoppingPrices("小米扫地机器人5 Pro");
  assert.equal(robot.kind, "model");
  if (robot.kind === "model") assert.deepEqual(robot.prices.map(({ cents }) => cents), [305900]);
  const budget = lookupShoppingPrices("iPhone 17e");
  assert.equal(budget.kind, "model");
  if (budget.kind === "model") assert.deepEqual(budget.prices.map(({ cents }) => cents), [529900, 729900]);
});

test("a price mentioned in the prompt doesn't interfere with model matching", () => {
  const result = lookupShoppingPrices("iPhone 17 512GB 8999元");
  assert.equal(result.kind, "model");
  if (result.kind === "model") assert.deepEqual(result.prices.map(({ cents }) => cents), [879900]);
});

test("storage inside a model name doesn't hide its suffix or show the base model's price", () => {
  const max = lookupShoppingPrices("iPhone 17 256GB Pro Max");
  assert.equal(max.kind, "model");
  if (max.kind === "model") assert.deepEqual(max.prices.map(({ cents }) => cents), [999900]);
  assert.equal(lookupShoppingPrices("iPhone 17 512GB Pro Max").kind, "missing");
});

test("category prompts give labeled examples and preserve cent precision", () => {
  const chairs = lookupShoppingPrices("我想买个办公椅，大概多少钱？");
  assert.equal(chairs.kind, "category");
  if (chairs.kind === "category") assert.deepEqual(chairs.prices.map(({ cents }) => cents), [39900, 99900]);
  const lamp = lookupShoppingPrices("宜家 TERTIAL 台灯");
  assert.equal(lamp.kind, "model");
  if (lamp.kind === "model") assert.equal(lamp.prices[0].cents, 8999);
  assert.equal(lookupShoppingPrices("我想买台灯").kind, "category");
  assert.equal(lookupShoppingPrices("我想买一盏台灯").kind, "category");
});

test("unverified models, incompatible configurations and secondhand items don't display a price", () => {
  for (const prompt of ["", "索尼 WH-1000XM6 降噪耳机", "iPhone 17 1TB", "iPhone 170", "二手iPhone 17", "苹果17手机壳", "iPhone 17 的充电器", "iPad Air 512GB", "小米扫拖机器人5 Pro 上下水版", "宜家办公椅带扶手"]) {
    assert.equal(lookupShoppingPrices(prompt).kind, "missing", prompt);
  }
});

test("an accessory or excluded version never receives the price of the stocked product", () => {
  assert.equal(lookupShoppingPrices("iPhone 17 手机支架").kind, "missing");
  assert.equal(lookupShoppingPrices("米家扫拖机器人5 Pro 自动排水版").kind, "missing");
  assert.equal(lookupShoppingPrices("宜家 FLINTAN 带扶手").kind, "missing");
  const armless = lookupShoppingPrices("宜家 FLINTAN 不带扶手");
  assert.equal(armless.kind, "model");
  if (armless.kind === "model") assert.deepEqual(armless.prices.map(({ cents }) => cents), [39900]);
});

test("explicitly unwanted extras do not prevent matched prices", () => {
  const phone = lookupShoppingPrices("iPhone 17 512GB，不要手机支架");
  assert.equal(phone.kind, "model");
  if (phone.kind === "model") assert.deepEqual(phone.prices.map(({ cents }) => cents), [879900]);
  const robot = lookupShoppingPrices("米家扫拖机器人5 Pro 不要自动排水版");
  assert.equal(robot.kind, "model");
  if (robot.kind === "model") assert.deepEqual(robot.prices.map(({ cents }) => cents), [305900]);
  assert.equal(lookupShoppingPrices("iPhone 17 不要支架，要充电器").kind, "missing");
});

test("a rejected product is not quoted in place of the one the shopper wants", () => {
  assert.equal(lookupShoppingPrices("不要翻新的 iPhone 17，想买全新的 iPhone 13").kind, "missing");
  assert.equal(lookupShoppingPrices("我不要 iPhone 17").kind, "missing");
  const replacement = lookupShoppingPrices("我不想买二手 iPhone 17，而是想买 iPhone 17e 256GB");
  assert.equal(replacement.kind, "model");
  if (replacement.kind === "model") assert.deepEqual(replacement.prices.map(({ cents }) => cents), [529900]);
});

test("common new shopping prompts return verified examples and match requested measurements", () => {
  for (const [prompt, cents, source] of [
    ["我想给家里换一台10公斤洗衣机", 139900, "www.xiaomiyoupin.com"],
    ["请问 5 升空气炸锅一般多少钱呀？", 19900, "www.xiaomiyoupin.com"],
    ["我想买一台55寸电视", 164900, "www.xiaomiyoupin.com"],
    ["想买一张150×200厘米床垫", 179900, "www.ikea.cn"],
    ["想买一张150厘米×200厘米床垫", 179900, "www.ikea.cn"],
    ["150 cm x 200 cm 床垫", 179900, "www.ikea.cn"],
    ["宝宝餐椅", 9999, "www.ikea.cn"],
    ["猫抓板", 3999, "www.ikea.cn"],
  ] as const) {
    const result = lookupShoppingPrices(prompt);
    assert.equal(result.kind, "category", prompt);
    if (result.kind === "category") {
      assert.deepEqual(result.prices.map((price) => [price.cents, new URL(price.url).hostname, price.date]),
        [[cents, source, "2026-12-04"]], prompt);
    }
  }
});

test("the expanded catalog returns the matching model and does not substitute an incompatible size", () => {
  for (const [prompt, cents] of [
    ["不要翻新的 iPhone 17，想买全新的 iPhone 16 128GB", 599900],
    ["小米17 Pro Max", 699900],
    ["米家智能微波炉 20L 节能版", 46900],
    ["REDMI 显示器 G27Q 240Hz 2026", 86900],
    ["宜家米克书桌105x50cm", 69900],
    ["Apple Watch SE 3 蜂窝版", 239900],
    ["iPhone 17 512GB，预算8k", 879900],
  ] as const) {
    const result = lookupShoppingPrices(prompt);
    assert.equal(result.kind, "model", prompt);
    if (result.kind === "model") assert.deepEqual(result.prices.map(({ cents: price }) => price), [cents], prompt);
  }
  for (const prompt of ["米家空气炸锅N1 6.5L", "空气炸锅 4L", "65寸电视", "宜家米克书桌 120×60", "未知品牌 XYZ 电饭煲", "壁挂空调 3匹"]) {
    assert.equal(lookupShoppingPrices(prompt).kind, "missing", prompt);
  }
  assert.equal(lookupShoppingPrices("55寸8K电视").kind, "missing");
});

test("every category available to browse leads to actual examples with a source", () => {
  for (const label of shoppingPriceCategories) {
    const result = lookupShoppingPrices(label);
    assert.equal(result.kind, "category", label);
    if (result.kind === "category") {
      assert.ok(result.prices.length > 0, label);
      assert.ok(result.prices.every(({ cents, url }) => cents > 0 && new URL(url).protocol === "https:"), label);
    }
  }
});

test("storage on rejected phones does not affect the replacement price", () => {
  for (const [prompt, expected] of [
    ["不要 iPhone 17 256GB，改买 AirPods Pro 3", 189900],
    ["不要 iPhone 17 256GB Pro Max，改买 iPhone 17e 512GB", 729900],
  ] as const) {
    const result = lookupShoppingPrices(prompt);
    assert.equal(result.kind, "model", prompt);
    if (result.kind === "model") assert.deepEqual(result.prices.map(({ cents }) => cents), [expected]);
  }
});

test("earbuds without the included case do not receive the standard bundle price", () => {
  for (const prompt of ["AirPods Pro 3 不含充电盒多少钱", "AirPods Pro 3，不要充电盒", "AirPods Pro 3，不要 AirPods Pro 3 的充电盒", "AirPods Pro 3 单耳"]) {
    assert.equal(lookupShoppingPrices(prompt).kind, "missing", prompt);
  }
  assert.equal(lookupShoppingPrices("AirPods Pro 3").kind, "model");
});

test("rejected earbuds do not block quotes for a replacement", () => {
  const phone = lookupShoppingPrices("不要 AirPods Pro 3 单耳，改买 iPhone 17 512GB");
  assert.equal(phone.kind, "model");
  if (phone.kind === "model") assert.deepEqual(phone.prices.map(({ cents }) => cents), [879900]);
  const bundle = lookupShoppingPrices("不要 AirPods Pro 3 单耳，改买 AirPods Pro 3 标准版");
  assert.equal(bundle.kind, "model");
  if (bundle.kind === "model") assert.deepEqual(bundle.prices.map(({ cents }) => cents), [189900]);
});

test("rejecting a named configuration still allows the compatible version if no different purchase is requested", () => {
  const robot = lookupShoppingPrices("不要米家扫拖机器人5 Pro 自动排水版，要水箱版");
  assert.equal(robot.kind, "model");
  if (robot.kind === "model") assert.deepEqual(robot.prices.map(({ spec, cents }) => [spec, cents]), [["水箱版", 305900]]);
  const replacement = lookupShoppingPrices("不要米家扫拖机器人5 Pro 自动排水版，改买 AirPods Pro 3");
  assert.equal(replacement.kind, "model");
  if (replacement.kind === "model") assert.deepEqual(replacement.prices.map(({ item }) => item), ["AirPods Pro 3"]);
});

test("an explicitly rejected catalog configuration is never offered as a fallback", () => {
  for (const prompt of [
    "不要米家扫拖机器人5 Pro 自动排水版，也不要米家扫拖机器人5 Pro 水箱版",
    "不要米家扫拖机器人5 Pro 自动排水版，也不要水箱版",
    "米家扫拖机器人5 Pro 不要水箱版",
    "想买扫地机器人，不要水箱版",
    "我想买扫地机器人，不要水箱版的",
    "不要米家扫拖机器人5 Pro 自动排水版，想买石头 G20 水箱版",
  ]) assert.equal(lookupShoppingPrices(prompt).kind, "missing", prompt);
  const base = lookupShoppingPrices("不要米家扫拖机器人5 Pro 水箱版，改买米家扫拖机器人5 水箱版");
  assert.equal(base.kind, "model");
  if (base.kind === "model") assert.deepEqual(base.prices.map(({ spec, cents }) => [spec, cents]), [["水箱版", 244900]]);
  assert.equal(lookupShoppingPrices("不要石头 G20 水箱版的，想买米家扫拖机器人5 Pro 水箱版").kind, "model");
});

test("rejected features and dimensions exclude the corresponding options", () => {
  for (const [prompt, cents] of [
    ["Apple Watch SE 3 不要蜂窝版", 199900],
    ["Apple Watch SE 3，不要蜂窝网络版的", 199900],
    ["空气炸锅，不要5L", 44900],
    ["空气炸锅不要5升", 44900],
  ] as const) {
    const result = lookupShoppingPrices(prompt);
    assert.notEqual(result.kind, "missing", prompt);
    if (result.kind !== "missing") assert.deepEqual(result.prices.map((price) => price.cents), [cents], prompt);
  }
  assert.equal(lookupShoppingPrices("米家空气炸锅 N1 不要5L").kind, "missing");
});

test("comparison prompts can request different sizes for separately named models", () => {
  const result = lookupShoppingPrices("比较米家空气炸锅 N1 5L 和米家空气炸锅嫩烤版 6.5L");
  assert.equal(result.kind, "model");
  if (result.kind === "model") assert.deepEqual(result.prices.map(({ cents }) => cents), [19900, 44900]);
  const swapped = lookupShoppingPrices("比较米家空气炸锅 N1 6.5L 和米家空气炸锅嫩烤版 5L");
  assert.equal(swapped.kind, "missing");
});

test("a rejected comparison size applies to the model that precedes it", () => {
  const result = lookupShoppingPrices("米家空气炸锅嫩烤版不要5L 和米家空气炸锅N1 5L 对比");
  assert.equal(result.kind, "model");
  if (result.kind === "model") assert.deepEqual(result.prices.map(({ cents }) => cents), [19900, 44900]);
  assert.equal(lookupShoppingPrices("不要 iPhone 16 和 iPhone 17").kind, "missing");
});

test("apply an explicitly shared specification to every comparison model", () => {
  for (const prompt of ["iPhone 17 和 iPhone 16 都要128GB", "iPhone 17，iPhone 16，两款均为128GB"]) {
    const result = lookupShoppingPrices(prompt);
    assert.equal(result.kind, "model", prompt);
    if (result.kind === "model") assert.deepEqual(result.prices.map(({ item, spec }) => [item, spec]), [["iPhone 16", "128GB"]], prompt);
  }
});
