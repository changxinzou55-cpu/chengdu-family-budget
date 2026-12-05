import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { createApp } from "../src/server/app";
import { openDatabase } from "../src/server/database";
import { createTaobaoSearch } from "../src/server/taobao-search";
import { searchPublicShoppingPrices } from "../src/server/public-shopping-search";
import type { ShoppingPriceSearch } from "../src/shared/shopping-prices";
import { stripShoppingFinancialDetails } from "../src/shared/shopping-plan";
import { DEFAULT_ALLOCATIONS } from "../src/shared/domain";

type Environment = { baseUrl: string; database: Database.Database; server: Server; directory: string };
const environments: Environment[] = [];

async function environment(database?: Database.Database, searchPrices?: ShoppingPriceSearch, now?: () => Date): Promise<Environment> {
  const directory = await mkdtemp(path.join(os.tmpdir(), "chengdu-family-budget-"));
  const db = database ?? openDatabase(path.join(directory, "ledger.sqlite"));
  const server = createServer(createApp(db, searchPrices, now));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const result = { baseUrl: `http://127.0.0.1:${address.port}`, database: db, server, directory };
  environments.push(result);
  return result;
}

afterEach(async () => {
  for (const current of environments.splice(0)) {
    current.server.closeAllConnections();
    await new Promise<void>((resolve) => current.server.close(() => resolve()));
    current.database.close();
    await rm(current.directory, { recursive: true, force: true });
  }
});

function householdPayload(overrides: Record<string, unknown> = {}) {
  return { name: "周家", householdSize: 2, memberNames: ["我", "家人"], monthlyBudget: "5000", ...overrides };
}

async function jsonRequest(env: Environment, route: string, options: RequestInit = {}) {
  const response = await fetch(`${env.baseUrl}${route}`, options);
  const payload = response.status === 204 ? null : await response.json();
  return { response, payload };
}

async function createHousehold(env: Environment, overrides: Record<string, unknown> = {}) {
  const { response, payload } = await jsonRequest(env, "/api/households", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(householdPayload(overrides)),
  });
  assert.equal(response.status, 201, JSON.stringify(payload));
  return payload as { household: { id: string; name: string }; accessCode: string };
}

