import { createHash, randomBytes, randomUUID } from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import type Database from "better-sqlite3";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  DEFAULT_ALLOCATIONS,
  createEmptyCategoryTotals,
  chinaDate,
  DEFAULT_BASKET,
  isValidDate,
  moneyToCents,
  nextCalendarMonth,
  type BasketItem,
  type Category,
  type Household,
} from "../shared/domain";
import { shoppingSearchTerms } from "../shared/shopping-plan";
import type { OnlinePriceResult, ShoppingPriceSearch } from "../shared/shopping-prices";
import { searchPublicShoppingPrices } from "./public-shopping-search";
import { createTaobaoSearch } from "./taobao-search";
import { prepareRecurringExpenses, recurringExpenseFromRow } from "./recurring-expenses";

type HouseholdRow = {
  id: string;
  name: string;
  access_code_hash: string;
  member_names_json: string;
  household_size: number;
  default_monthly_budget_cents: number;
  allocations_json: string;
  basket_json: string;
};

type HouseholdRequest = Request & { household?: HouseholdRow };

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

const categoryIds = new Set<string>(CATEGORIES.map(({ id }) => id));
const amountLimit = 1_000_000_00;

function textField(value: unknown, field: string, maxLength: number, optional = false): string {
  if (value === undefined && optional) return "";
  if (typeof value !== "string") throw new ApiError(400, `${field}格式不正确`);
  const cleaned = value.trim();
  if ((!optional && cleaned.length === 0) || cleaned.length > maxLength) {
    throw new ApiError(400, `${field}长度不正确`);
  }
  return cleaned;
}

function parseMonth(value: unknown): string {
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    throw new ApiError(400, "月份格式应为 YYYY-MM");
  }
  const year = Number(value.slice(0, 4));
  if (year < 1900 || year > 2100) throw new ApiError(400, "月份超出支持范围");
  return value;
}

function parseMembers(value: unknown, size: number): string[] {
  if (!Array.isArray(value) || value.length !== size || value.length < 1 || value.length > 20) {
    throw new ApiError(400, "成员人数与家庭人数必须一致（1–20人）");
  }
  const names = value.map((name, index) => textField(name, `成员${index + 1}`, 24));
  if (new Set(names).size !== names.length) throw new ApiError(400, "成员名称不能重复");
  return names;
}

function parseHouseholdSize(value: unknown): number {
  if (!Number.isInteger(value) || Number(value) < 1 || Number(value) > 20) {
    throw new ApiError(400, "家庭人数须为1至20的整数");
  }
  return Number(value);
}

function parseAllocations(value: unknown, current: Record<Category, number>): Record<Category, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiError(400, "分类比例格式不正确");
  if (!Object.hasOwn(value, "housekeeping") && current.housekeeping > 0) {
    throw new ApiError(409, "家政预算已更新，请刷新页面后重新保存家庭设置");
  }
  const input: Record<string, unknown> = { housekeeping: 0, ...value };
  const entries = CATEGORIES.map(({ id }) => {
    const percent = input[id];
    if (!Number.isInteger(percent) || Number(percent) < 0 || Number(percent) > 100) {
      throw new ApiError(400, "分类比例须为0至100的整数");
    }
    return [id, Number(percent)] as const;
  });
  if (Object.keys(input).length !== CATEGORIES.length || entries.reduce((sum, [, percent]) => sum + percent, 0) !== 100) {
    throw new ApiError(400, "分类比例合计必须为100%");
  }
  return Object.fromEntries(entries) as Record<Category, number>;
}

