export const CATEGORIES = [
  { id: "groceries", label: "买菜食材", icon: "菜", description: "生鲜、粮油、乳制品" },
  { id: "dining", label: "餐饮外食", icon: "食", description: "下馆子、外卖、饮品" },
  { id: "transport", label: "交通出行", icon: "行", description: "公交、打车、养车" },
  { id: "housing", label: "房租房贷", icon: "住", description: "租金、房贷" },
  { id: "utilities", label: "水电通信", icon: "用", description: "水电燃气、话费、物业" },
  { id: "household", label: "日用家居", icon: "家", description: "生活用品、家具" },
  { id: "housekeeping", label: "家政服务", icon: "洁", description: "保姆、月嫂、钟点工、保洁" },
  { id: "clothing", label: "服饰鞋包", icon: "衣", description: "衣服、鞋子、箱包" },
  { id: "electronics", label: "数码家电", icon: "电", description: "手机、电脑、家用电器" },
  { id: "education", label: "学习教育", icon: "学", description: "学费、培训、书本文具" },
  { id: "childcare", label: "母婴育儿", icon: "育", description: "奶粉、纸尿裤、托育" },
  { id: "pets", label: "宠物开销", icon: "宠", description: "宠粮、用品、宠物医疗" },
  { id: "medical", label: "医疗健康", icon: "健", description: "看病、买药、体检" },
  { id: "insurance", label: "商业保险", icon: "保", description: "车险、寿险、健康险" },
  { id: "entertainment", label: "休闲娱乐", icon: "乐", description: "电影、游戏、健身、会员" },
  { id: "travel", label: "旅游度假", icon: "游", description: "酒店、景区、旅行团" },
  { id: "gifts", label: "人情礼金", icon: "礼", description: "红包、随礼、送礼" },
  { id: "other", label: "其他支出", icon: "余", description: "其余零星开销" },
] as const;

export type Category = (typeof CATEGORIES)[number]["id"];
export type CategoryTotals = Record<Category, number>;

export const CATEGORY_LABELS = Object.fromEntries(
  CATEGORIES.map(({ id, label }) => [id, label]),
) as Record<Category, string>;

export const CATEGORY_ICONS = Object.fromEntries(
  CATEGORIES.map(({ id, icon }) => [id, icon]),
) as Record<Category, string>;

export const DEFAULT_ALLOCATIONS: Record<Category, number> = {
  groceries: 30,
  dining: 10,
  transport: 8,
  housing: 10,
  utilities: 8,
  household: 8,
  housekeeping: 0,
  clothing: 2,
  electronics: 2,
  education: 2,
  childcare: 2,
  pets: 1,
  medical: 5,
  insurance: 3,
  entertainment: 2,
  travel: 2,
  gifts: 2,
  other: 3,
};

export const DEFAULT_BASKET = [
  { id: "rice", label: "大米", unit: "kg", quantityMilli: 200, priceCentsPerUnit: 596 },
  { id: "vegetables", label: "时令蔬菜", unit: "kg", quantityMilli: 400, priceCentsPerUnit: 720 },
  { id: "pork", label: "猪肉", unit: "kg", quantityMilli: 100, priceCentsPerUnit: 2257 },
  { id: "eggs", label: "鸡蛋", unit: "kg", quantityMilli: 50, priceCentsPerUnit: 1262 },
  { id: "oil", label: "菜籽油", unit: "L", quantityMilli: 25, priceCentsPerUnit: 1722 },
] as const;

export type BasketItem = {
  id: string;
  label: string;
  unit: "kg" | "L";
  quantityMilli: number;
  priceCentsPerUnit: number;
};

export type Household = {
  id: string;
  name: string;
  memberNames: string[];
  householdSize: number;
  defaultMonthlyBudgetCents: number;
  allocations: Record<Category, number>;
  basket: BasketItem[];
};

