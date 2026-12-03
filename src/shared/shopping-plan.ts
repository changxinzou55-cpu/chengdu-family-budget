import { moneyToCents } from "./domain";

export type ShoppingPlanFields = {
  item: string;
  price: string;
  income: string;
  spending: string;
  saved: string;
  reserve: string;
  deadline: string;
};

function nonNegativeMoney(value: string) {
  const clean = value.trim();
  return /^0+(?:\.0{1,2})?$/.test(clean) ? 0 : moneyToCents(clean);
}

export function taobaoSearchUrl(item: string): string | null {
  const query = item.trim();
  if (!query) return null;
  const url = new URL("https://s.taobao.com/search");
  url.searchParams.set("q", query);
  return url.href;
}

export function calculateShoppingPlan(fields: ShoppingPlanFields) {
  const item = fields.item.trim();
  const price = moneyToCents(fields.price);
  const income = moneyToCents(fields.income);
  const spending = nonNegativeMoney(fields.spending);
  const saved = nonNegativeMoney(fields.saved.trim() || "0");
  const reserve = nonNegativeMoney(fields.reserve.trim() || "0");
  const deadline = fields.deadline.trim();

  if (!item) return { error: "请填写想买的商品。" } as const;
  if (price === null || income === null) return { error: "到手价和月收入须大于 0，且最多保留两位小数。" } as const;
  if (spending === null || saved === null || reserve === null) return { error: "请输入有效的月开销、已攒金额和预留金额。没有月开销时可填 0。" } as const;
  if (deadline && !/^(?:[1-9]|[1-5]\d|60)$/.test(deadline)) return { error: "目标期限须为 1 至 60 个整月。" } as const;

  const remaining = Math.max(0, price - saved);
  const monthlyBalance = income - spending - reserve;
  const monthlyTransfer = Math.min(remaining, Math.max(0, monthlyBalance));
  const months = remaining === 0 ? 0 : monthlyTransfer > 0 ? Math.ceil(remaining / monthlyTransfer) : null;
  const requiredMonthly = remaining > 0 && deadline ? Math.ceil(remaining / Number(deadline)) : null;
  const spendingLimit = requiredMonthly === null ? null : income - reserve - requiredMonthly;
  const requiredCut = spendingLimit === null ? 0 : Math.max(0, spending - spendingLimit);

  return {
    plan: { item, price, saved, remaining, monthlyBalance, monthlyTransfer, months, requiredMonthly, spendingLimit, requiredCut },
  } as const;
}