function parseBasket(value: unknown): BasketItem[] {
  if (!Array.isArray(value) || value.length !== DEFAULT_BASKET.length) throw new ApiError(400, "菜篮子项目不完整");
  const defaults = new Map<string, BasketItem>(DEFAULT_BASKET.map((item) => [item.id, { ...item }]));
  const seen = new Set<string>();
  return value.map((candidate) => {
    if (!candidate || typeof candidate !== "object") throw new ApiError(400, "菜篮子项目格式不正确");
    const item = candidate as Record<string, unknown>;
    if (typeof item.id !== "string" || !defaults.has(item.id) || seen.has(item.id)) throw new ApiError(400, "菜篮子项目无效");
    seen.add(item.id);
    const base = defaults.get(item.id)!;
    if (!Number.isInteger(item.quantityMilli) || Number(item.quantityMilli) < 0 || Number(item.quantityMilli) > 10_000) {
      throw new ApiError(400, "单日用量超出范围");
    }
    if (!Number.isInteger(item.priceCentsPerUnit) || Number(item.priceCentsPerUnit) < 0 || Number(item.priceCentsPerUnit) > 100_000_00) {
      throw new ApiError(400, "单价超出范围");
    }
    return { ...base, quantityMilli: Number(item.quantityMilli), priceCentsPerUnit: Number(item.priceCentsPerUnit) };
  });
}

function publicHousehold(row: HouseholdRow): Household {
  const savedAllocations = JSON.parse(row.allocations_json) as Partial<Record<Category, number>>;
  return {
    id: row.id,
    name: row.name,
    memberNames: JSON.parse(row.member_names_json) as string[],
    householdSize: row.household_size,
    defaultMonthlyBudgetCents: row.default_monthly_budget_cents,
    allocations: { ...createEmptyCategoryTotals(), ...savedAllocations },
    basket: JSON.parse(row.basket_json) as BasketItem[],
  };
}

function clientIp(request: Request): string {
  return request.socket.remoteAddress ?? "unknown";
}

function allowAttempt(buckets: Map<string, number[]>, key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const attempts = (buckets.get(key) ?? []).filter((timestamp) => now - timestamp < windowMs);
  if (attempts.length >= limit) {
    buckets.set(key, attempts);
    return false;
  }
  attempts.push(now);
  buckets.set(key, attempts);
  if (buckets.size > 5000) {
    for (const [bucket, times] of buckets) {
      if (!times.some((timestamp) => now - timestamp < windowMs)) buckets.delete(bucket);
    }
  }
  return true;
}

function failureResponse(request: Request, response: Response, buckets: Map<string, number[]>): void {
  const allowed = allowAttempt(buckets, `auth:${clientIp(request)}`, 15, 15 * 60 * 1000);
  if (!allowed) throw new ApiError(429, "尝试次数过多，请15分钟后再试", "RATE_LIMITED");
  response.status(401).json({ error: "家庭访问码无效或缺失", code: "UNAUTHORIZED" });
}

function requireHousehold(database: Database.Database, buckets: Map<string, number[]>) {
  return (request: Request, response: Response, next: NextFunction) => {
    try {
      const match = /^Bearer\s+([A-Za-z0-9_-]{32})$/.exec(request.get("authorization") ?? "");
      if (!match) return failureResponse(request, response, buckets);
      const codeHash = createHash("sha256").update(match[1]).digest("hex");
      const household = database.prepare("SELECT * FROM households WHERE access_code_hash = ?").get(codeHash) as HouseholdRow | undefined;
      if (!household) return failureResponse(request, response, buckets);
      (request as HouseholdRequest).household = household;
      next();
    } catch (error) {
      next(error);
    }
  };
}

function expenseFromRow(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    amountCents: row.amount_cents as number,
    category: row.category as Category,
    memberName: row.member_name as string,
    merchant: row.merchant as string,
    note: row.note as string,
    date: row.spent_on as string,
    receiptFingerprint: (row.receipt_fingerprint as string | null) ?? null,
    createdAt: row.created_at as string,
    ...(row.is_recurring === 1 ? { isRecurring: true } : {}),
  };
}

function monthBounds(month: string): { start: string; end: string } {
  return { start: `${month}-01`, end: `${nextCalendarMonth(month)}-01` };
}