export type Expense = {
  id: string;
  amountCents: number;
  category: Category;
  memberName: string;
  merchant: string;
  note: string;
  date: string;
  receiptFingerprint: string | null;
  createdAt: string;
  isRecurring?: boolean;
};

export type RecurringExpense = {
  id: string;
  name: string;
  amountCents: number;
  category: Category;
  memberName: string;
  dayOfMonth: number;
  nextDate: string;
};

export type Dashboard = {
  month: string;
  totalCents: number;
  budgetCents: number;
  remainingCents: number;
  expenseCount: number;
  categoryTotals: CategoryTotals;
  memberTotals: Record<string, number>;
  recentExpenses: Expense[];
};

export function moneyToCents(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const input = String(value).trim();
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(input)) return null;
  const amount = Number(input);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) return null;
  const cents = Math.round(amount * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}

export function formatMoney(cents: number, options: { currency?: boolean } = {}): string {
  const formatted = new Intl.NumberFormat("zh-CN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
  return options.currency === false ? formatted : `¥${formatted}`;
}

export function createEmptyCategoryTotals(): CategoryTotals {
  return Object.fromEntries(CATEGORIES.map(({ id }) => [id, 0])) as CategoryTotals;
}

export function sumCents(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export function allocateBudget(
  budgetCents: number,
  percentages: Record<Category, number>,
): CategoryTotals {
  if (!Number.isSafeInteger(budgetCents) || budgetCents < 0) {
    throw new RangeError("Budget must be a non-negative integer number of cents");
  }
  const totalPercent = CATEGORIES.reduce((sum, { id }) => sum + percentages[id], 0);
  if (totalPercent !== 100) throw new RangeError("Category percentages must total 100");

  const shares = CATEGORIES.map(({ id }, index) => {
    const exact = (budgetCents * percentages[id]) / 100;
    return { id, cents: Math.floor(exact), remainder: exact - Math.floor(exact), index };
  });
  const remaining = budgetCents - shares.reduce((sum, share) => sum + share.cents, 0);
  const byRemainder = [...shares].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let index = 0; index < remaining; index += 1) byRemainder[index % byRemainder.length].cents += 1;
  return Object.fromEntries(shares.map(({ id, cents }) => [id, cents])) as CategoryTotals;
}

export function getMonthDayCount(month: string): number {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new RangeError("Month must be YYYY-MM");
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

export function nextCalendarMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return monthNumber === 12 ? `${year + 1}-01` : `${year}-${String(monthNumber + 1).padStart(2, "0")}`;
}

export function monthlyDueDate(month: string, dayOfMonth: number): string {
  return `${month}-${String(Math.min(dayOfMonth, getMonthDayCount(month))).padStart(2, "0")}`;
}

export function chinaDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function monthDayMetrics(month: string, today = chinaDate()): {
  daysInMonth: number;
  daysRemainingInclusive: number;
  period: "past" | "current" | "future";
  allowanceDays: number;
} {
  const daysInMonth = getMonthDayCount(month);
  const currentMonth = today.slice(0, 7);
  const period = month < currentMonth ? "past" : month > currentMonth ? "future" : "current";
  const daysRemainingInclusive = period === "current" ? daysInMonth - Number(today.slice(8, 10)) + 1 : 0;
  return {
    daysInMonth,
    daysRemainingInclusive,
    period,
    allowanceDays: period === "current" ? daysRemainingInclusive : daysInMonth,
  };
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1900 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function estimateBasket(items: readonly BasketItem[], days: number, people: number): {
  lines: Array<BasketItem & { monthlyCents: number }>;
  totalCents: number;
} {
  if (!Number.isInteger(days) || days < 1 || !Number.isInteger(people) || people < 1) {
    throw new RangeError("Days and household size must be positive integers");
  }
  const lines = items.map((item) => ({
    ...item,
    monthlyCents: Math.round((item.priceCentsPerUnit * item.quantityMilli * days * people) / 1000),
  }));
  return { lines, totalCents: sumCents(lines.map(({ monthlyCents }) => monthlyCents)) };
}