function auth(code: string, body?: unknown): RequestInit {
  return {
    headers: { Authorization: `Bearer ${code}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  };
}

const validExpense = (overrides: Record<string, unknown> = {}) => ({
  amount: "12.34", category: "groceries", memberName: "我", merchant: "菜市场", note: "", date: "2024-02-29", ...overrides,
});

test("automatic Taobao search sends only the product terms and returns sourced listing prices", async () => {
  const appSecret = "test-only-signing-key";
  let upstreamCalls = 0;
  const appSearch = createTaobaoSearch({
    TAOBAO_APP_KEY: "test-app", TAOBAO_APP_SECRET: appSecret, TAOBAO_ADZONE_ID: "1234567",
  }, async (url, init) => {
    upstreamCalls++;
    assert.equal(url, "https://eco.taobao.com/router/rest");
    assert.equal(init?.method, "POST");
    assert.equal(init?.redirect, "error");
    assert.ok(init?.body instanceof URLSearchParams);
    assert.deepEqual([...init.body.keys()].sort(), [
      "adzone_id", "app_key", "format", "method", "page_size", "q", "sign", "sign_method", "sort", "timestamp", "v",
    ]);
    assert.equal(init.body.get("method"), "taobao.tbk.dg.material.optional.upgrade");
    assert.match(init.body.get("sign") ?? "", /^[A-F0-9]{32}$/);
    assert.equal(init.body.get("q"), upstreamCalls === 1 ? "石头 G20" : "换气扇");
    if (upstreamCalls === 2) return Response.json({ error_response: { msg: "provider failure" } });

    const row = {
      item_id: "fixture-item",
      item_basic_info: { title: "石头 G20 扫地机器人", shop_title: "示例旗舰店" },
      price_promotion_info: { zk_final_price: "2599.90", final_promotion_price: "1999" },
      publish_info: { click_url: "//detail.tmall.com/item.htm?id=123" },
    };
    return Response.json({
      tbk_dg_material_optional_upgrade_response: {
        total_results: 4, result_list: { map_data: [row, row,
          { ...row, item_id: "bad-url", publish_info: { click_url: "https://detail.tmall.com.example.com/item.htm?id=123" } },
          { ...row, item_id: "missing-price", price_promotion_info: { reserve_price: "5999" } },
        ] },
      },
    });
  });
  assert.ok(appSearch);
  const env = await environment(undefined, appSearch);
  const route = "/api/shopping-prices";
  const anonymous = await jsonRequest(env, route, { ...auth("", { query: "石头 G20" }), method: "POST" });
  assert.equal(anonymous.response.status, 401);
  const { accessCode } = await createHousehold(env);
  const invalid = await jsonRequest(env, route, { ...auth(accessCode, { query: "预算 5000" }), method: "POST" });
  assert.equal(invalid.response.status, 400);
  assert.equal(upstreamCalls, 0);

  const request = { query: "我想买石头 G20，多少钱？月收入8000", income: 8000 };
  const found = await jsonRequest(env, route, { ...auth(accessCode, request), method: "POST" });
  assert.equal(found.response.status, 200);
  assert.equal(found.response.headers.get("Cache-Control"), "no-store");
  assert.equal(found.payload.status, "ok");
  assert.equal(found.payload.prices.length, 1);
  const [price] = found.payload.prices;
  assert.deepEqual(price, {
    item: "石头 G20 扫地机器人", spec: "商品折扣价 · 示例旗舰店", cents: 259990,
    source: "淘宝联盟 · 商品链接", url: "https://detail.tmall.com/item.htm?id=123", date: price.date,
  });
  assert.match(price.date, /^\d{4}-\d{2}-\d{2}$/);
  const unavailable = await jsonRequest(env, route, { ...auth(accessCode, { query: "换气扇" }), method: "POST" });
  assert.equal(unavailable.response.status, 502);
  assert.deepEqual(unavailable.payload, { status: "unavailable" });
  assert.equal(upstreamCalls, 2);
});

test("the online search preserves a product name beginning with a common shopping verb", async () => {
  const env = await environment(undefined, async (query) => {
    assert.equal(query, "计划本");
    return [];
  });
  const { accessCode } = await createHousehold(env);
  const route = "/api/shopping-prices";
  for (const input of ["我想买个计划本，月薪8000元", "计划本"]) {
    const query = stripShoppingFinancialDetails(input);
    assert.ok(!query.includes("8000"));
    const result = await jsonRequest(env, route, { ...auth(accessCode, { query }), method: "POST" });
    assert.equal(result.response.status, 200);
  }
});

test("the public catalog returns matching CNY prices without credentials", async () => {
  assert.equal(createTaobaoSearch({ TAOBAO_APP_KEY: "test-app" }), null);
  const publicSearch: ShoppingPriceSearch = (query) => searchPublicShoppingPrices(query, async (url, init) => {
    assert.equal(url, "https://mcp.yuantoutao.com/mcp");
    assert.ok(typeof init?.body === "string");
    assert.equal(new Headers(init?.headers).get("Authorization"), null);
    assert.deepEqual(JSON.parse(init.body), {
      jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name: "shelf_search", arguments: { query: "空气炸锅", platform: "tb", page_size: 20 } },
    });
    const match = {
      platform: "tb", title: "空气炸锅白色 5L", price_final: 19999,
      synced_at: "2026-12-03T18:02:00.000Z", detail_url: "https://yuantoutao.com/p/tb/fixture",
    };
    return Response.json({ result: { structuredContent: { items: [
      { ...match, title: "空气炸锅 15L", detail_url: "https://yuantoutao.com/p/tb/other-size" },
      { ...match, title: "喷油壶空气炸锅配件 5L", detail_url: "https://yuantoutao.com/p/tb/accessory" },
      { ...match, title: "冷冻薯条空气炸锅食材 5L桶", detail_url: "https://yuantoutao.com/p/tb/food" },
      { ...match, detail_url: "https://yuantoutao.com.example.com/p/tb/other-site" },
      { ...match, price_final: "19999", detail_url: "https://yuantoutao.com/p/tb/invalid-price" },
      match,
    ] } } });
  });
  const env = await environment(undefined, publicSearch);
  const { accessCode } = await createHousehold(env);
  const result = await jsonRequest(env, "/api/shopping-prices", {
    ...auth(accessCode, { query: "预算500元，空气炸锅5升，月薪8000元" }), method: "POST",
  });
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.payload, { status: "ok", prices: [
    { item: "空气炸锅白色 5L", spec: "淘宝 · 目录参考价", cents: 19999, source: "源头淘 · 商品详情",
      url: "https://yuantoutao.com/p/tb/fixture", date: "2026-12-04" },
  ] });
});

test("washing machine searches exclude cleaning supplies unless requested", async () => {
  const common = { platform: "tb", synced_at: "2026-12-03T18:02:00.000Z" };
  const fetchCatalog = async () => Response.json({ result: { structuredContent: { items: [
    { ...common, title: "洗衣机专用清洗清洁剂除菌养护液", price_final: 490,
      detail_url: "https://yuantoutao.com/p/tb/cleaner" },
    { ...common, title: "洗衣机清洗片滚筒波轮泡腾片", price_final: 1190,
      detail_url: "https://yuantoutao.com/p/tb/tablets" },
    { ...common, title: "洗衣机清洗剂", price_final: 790,
      detail_url: "https://yuantoutao.com/p/tb/requested-cleaner" },
    { ...common, title: "海尔 10 公斤滚筒洗衣机", price_final: 169900,
      detail_url: "https://yuantoutao.com/p/tb/machine" },
    { ...common, title: "10KG滚筒洗衣机洗衣液自动投放", price_final: 159900,
      detail_url: "https://yuantoutao.com/p/tb/auto-dispensing" },
    { ...common, title: "洗衣机专用低泡洗衣液家用", price_final: 2990,
      detail_url: "https://yuantoutao.com/p/tb/detergent" },
    { ...common, title: "滚筒洗衣机自动投放洗衣液补充装 2L", price_final: 3990,
      detail_url: "https://yuantoutao.com/p/tb/refill" },
    { ...common, title: "滚筒洗衣机洗衣液智能投放 500ml", price_final: 1990,
      detail_url: "https://yuantoutao.com/p/tb/detergent-by-volume" },
    { ...common, title: "10KG滚筒洗衣机洗衣液自动投放盒容量500ml", price_final: 179900,
      detail_url: "https://yuantoutao.com/p/tb/dispenser-volume" },
    { ...common, title: "滚筒洗衣机洗衣液盒500ml", price_final: 3980,
      detail_url: "https://yuantoutao.com/p/tb/replacement-drawer" },
    { ...common, title: "适用滚筒洗衣机10KG自动投放盒500ml", price_final: 5980,
      detail_url: "https://yuantoutao.com/p/tb/compatible-drawer" },
    { ...common, title: "适合海尔10KG滚筒洗衣机洗衣液盒", price_final: 6880,
      detail_url: "https://yuantoutao.com/p/tb/fits-washer-drawer" },
    { ...common, title: "10KG大容量滚筒洗衣机自动投放盒500ml", price_final: 189900,
      detail_url: "https://yuantoutao.com/p/tb/high-capacity-washer" },
  ] } } });
  const machines = await searchPublicShoppingPrices("洗衣机", fetchCatalog);
  assert.deepEqual(machines.map(({ cents }) => cents), [169900, 159900, 179900, 189900]);
  const cleaners = await searchPublicShoppingPrices("洗衣机清洗剂", fetchCatalog);
  assert.deepEqual(cleaners.map(({ cents }) => cents), [790]);
  const tablets = await searchPublicShoppingPrices("洗衣机清洗片", fetchCatalog);
  assert.deepEqual(tablets.map(({ cents }) => cents), [1190]);
  const refill = await searchPublicShoppingPrices("洗衣液补充装", fetchCatalog);
  assert.deepEqual(refill.map(({ cents }) => cents), [3990]);
  const drawer = await searchPublicShoppingPrices("洗衣机洗衣液盒", fetchCatalog);
  assert.deepEqual(drawer.map(({ cents }) => cents), [3980, 6880]);
});

test("washer dispenser listings distinguish appliance compatibility from app and audience descriptions", async () => {
  const common = { platform: "tb", synced_at: "2026-12-03T18:02:00.000Z" };
  const fetchCatalog = async () => Response.json({ result: { structuredContent: { items: [
    { ...common, title: "洗衣液盒，适配，海尔10KG滚筒洗衣机", price_final: 3980,
      detail_url: "https://yuantoutao.com/p/tb/comma-drawer" },
    { ...common, title: "适配米家APP 10KG大容量滚筒洗衣机自动投放盒容量500ml", price_final: 179900,
      detail_url: "https://yuantoutao.com/p/tb/smart-washer" },
    { ...common, title: "兼容米家APP，洗衣液盒，适用，10KG滚筒洗衣机", price_final: 4980,
      detail_url: "https://yuantoutao.com/p/tb/smart-drawer" },
    { ...common, title: "适合小户型，10KG滚筒洗衣机自动投放盒500ml", price_final: 169900,
      detail_url: "https://yuantoutao.com/p/tb/small-home-washer" },
    { ...common, title: "适合三口之家，10KG滚筒洗衣机自动投放盒", price_final: 189900,
      detail_url: "https://yuantoutao.com/p/tb/family-washer" },
    { ...common, title: "洗衣液盒，适配海尔，10KG滚筒洗衣机", price_final: 6980,
      detail_url: "https://yuantoutao.com/p/tb/comma-brand-drawer" },
    { ...common, title: "洗衣液盒，适用小户型，海尔10KG滚筒洗衣机", price_final: 5980,
      detail_url: "https://yuantoutao.com/p/tb/small-home-drawer" },
  ] } } });
  const machines = await searchPublicShoppingPrices("洗衣机", fetchCatalog);
  assert.deepEqual(machines.map(({ cents }) => cents), [179900, 169900, 189900]);
});

test("washer quotes allow a leading built-in dispenser description with liquid volume", async () => {
  const common = { platform: "tb", synced_at: "2026-12-03T18:02:00.000Z" };
  const fetchCatalog = async () => Response.json({ result: { structuredContent: { items: [
    { ...common, title: "500ml洗衣液自动投放盒，海尔10KG滚筒洗衣机", price_final: 6980,
      detail_url: "https://yuantoutao.com/p/tb/standalone-dispenser" },
    { ...common, title: "内置洗衣液自动投放盒500ml，海尔10KG滚筒洗衣机", price_final: 199900,
      detail_url: "https://yuantoutao.com/p/tb/washer-with-built-in-dispenser" },
    { ...common, title: "自带500ml洗衣液自动投放盒，海尔10KG滚筒洗衣机", price_final: 189900,
      detail_url: "https://yuantoutao.com/p/tb/washer-with-volume-first" },
    { ...common, title: "内置智能 0.5 升的洗衣液投放盒，10KG滚筒洗衣机", price_final: 179900,
      detail_url: "https://yuantoutao.com/p/tb/washer-with-volume-in-liters" },
  ] } } });
  const machines = await searchPublicShoppingPrices("洗衣机", fetchCatalog);
  assert.deepEqual(machines.map(({ cents }) => cents), [199900, 189900, 179900]);
});

test("creates, joins and hashes a household access code", async () => {
  const env = await environment();
  const created = await createHousehold(env);
  assert.match(created.accessCode, /^[A-Za-z0-9_-]{32}$/);
  const row = env.database.prepare("SELECT access_code_hash FROM households WHERE id = ?").get(created.household.id) as { access_code_hash: string };
  assert.match(row.access_code_hash, /^[a-f0-9]{64}$/);
  assert.notEqual(row.access_code_hash, created.accessCode);
  const joined = await jsonRequest(env, "/api/households/join", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessCode: created.accessCode }),
  });
  assert.equal(joined.response.status, 200);
  assert.equal(joined.payload.household.id, created.household.id);
  assert.equal("accessCode" in joined.payload, false);
  const invalid = await jsonRequest(env, "/api/households/join", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessCode: "wrong-code" }),
  });
  assert.equal(invalid.response.status, 401);
});

test("requires household authentication and validates all expense fields", async () => {
  const env = await environment();
  const created = await createHousehold(env);
  const missing = await jsonRequest(env, "/api/household");
  assert.equal(missing.response.status, 401);
  assert.equal(missing.response.headers.get("cache-control"), "no-store");
  assert.equal(missing.response.headers.get("x-frame-options"), "DENY");
  const dashboardHeaders = await jsonRequest(env, "/api/dashboard?month=2024-02", {
    headers: { Authorization: `Bearer ${created.accessCode}` },
  });
  assert.equal(dashboardHeaders.response.headers.get("cache-control"), "no-store");
  const invalidAmount = await jsonRequest(env, "/api/expenses", { ...auth(created.accessCode, validExpense({ amount: "0" })), method: "POST" });
  assert.equal(invalidAmount.response.status, 400);
  const invalidCategory = await jsonRequest(env, "/api/expenses", { ...auth(created.accessCode, validExpense({ category: "unknown" })), method: "POST" });
  assert.equal(invalidCategory.response.status, 400);
  const invalidMember = await jsonRequest(env, "/api/expenses", { ...auth(created.accessCode, validExpense({ memberName: "陌生人" })), method: "POST" });
  assert.equal(invalidMember.response.status, 400);
  const invalidDate = await jsonRequest(env, "/api/expenses", { ...auth(created.accessCode, validExpense({ date: "2023-02-29" })), method: "POST" });
  assert.equal(invalidDate.response.status, 400);
  const invalidFingerprint = await jsonRequest(env, "/api/expenses", { ...auth(created.accessCode, validExpense({ receiptFingerprint: "not-a-hash" })), method: "POST" });
  assert.equal(invalidFingerprint.response.status, 400);
  const invalidSettings = await jsonRequest(env, "/api/household", {
    ...auth(created.accessCode, { name: "周家", householdSize: 2, memberNames: ["我"], allocations: {}, basket: [] }), method: "PUT",
  });
  assert.equal(invalidSettings.response.status, 400);
  const invalidMonth = await jsonRequest(env, "/api/dashboard?month=2024-13", { headers: { Authorization: `Bearer ${created.accessCode}` } });
  assert.equal(invalidMonth.response.status, 400);
});

test("legacy household allocations are preserved and expanded categories can be saved and exported", async () => {
  const env = await environment();
  const { household, accessCode } = await createHousehold(env);
  const legacy = { groceries: 45, dining: 15, transport: 10, household: 10, utilities: 10, medical: 5, other: 5 };
  env.database.prepare("UPDATE households SET allocations_json = ? WHERE id = ?").run(JSON.stringify(legacy), household.id);

  const loaded = await jsonRequest(env, "/api/household", auth(accessCode));
  assert.equal(loaded.response.status, 200);
  const { allocations, ...settings } = loaded.payload.household;
  for (const [id, percentage] of Object.entries(legacy)) assert.equal(allocations[id], percentage);
  assert.equal(allocations.pets, 0);
  assert.equal(allocations.housekeeping, 0);
  const updated = await jsonRequest(env, "/api/household", {
    ...auth(accessCode, { ...settings, allocations: { ...allocations, groceries: 42, pets: 3 } }), method: "PUT",
  });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.payload.household.allocations.pets, 3);

  const expense = await jsonRequest(env, "/api/expenses", {
    ...auth(accessCode, validExpense({ amount: "80", category: "pets" })), method: "POST",
  });
  assert.equal(expense.response.status, 201);
  const dashboard = await jsonRequest(env, "/api/dashboard?month=2024-02", auth(accessCode));
  assert.equal(dashboard.payload.dashboard.categoryTotals.pets, 8000);
  assert.equal(dashboard.payload.dashboard.totalCents, 8000);
  const csv = await fetch(env.baseUrl + "/api/export.csv", auth(accessCode));
  assert.equal(csv.status, 200);
  assert.match(await csv.text(), /宠物开销/);
});

test("domestic services work across budgets and expense CRUD while existing categories retain their records", async () => {
  const env = await environment();
  const { household, accessCode } = await createHousehold(env);
  const legacyAllocations = Object.fromEntries(
    Object.entries(DEFAULT_ALLOCATIONS).filter(([id]) => id !== "housekeeping"),
  );
  env.database.prepare("UPDATE households SET allocations_json = ? WHERE id = ?")
    .run(JSON.stringify(legacyAllocations), household.id);
  for (const category of ["entertainment", "gifts"]) {
    const expense = await jsonRequest(env, "/api/expenses", {
      ...auth(accessCode, validExpense({ amount: "80", category })), method: "POST",
    });
    assert.equal(expense.response.status, 201);
  }

  const loaded = await jsonRequest(env, "/api/household", auth(accessCode));
  const settings = loaded.payload.household;
  assert.deepEqual(settings.allocations, { ...legacyAllocations, housekeeping: 0 });
  const fromOldPage = await jsonRequest(env, "/api/household", {
    ...auth(accessCode, { ...settings, allocations: legacyAllocations }), method: "PUT",
  });
  assert.equal(fromOldPage.response.status, 200);
  assert.equal(fromOldPage.payload.household.allocations.housekeeping, 0);
  const updatedBudget = await jsonRequest(env, "/api/household", {
    ...auth(accessCode, {
      ...settings,
      allocations: { ...settings.allocations, groceries: settings.allocations.groceries - 10, housekeeping: 10 },
    }), method: "PUT",
  });
  assert.equal(updatedBudget.response.status, 200);
  assert.equal(updatedBudget.payload.household.allocations.housekeeping, 10);

  const draft = validExpense({ amount: "6000", category: "housekeeping", merchant: "", note: "保姆工资" });
  const created = await jsonRequest(env, "/api/expenses", { ...auth(accessCode, draft), method: "POST" });
  assert.equal(created.response.status, 201);
  const edited = await jsonRequest(env, "/api/expenses/" + created.payload.expense.id, {
    ...auth(accessCode, { ...draft, amount: "6500" }), method: "PUT",
  });
  assert.equal(edited.response.status, 200);
  const listed = await jsonRequest(env, "/api/expenses?month=2024-02", auth(accessCode));
  assert.equal(listed.payload.expenses.length, 3);
  assert.equal(listed.payload.expenses.find(({ category }: { category: string }) =>
    category === "housekeeping").amountCents, 650000);
  const dashboard = await jsonRequest(env, "/api/dashboard?month=2024-02", auth(accessCode));
  assert.equal(dashboard.payload.dashboard.categoryTotals.housekeeping, 650000);
  assert.equal(dashboard.payload.dashboard.categoryTotals.entertainment, 8000);
  assert.equal(dashboard.payload.dashboard.categoryTotals.gifts, 8000);
  assert.equal(dashboard.payload.dashboard.totalCents, 666000);
  const csv = await fetch(env.baseUrl + "/api/export.csv", auth(accessCode));
  const text = await csv.text();
  for (const label of ["家政服务", "休闲娱乐", "人情礼金"]) assert.ok(text.includes(label));
});

test("an older settings page cannot erase an existing domestic-service budget", async () => {
  const env = await environment();
  const { accessCode } = await createHousehold(env);
  const loaded = await jsonRequest(env, "/api/household", auth(accessCode));
  const settings = loaded.payload.household;
  const oldAllocations = Object.fromEntries(
    Object.entries(settings.allocations).filter(([id]) => id !== "housekeeping"),
  );
  const currentAllocations = { ...settings.allocations, groceries: settings.allocations.groceries - 10, housekeeping: 10 };
  const updated = await jsonRequest(env, "/api/household", {
    ...auth(accessCode, { ...settings, allocations: currentAllocations }), method: "PUT",
  });
  assert.equal(updated.response.status, 200);

  const stale = await jsonRequest(env, "/api/household", {
    ...auth(accessCode, { ...settings, name: "旧页面改名", allocations: oldAllocations }), method: "PUT",
  });
  assert.equal(stale.response.status, 409);
  assert.match(stale.payload.error, /刷新/);
  const preserved = await jsonRequest(env, "/api/household", auth(accessCode));
  assert.equal(preserved.payload.household.name, settings.name);
  assert.deepEqual(preserved.payload.household.allocations, currentAllocations);

  const refreshed = await jsonRequest(env, "/api/household", {
    ...auth(accessCode, { ...preserved.payload.household, name: "刷新后改名" }), method: "PUT",
  });
  assert.equal(refreshed.response.status, 200);
  assert.deepEqual(refreshed.payload.household.allocations, currentAllocations);
  const cleared = await jsonRequest(env, "/api/household", {
    ...auth(accessCode, { ...refreshed.payload.household, allocations: settings.allocations }), method: "PUT",
  });
  assert.equal(cleared.response.status, 200);
  assert.equal(cleared.payload.household.allocations.housekeeping, 0);
});

test("monthly fixed expenses post once at the start of the next Chengdu month and count against its budget", async () => {
  let time = new Date("2026-12-31T15:59:59Z");
  const env = await environment(undefined, undefined, () => time);
  const { accessCode } = await createHousehold(env);
  const { accessCode: otherCode } = await createHousehold(env);
  const draft = { id: randomUUID(), name: "房租", amount: "2000", category: "housing", memberName: "我", dayOfMonth: 1, startMonth: "2027-01" };
  const create = (body: unknown, code = accessCode) => jsonRequest(env, "/api/recurring-expenses", { ...auth(code, body), method: "POST" });
  for (const bad of [{ dayOfMonth: 32 }, { amount: "10.001" }, { memberName: "陌生人" }, { startMonth: "2026-11" }]) {
    assert.equal((await create({ ...draft, ...bad })).response.status, 400);
  }
  const created = await create(draft);
  assert.equal(created.response.status, 201);
  assert.equal(created.payload.recurringExpense.nextDate, "2027-01-01");
  assert.equal((await create(draft)).response.status, 200);
  assert.equal((await create(draft, otherCode)).response.status, 409);
  const before = await jsonRequest(env, "/api/expenses?month=2027-01", auth(accessCode));
  assert.deepEqual(before.payload.expenses, []);
  assert.equal(before.payload.recurringExpenses.length, 1);

  time = new Date("2026-12-31T16:00:00Z");
  const [summary, posted] = await Promise.all([
    jsonRequest(env, "/api/dashboard?month=2027-01", auth(accessCode)),
    jsonRequest(env, "/api/expenses?month=2027-01", auth(accessCode)),
  ]);
  assert.equal(summary.payload.dashboard.expenseCount, 1);
  assert.equal(summary.payload.dashboard.categoryTotals.housing, 200000);
  assert.equal(summary.payload.dashboard.remainingCents, 300000);
  assert.equal(posted.payload.expenses.length, 1);
  const [expense] = posted.payload.expenses;
  assert.equal(expense.date, "2027-01-01");
  assert.equal(expense.isRecurring, true);
  assert.equal(posted.payload.recurringExpenses[0].nextDate, "2027-02-01");
  const unrelated = await jsonRequest(env, "/api/expenses?month=2027-01", auth(otherCode));
  assert.deepEqual(unrelated.payload, { expenses: [], recurringExpenses: [] });
  const forbiddenEdit = await jsonRequest(env, `/api/recurring-expenses/${draft.id}`, { ...auth(otherCode, draft), method: "PUT" });
  assert.equal(forbiddenEdit.response.status, 404);
  await jsonRequest(env, `/api/recurring-expenses/${draft.id}`, { ...auth(otherCode), method: "DELETE" });

  const deleted = await jsonRequest(env, `/api/expenses/${expense.id}`, { ...auth(accessCode), method: "DELETE" });
  assert.equal(deleted.response.status, 204);
  const reread = await jsonRequest(env, "/api/expenses?month=2027-01", auth(accessCode));
  assert.deepEqual(reread.payload.expenses, []);
  assert.equal(reread.payload.recurringExpenses[0].nextDate, "2027-02-01");

  time = new Date("2027-04-04T01:00:00Z");
  const exported = await fetch(env.baseUrl + "/api/export.csv", auth(accessCode));
  const csv = await exported.text();
  for (const date of ["2027-02-01", "2027-03-01", "2027-04-01"]) assert.match(csv, new RegExp(date));
  assert.doesNotMatch(csv, /2027-01-01/);
  assert.equal(csv.split("\r\n").length, 4);
});

test("fixed expenses catch up across unattended months and edits and stops preserve due records", async () => {
  let time = new Date("2028-01-29T01:00:00Z");
  const env = await environment(undefined, undefined, () => time);
  const { accessCode } = await createHousehold(env);
  const draft = { id: randomUUID(), name: "保姆工资", amount: "3000", category: "housekeeping", memberName: "家人", dayOfMonth: 31, startMonth: "2028-01" };
  const created = await jsonRequest(env, "/api/recurring-expenses", { ...auth(accessCode, draft), method: "POST" });
  assert.equal(created.response.status, 201);
  const loaded = await jsonRequest(env, "/api/household", auth(accessCode));
  const invalidMemberChange = await jsonRequest(env, "/api/household", {
    ...auth(accessCode, { ...loaded.payload.household, memberNames: ["我", "新成员"] }), method: "PUT",
  });
  assert.equal(invalidMemberChange.response.status, 409);
  assert.match(invalidMemberChange.payload.error, /固定支出/);

  time = new Date("2028-03-01T02:00:00Z");
  const url = `/api/recurring-expenses/${draft.id}`;
  const edited = await jsonRequest(env, url, { ...auth(accessCode, { ...draft, amount: "3500" }), method: "PUT" });
  assert.equal(edited.response.status, 200);
  assert.equal(edited.payload.recurringExpense.nextDate, "2028-03-31");

  time = new Date("2028-04-30T01:00:00Z");
  const stopped = await jsonRequest(env, url, { ...auth(accessCode), method: "DELETE" });
  assert.equal(stopped.response.status, 204);
  const retryStopped = await jsonRequest(env, "/api/recurring-expenses", {
    ...auth(accessCode, { ...draft, startMonth: "2028-04" }), method: "POST",
  });
  assert.equal(retryStopped.response.status, 409);

  time = new Date("2028-06-01T01:00:00Z");
  const exported = await fetch(env.baseUrl + "/api/export.csv", auth(accessCode));
  const csv = await exported.text();
  for (const [date, amount] of [["2028-01-31", "3000.00"], ["2028-02-29", "3000.00"], ["2028-03-31", "3500.00"], ["2028-04-30", "3500.00"]]) {
    assert.ok(csv.includes(`"${date}","${amount}","家政服务","家人","保姆工资"`));
  }
  assert.doesNotMatch(csv, /2028-05/);
  assert.equal(csv.split("\r\n").length, 5);
  const latest = await jsonRequest(env, "/api/expenses?month=2028-06", auth(accessCode));
  assert.deepEqual(latest.payload, { expenses: [], recurringExpenses: [] });
});

test("an existing database gains fixed expenses without changing older ledger entries", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "chengdu-family-migration-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filename = path.join(directory, "legacy.sqlite");
  const previous = openDatabase(filename);
  previous.exec(`DROP TABLE recurring_expenses;
    ALTER TABLE expenses DROP COLUMN is_recurring;
    INSERT INTO households VALUES ('legacy', '旧账本', 'old-hash', '["我"]', 1, 500000, '{}', '[]', '2024-02-29');
    INSERT INTO expenses (id, household_id, amount_cents, category, member_name, spent_on, created_at)
    VALUES ('old-expense', 'legacy', 1234, 'groceries', '我', '2024-02-29', '2024-02-29');`);
  previous.close();
  for (let opening = 0; opening < 2; opening += 1) {
    const current = openDatabase(filename);
    try {
      assert.deepEqual(current.prepare("SELECT id, amount_cents, is_recurring FROM expenses").all(),
        [{ id: "old-expense", amount_cents: 1234, is_recurring: 0 }]);
      assert.deepEqual(current.prepare("SELECT * FROM recurring_expenses").all(), []);
    } finally {
      current.close();
    }
  }
});

test("CRUD, duplicate receipt protection and dashboard totals stay household scoped", async () => {
  const env = await environment();
  const first = await createHousehold(env, { monthlyBudget: "1000" });
  const second = await createHousehold(env, { name: "隔壁家", householdSize: 1, memberNames: ["成员"] });
  const fingerprint = "a".repeat(64);
  const created = await jsonRequest(env, "/api/expenses", {
    ...auth(first.accessCode, validExpense({ receiptFingerprint: fingerprint })), method: "POST",
  });
  assert.equal(created.response.status, 201);
  const id = created.payload.expense.id as string;
  const duplicate = await jsonRequest(env, "/api/expenses", {
    ...auth(first.accessCode, validExpense({ receiptFingerprint: fingerprint })), method: "POST",
  });
  assert.equal(duplicate.response.status, 409);
  assert.equal(duplicate.payload.code, "DUPLICATE_RECEIPT");
  const otherHousehold = await jsonRequest(env, "/api/expenses", {
    ...auth(second.accessCode, validExpense({ memberName: "成员", receiptFingerprint: fingerprint })), method: "POST",
  });
  assert.equal(otherHousehold.response.status, 201);

  const isolated = await jsonRequest(env, "/api/expenses?month=2024-02", { headers: { Authorization: `Bearer ${second.accessCode}` } });
  assert.equal(isolated.payload.expenses.length, 1);
  assert.notEqual(isolated.payload.expenses[0].id, id);
  const forbiddenEdit = await jsonRequest(env, `/api/expenses/${id}`, {
    ...auth(second.accessCode, validExpense({ memberName: "成员" })), method: "PUT",
  });
  assert.equal(forbiddenEdit.response.status, 404);
  const forbiddenDelete = await jsonRequest(env, `/api/expenses/${id}`, { headers: { Authorization: `Bearer ${second.accessCode}` }, method: "DELETE" });
  assert.equal(forbiddenDelete.response.status, 404);

  const update = await jsonRequest(env, `/api/expenses/${id}`, {
    ...auth(first.accessCode, validExpense({ amount: "15.50", merchant: "更新后的商家", receiptFingerprint: fingerprint })), method: "PUT",
  });
  assert.equal(update.response.status, 200);
  const dashboard = await jsonRequest(env, "/api/dashboard?month=2024-02", { headers: { Authorization: `Bearer ${first.accessCode}` } });
  assert.equal(dashboard.payload.dashboard.totalCents, 1550);
  assert.equal(dashboard.payload.dashboard.remainingCents, 98_450);
  assert.equal(dashboard.payload.dashboard.categoryTotals.groceries, 1550);
  assert.equal(dashboard.payload.dashboard.memberTotals["我"], 1550);

  const deleted = await jsonRequest(env, `/api/expenses/${id}`, { headers: { Authorization: `Bearer ${first.accessCode}` }, method: "DELETE" });
  assert.equal(deleted.response.status, 204);
  const afterDelete = await jsonRequest(env, "/api/expenses", {
    ...auth(first.accessCode, validExpense({ receiptFingerprint: fingerprint })), method: "POST",
  });
  assert.equal(afterDelete.response.status, 201);
});

test("saves monthly budgets independently and uses the household default for untouched months", async () => {
  const env = await environment();
  const created = await createHousehold(env, { monthlyBudget: "1250" });
  const update = await jsonRequest(env, "/api/budgets/2024-03", {
    ...auth(created.accessCode, { amount: "1600.50" }), method: "PUT",
  });
  assert.equal(update.response.status, 200);
  const march = await jsonRequest(env, "/api/dashboard?month=2024-03", { headers: { Authorization: `Bearer ${created.accessCode}` } });
  const february = await jsonRequest(env, "/api/dashboard?month=2024-02", { headers: { Authorization: `Bearer ${created.accessCode}` } });
  assert.equal(march.payload.dashboard.budgetCents, 160_050);
  assert.equal(february.payload.dashboard.budgetCents, 125_000);
});

test("blocks renaming or removing members with expenses in any month but permits unused replacements", async () => {
  const env = await environment();
  const created = await createHousehold(env);
  const historicExpense = await jsonRequest(env, "/api/expenses", {
    ...auth(created.accessCode, validExpense({ date: "2023-12-15", memberName: "我" })), method: "POST",
  });
  assert.equal(historicExpense.response.status, 201);

  const current = await jsonRequest(env, "/api/household", { headers: { Authorization: `Bearer ${created.accessCode}` } });
  const unusedMemberRemoval = await jsonRequest(env, "/api/household", {
    ...auth(created.accessCode, { ...current.payload.household, memberNames: ["我", "新成员"] }), method: "PUT",
  });
  assert.equal(unusedMemberRemoval.response.status, 200);
  assert.deepEqual(unusedMemberRemoval.payload.household.memberNames, ["我", "新成员"]);

  const referencedMemberRemoval = await jsonRequest(env, "/api/household", {
    ...auth(created.accessCode, { ...unusedMemberRemoval.payload.household, householdSize: 1, memberNames: ["新成员"] }), method: "PUT",
  });
  assert.equal(referencedMemberRemoval.response.status, 409);
  assert.match(referencedMemberRemoval.payload.error, /重新分配/);

  const referencedMemberRename = await jsonRequest(env, "/api/household", {
    ...auth(created.accessCode, { ...unusedMemberRemoval.payload.household, memberNames: ["改名", "新成员"] }), method: "PUT",
  });
  assert.equal(referencedMemberRename.response.status, 409);
  assert.match(referencedMemberRename.payload.error, /重新分配/);

  const unchanged = await jsonRequest(env, "/api/household", { headers: { Authorization: `Bearer ${created.accessCode}` } });
  assert.deepEqual(unchanged.payload.household.memberNames, ["我", "新成员"]);
});

test("aggregates special member names as ordinary own properties", async () => {
  const env = await environment();
  const created = await createHousehold(env, { householdSize: 2, memberNames: ["__proto__", "constructor"] });
  for (const [memberName, amount] of [["__proto__", "12.50"], ["constructor", "7.25"]]) {
    const saved = await jsonRequest(env, "/api/expenses", {
      ...auth(created.accessCode, validExpense({ memberName, amount })), method: "POST",
    });
    assert.equal(saved.response.status, 201);
  }
  const dashboard = await jsonRequest(env, "/api/dashboard?month=2024-02", { headers: { Authorization: `Bearer ${created.accessCode}` } });
  const memberTotals = dashboard.payload.dashboard.memberTotals as Record<string, number>;
  assert.equal(Object.hasOwn(memberTotals, "__proto__"), true);
  assert.equal(Object.hasOwn(memberTotals, "constructor"), true);
  assert.equal(memberTotals["__proto__"], 1250);
  assert.equal(memberTotals.constructor, 725);
});

test("CSV export neutralizes spreadsheet formulas and omits access codes", async () => {
  const env = await environment();
  const created = await createHousehold(env);
  await jsonRequest(env, "/api/expenses", {
    ...auth(created.accessCode, validExpense({ merchant: "=HYPERLINK(\"https://example.invalid\")", note: "+SUM(1,1)" })), method: "POST",
  });
  const response = await fetch(`${env.baseUrl}/api/export.csv`, { headers: { Authorization: `Bearer ${created.accessCode}` } });
  assert.equal(response.status, 200);
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
  const csv = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
  assert.match(csv, /'=HYPERLINK/);
  assert.match(csv, /'\+SUM/);
  assert.equal(csv.includes(created.accessCode), false);
});

test("persists ledger data between database connections", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "chengdu-family-persist-"));
  const filename = path.join(directory, "ledger.sqlite");
  const firstDatabase = openDatabase(filename);
  const firstEnv = await environment(firstDatabase);
  const created = await createHousehold(firstEnv);
  const saved = await jsonRequest(firstEnv, "/api/expenses", {
    ...auth(created.accessCode, validExpense({ amount: "25.00" })), method: "POST",
  });
  assert.equal(saved.response.status, 201);
  firstEnv.server.closeAllConnections();
  await new Promise<void>((resolve) => firstEnv.server.close(() => resolve()));
  firstDatabase.close();
  environments.splice(environments.indexOf(firstEnv), 1);
  const secondDatabase = openDatabase(filename);
  const secondEnv = await environment(secondDatabase);
  const summary = await jsonRequest(secondEnv, "/api/dashboard?month=2024-02", { headers: { Authorization: `Bearer ${created.accessCode}` } });
  assert.equal(summary.payload.dashboard.totalCents, 2500);
  assert.equal(summary.payload.dashboard.expenseCount, 1);
  await rm(directory, { recursive: true, force: true });
  environments.splice(environments.indexOf(secondEnv), 1);
  secondEnv.server.closeAllConnections();
  await new Promise<void>((resolve) => secondEnv.server.close(() => resolve()));
  secondDatabase.close();
});

test("rate limits household creation and failed access attempts", async () => {
  const env = await environment();
  for (let index = 0; index < 5; index += 1) {
    const result = await jsonRequest(env, "/api/households", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(householdPayload({ name: `家庭${index}` })),
    });
    assert.equal(result.response.status, 201);
  }
  const limitedCreate = await jsonRequest(env, "/api/households", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(householdPayload()),
  });
  assert.equal(limitedCreate.response.status, 429);
  for (let index = 0; index < 15; index += 1) {
    const result = await jsonRequest(env, "/api/households/join", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessCode: "invalid" }),
    });
    assert.equal(result.response.status, 401);
  }
  const limitedAuth = await jsonRequest(env, "/api/households/join", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessCode: "invalid" }),
  });
  assert.equal(limitedAuth.response.status, 429);
});