function parseExpenseFields(value: unknown, household: Household) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiError(400, "支出数据格式不正确");
  const input = value as Record<string, unknown>;
  const amountCents = moneyToCents(input.amount);
  if (amountCents === null || amountCents > amountLimit) throw new ApiError(400, "金额须大于0且不超过1,000,000元");
  if (typeof input.category !== "string" || !categoryIds.has(input.category)) throw new ApiError(400, "请选择有效的支出分类");
  const memberName = textField(input.memberName, "成员", 24);
  if (!household.memberNames.includes(memberName)) throw new ApiError(400, "成员不属于当前家庭");
  return { input, amountCents, category: input.category as Category, memberName };
}

function parseRecurringExpense(value: unknown, household: Household) {
  const { input, amountCents, category, memberName } = parseExpenseFields(value, household);
  const name = textField(input.name, "固定支出名称", 60);
  const dayOfMonth = input.dayOfMonth;
  if (typeof dayOfMonth !== "number" || !Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
    throw new ApiError(400, "每月记账日须为 1 至 31 的整数");
  }
  return { input, name, amountCents, category, memberName, dayOfMonth };
}

function parseExpense(value: unknown, household: Household, existing?: Record<string, unknown>) {
  const { input, amountCents, category, memberName } = parseExpenseFields(value, household);
  const date = textField(input.date, "日期", 10);
  if (!isValidDate(date)) throw new ApiError(400, "日期无效");
  const merchant = textField(input.merchant, "商家", 120, true);
  const note = textField(input.note, "备注", 240, true);
  const rawFingerprint = input.receiptFingerprint;
  let receiptFingerprint: string | null = null;
  if (rawFingerprint === undefined && existing) receiptFingerprint = (existing.receipt_fingerprint as string | null) ?? null;
  else if (rawFingerprint !== undefined && rawFingerprint !== null) {
    if (typeof rawFingerprint !== "string" || !/^[a-f0-9]{64}$/.test(rawFingerprint)) throw new ApiError(400, "票据指纹无效");
    receiptFingerprint = rawFingerprint;
  }
  return { amountCents, category, memberName, merchant, note, date, receiptFingerprint };
}

function csvCell(value: unknown): string {
  let text = String(value ?? "");
  if (/^\s*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function createApp(
  database: Database.Database,
  searchPrices: ShoppingPriceSearch = createTaobaoSearch(process.env) ?? searchPublicShoppingPrices,
  now = () => new Date(),
) {
  const app = express();
  const recurring = prepareRecurringExpenses(database);
  const rateBuckets = new Map<string, number[]>();
  const shoppingRateBuckets = new Map<string, number[]>();
  app.disable("x-powered-by");
  if (process.env.TRUST_PROXY) app.set("trust proxy", process.env.TRUST_PROXY === "true" ? true : process.env.TRUST_PROXY);
  const requireHttps = process.env.REQUIRE_HTTPS === "true";
  app.use((_, response, next) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    response.setHeader("Permissions-Policy", "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()");
    response.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; worker-src 'self' blob:; child-src 'self' blob:; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    );
    if (requireHttps) response.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
    next();
  });
  app.use((request, response, next) => {
    if (requireHttps && !request.secure && request.get("x-forwarded-proto") !== "https" && request.path !== "/api/health") {
      response.redirect(301, "https://" + request.get("host") + request.originalUrl);
      return;
    }
    next();
  });
  app.use("/api", (request, response, next) => {
    if (!allowAttempt(rateBuckets, "api:" + clientIp(request), 1000, 15 * 60 * 1000)) {
      response.status(429).json({ error: "请求过于频繁，请稍后再试", code: "RATE_LIMITED" });
      return;
    }
    next();
  });
  app.use("/api", (_, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(express.json({ limit: "32kb", strict: true }));

  app.get("/api/health", (_, response) => response.json({ ok: true }));

  app.post("/api/households", (request, response, next) => {
    try {
      if (!allowAttempt(rateBuckets, `create:${clientIp(request)}`, 5, 60 * 60 * 1000)) {
        throw new ApiError(429, "创建次数过多，请稍后再试", "RATE_LIMITED");
      }
      const input = request.body as Record<string, unknown>;
      const name = textField(input?.name, "家庭名称", 40);
      const householdSize = parseHouseholdSize(input?.householdSize);
      const memberNames = parseMembers(input?.memberNames, householdSize);
      const defaultMonthlyBudgetCents = moneyToCents(input?.monthlyBudget);
      if (defaultMonthlyBudgetCents === null || defaultMonthlyBudgetCents > amountLimit) {
        throw new ApiError(400, "月预算须大于0且不超过1,000,000元");
      }
      const id = randomUUID();
      const accessCode = randomBytes(24).toString("base64url");
      const allocations = { ...DEFAULT_ALLOCATIONS };
      const basket = DEFAULT_BASKET.map((item) => ({ ...item }));
      const createdAt = new Date().toISOString();
      const monthParts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit" }).formatToParts(new Date());
      const monthValues = Object.fromEntries(monthParts.map(({ type, value }) => [type, value]));
      const month = `${monthValues.year}-${monthValues.month}`;
      const transaction = database.transaction(() => {
        database.prepare(`INSERT INTO households
          (id, name, access_code_hash, member_names_json, household_size, default_monthly_budget_cents, allocations_json, basket_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(id, name, createHash("sha256").update(accessCode).digest("hex"), JSON.stringify(memberNames), householdSize,
            defaultMonthlyBudgetCents, JSON.stringify(allocations), JSON.stringify(basket), createdAt);
        database.prepare("INSERT INTO monthly_budgets (household_id, month, amount_cents, updated_at) VALUES (?, ?, ?, ?)")
          .run(id, month, defaultMonthlyBudgetCents, createdAt);
      });
      transaction();
      const row = database.prepare("SELECT * FROM households WHERE id = ?").get(id) as HouseholdRow;
      response.status(201).json({ household: publicHousehold(row), accessCode });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/households/join", (request, response, next) => {
    try {
      const code = typeof request.body?.accessCode === "string" ? request.body.accessCode.trim() : "";
      const match = /^[A-Za-z0-9_-]{32}$/.test(code) ? code : "";
      const row = match
        ? database.prepare("SELECT * FROM households WHERE access_code_hash = ?").get(createHash("sha256").update(match).digest("hex")) as HouseholdRow | undefined
        : undefined;
      if (!row) return failureResponse(request, response, rateBuckets);
      response.json({ household: publicHousehold(row) });
    } catch (error) {
      next(error);
    }
  });

  app.use("/api", requireHousehold(database, rateBuckets));

  app.post("/api/shopping-prices", async (request, response: Response<OnlinePriceResult>) => {
    const prompt = textField(request.body?.query, "商品名称", 180);
    const query = shoppingSearchTerms(prompt);
    if (!query) throw new ApiError(400, "请输入需要查询的商品名称");
    const household = (request as HouseholdRequest).household!;
    if (!allowAttempt(shoppingRateBuckets, household.id, 12, 60_000) ||
        !allowAttempt(shoppingRateBuckets, "all", 24, 60_000)) {
      throw new ApiError(429, "查价太频繁，请稍后再试", "RATE_LIMITED");
    }
    try {
      response.json({ status: "ok", prices: await searchPrices(query) });
    } catch {
      response.status(502).json({ status: "unavailable" });
    }
  });

  app.get("/api/household", (request, response, next) => {
    try {
      response.json({ household: publicHousehold((request as HouseholdRequest).household!) });
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/household", (request, response, next) => {
    try {
      const household = publicHousehold((request as HouseholdRequest).household!);
      const input = request.body as Record<string, unknown>;
      const name = textField(input?.name, "家庭名称", 40);
      const householdSize = parseHouseholdSize(input?.householdSize);
      const memberNames = parseMembers(input?.memberNames, householdSize);
      const allocations = parseAllocations(input?.allocations, household.allocations);
      const basket = parseBasket(input?.basket);
      const updateHousehold = database.transaction(() => {
        const referencedMembers = database.prepare("SELECT DISTINCT member_name FROM expenses WHERE household_id = ?")
          .all(household.id) as Array<{ member_name: string }>;
        const removedMembers = [...new Set(referencedMembers.map(({ member_name }) => member_name))]
          .filter((memberName) => !memberNames.includes(memberName));
        if (removedMembers.length > 0) {
          throw new ApiError(409, `请先将已有支出记录重新分配，再删除或重命名成员：${removedMembers.join("、")}`);
        }
        const affectedPlans = recurring.list.all(household.id).filter(({ member_name }) => !memberNames.includes(member_name));
        if (affectedPlans.length > 0) {
          throw new ApiError(409, "请先在支出明细中调整固定支出的成员，再删除或重命名成员");
        }
        database.prepare(`UPDATE households SET name = ?, member_names_json = ?, household_size = ?, allocations_json = ?, basket_json = ? WHERE id = ?`)
          .run(name, JSON.stringify(memberNames), householdSize, JSON.stringify(allocations), JSON.stringify(basket), household.id);
        return database.prepare("SELECT * FROM households WHERE id = ?").get(household.id) as HouseholdRow;
      });
      const row = updateHousehold.immediate();
      response.json({ household: publicHousehold(row) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/household/rotate-code", (request, response, next) => {
    try {
      const household = (request as HouseholdRequest).household!;
      const accessCode = randomBytes(24).toString("base64url");
      database.prepare("UPDATE households SET access_code_hash = ? WHERE id = ?")
        .run(createHash("sha256").update(accessCode).digest("hex"), household.id);
      response.json({ accessCode });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/expenses", (request, response, next) => {
    try {
      const month = parseMonth(request.query.month);
      const household = (request as HouseholdRequest).household!;
      const { start, end } = monthBounds(month);
      recurring.sync(household.id, now());
      const rows = database.prepare(`SELECT * FROM expenses WHERE household_id = ? AND spent_on >= ? AND spent_on < ?
        ORDER BY spent_on DESC, created_at DESC`).all(household.id, start, end) as Record<string, unknown>[];
      response.json({
        expenses: rows.map(expenseFromRow),
        recurringExpenses: recurring.list.all(household.id).map(recurringExpenseFromRow),
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/dashboard", (request, response, next) => {
    try {
      const month = parseMonth(request.query.month);
      const household = (request as HouseholdRequest).household!;
      const { start, end } = monthBounds(month);
      recurring.sync(household.id, now());
      const expenses = database.prepare(`SELECT * FROM expenses WHERE household_id = ? AND spent_on >= ? AND spent_on < ?
        ORDER BY spent_on DESC, created_at DESC`).all(household.id, start, end) as Record<string, unknown>[];
      const totalCents = expenses.reduce((sum, row) => sum + (row.amount_cents as number), 0);
      const categoryTotals = createEmptyCategoryTotals();
      const memberTotals = new Map<string, number>();
      for (const row of expenses) {
        const category = row.category as Category;
        const member = row.member_name as string;
        categoryTotals[category] += row.amount_cents as number;
        memberTotals.set(member, (memberTotals.get(member) ?? 0) + (row.amount_cents as number));
      }
      const savedBudget = database.prepare("SELECT amount_cents FROM monthly_budgets WHERE household_id = ? AND month = ?")
        .get(household.id, month) as { amount_cents: number } | undefined;
      const budgetCents = savedBudget?.amount_cents ?? household.default_monthly_budget_cents;
      response.json({
        dashboard: {
          month,
          totalCents,
          budgetCents,
          remainingCents: budgetCents - totalCents,
          expenseCount: expenses.length,
          categoryTotals,
          memberTotals: Object.fromEntries(memberTotals),
          recentExpenses: expenses.slice(0, 8).map(expenseFromRow),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/recurring-expenses", (request, response) => {
    const household = publicHousehold((request as HouseholdRequest).household!);
    const { input, name, amountCents, category, memberName, dayOfMonth } = parseRecurringExpense(request.body, household);
    const id = input.id;
    if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)) {
      throw new ApiError(400, "固定支出编号无效");
    }
    const startMonth = parseMonth(input.startMonth);
    const time = now();
    const { plan, created } = database.transaction(() => {
      const existing = recurring.find.get(household.id, id);
      if (existing) {
        recurring.sync(household.id, time);
        return { plan: recurring.find.get(household.id, id)!, created: false };
      }
      if (startMonth < chinaDate(time).slice(0, 7)) throw new ApiError(400, "首次记账月份不能早于本月");
      const insertion = database.prepare(`INSERT INTO recurring_expenses
        (id, household_id, name, amount_cents, category, member_name, day_of_month, next_month)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`)
        .run(id, household.id, name, amountCents, category, memberName, dayOfMonth, startMonth);
      if (!insertion.changes) throw new ApiError(409, "无法新增此项，请取消后重新添加");
      recurring.sync(household.id, time);
      return { plan: recurring.find.get(household.id, id)!, created: true };
    }).immediate();
    response.status(created ? 201 : 200).json({ recurringExpense: recurringExpenseFromRow(plan) });
  });

  app.put("/api/recurring-expenses/:id", (request, response) => {
    const household = publicHousehold((request as HouseholdRequest).household!);
    const { name, amountCents, category, memberName, dayOfMonth } = parseRecurringExpense(request.body, household);
    const { id } = request.params;
    const time = now();
    const plan = database.transaction(() => {
      if (!recurring.find.get(household.id, id)) throw new ApiError(404, "固定支出不存在或已停止");
      recurring.sync(household.id, time);
      database.prepare(`UPDATE recurring_expenses SET name = ?, amount_cents = ?, category = ?, member_name = ?, day_of_month = ?
        WHERE household_id = ? AND id = ?`).run(name, amountCents, category, memberName, dayOfMonth, household.id, id);
      recurring.sync(household.id, time);
      return recurring.find.get(household.id, id)!;
    }).immediate();
    response.json({ recurringExpense: recurringExpenseFromRow(plan) });
  });

  app.delete("/api/recurring-expenses/:id", (request, response) => {
    const household = (request as HouseholdRequest).household!;
    database.transaction(() => {
      if (!recurring.find.get(household.id, request.params.id)) return;
      recurring.sync(household.id, now());
      database.prepare("UPDATE recurring_expenses SET stopped = 1 WHERE household_id = ? AND id = ?")
        .run(household.id, request.params.id);
    }).immediate();
    response.status(204).end();
  });

  app.put("/api/budgets/:month", (request, response, next) => {
    try {
      const month = parseMonth(request.params.month);
      const amountCents = moneyToCents(request.body?.amount);
      if (amountCents === null || amountCents > amountLimit) throw new ApiError(400, "月预算须大于0且不超过1,000,000元");
      const household = (request as HouseholdRequest).household!;
      database.prepare(`INSERT INTO monthly_budgets (household_id, month, amount_cents, updated_at) VALUES (?, ?, ?, ?)
        ON CONFLICT(household_id, month) DO UPDATE SET amount_cents = excluded.amount_cents, updated_at = excluded.updated_at`)
        .run(household.id, month, amountCents, new Date().toISOString());
      response.json({ month, budgetCents: amountCents });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/expenses", (request, response, next) => {
    try {
      const household = publicHousehold((request as HouseholdRequest).household!);
      const expense = parseExpense(request.body, household);
      if (expense.receiptFingerprint) {
        const duplicate = database.prepare("SELECT id FROM expenses WHERE household_id = ? AND receipt_fingerprint = ?")
          .get(household.id, expense.receiptFingerprint);
        if (duplicate) throw new ApiError(409, "这张小票已经记过账，请检查已有记录", "DUPLICATE_RECEIPT");
      }
      const id = randomUUID();
      const createdAt = new Date().toISOString();
      try {
        database.prepare(`INSERT INTO expenses
          (id, household_id, amount_cents, category, member_name, merchant, note, spent_on, receipt_fingerprint, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(id, household.id, expense.amountCents, expense.category, expense.memberName, expense.merchant, expense.note,
            expense.date, expense.receiptFingerprint, createdAt);
      } catch (error) {
        if (error instanceof Error && error.message.includes("expenses.household_id, expenses.receipt_fingerprint")) {
          throw new ApiError(409, "这张小票已经记过账，请检查已有记录", "DUPLICATE_RECEIPT");
        }
        throw error;
      }
      response.status(201).json({ expense: { id, ...expense, createdAt } });
    } catch (error) {
      next(error);
    }
  });

  app.put("/api/expenses/:id", (request, response, next) => {
    try {
      const household = publicHousehold((request as HouseholdRequest).household!);
      const existing = database.prepare("SELECT * FROM expenses WHERE id = ? AND household_id = ?")
        .get(request.params.id, household.id) as Record<string, unknown> | undefined;
      if (!existing) throw new ApiError(404, "找不到这条支出");
      const expense = parseExpense(request.body, household, existing);
      if (expense.receiptFingerprint) {
        const duplicate = database.prepare("SELECT id FROM expenses WHERE household_id = ? AND receipt_fingerprint = ? AND id <> ?")
          .get(household.id, expense.receiptFingerprint, existing.id);
        if (duplicate) throw new ApiError(409, "这张小票已经记过账，请检查已有记录", "DUPLICATE_RECEIPT");
      }
      database.prepare(`UPDATE expenses SET amount_cents = ?, category = ?, member_name = ?, merchant = ?, note = ?, spent_on = ?, receipt_fingerprint = ?
        WHERE id = ? AND household_id = ?`)
        .run(expense.amountCents, expense.category, expense.memberName, expense.merchant, expense.note, expense.date,
          expense.receiptFingerprint, existing.id, household.id);
      response.json({ expense: { id: existing.id as string, ...expense, createdAt: existing.created_at as string } });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/expenses/:id", (request, response, next) => {
    try {
      const result = database.prepare("DELETE FROM expenses WHERE id = ? AND household_id = ?")
        .run(request.params.id, (request as HouseholdRequest).household!.id);
      if (result.changes === 0) throw new ApiError(404, "找不到这条支出");
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/export.csv", (request, response, next) => {
    try {
      const household = (request as HouseholdRequest).household!;
      recurring.sync(household.id, now());
      const rows = database.prepare("SELECT * FROM expenses WHERE household_id = ? ORDER BY spent_on DESC, created_at DESC")
        .all(household.id) as Record<string, unknown>[];
      const headings = ["日期", "金额（元）", "分类", "成员", "商家", "备注"];
      const data = rows.map((row) => [
        row.spent_on,
        ((row.amount_cents as number) / 100).toFixed(2),
        CATEGORY_LABELS[row.category as Category],
        row.member_name,
        row.merchant,
        row.note,
      ]);
      const csv = `\uFEFF${[headings, ...data].map((line) => line.map(csvCell).join(",")).join("\r\n")}`;
      response.setHeader("Content-Type", "text/csv; charset=utf-8");
      response.setHeader("Content-Disposition", "attachment; filename*=UTF-8''rongcheng-family-ledger.csv");
      response.send(csv);
    } catch (error) {
      next(error);
    }
  });

  app.use("/api", (_, response) => response.status(404).json({ error: "接口不存在" }));
  app.use((error: unknown, _request: Request, response: Response, next: NextFunction) => {
    void next;
    if (error instanceof ApiError) {
      response.status(error.status).json({ error: error.message, ...(error.code ? { code: error.code } : {}) });
      return;
    }
    if (error instanceof SyntaxError) {
      response.status(400).json({ error: "请求内容无法解析" });
      return;
    }
    if (error && typeof error === "object" && "type" in error && error.type === "entity.too.large") {
      response.status(413).json({ error: "请求内容过大" });
      return;
    }
    response.status(500).json({ error: "服务器暂时无法处理请求" });
  });
  return app;
}
