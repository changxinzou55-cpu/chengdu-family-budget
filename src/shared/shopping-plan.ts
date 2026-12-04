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

const financialField = /(?:我(?:们)?的?)?(?:预算|月到手收入|到手收入|每月收入|月收入|月薪|薪水|薪资|工资|收入|月支出|月开销|每月开销|日常开销|开销|已存|已攒|存款|预留)/;
const financialAmount = new RegExp(financialField.source +
  String.raw`(?:\s*(?:[:为是有约]|大概|大约|不超过|最多|不到|只有))*\s*(?:[¥￥]|rmb)?\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*(?:[k千万元]|块钱?)?\s*(?:元|块钱?)?\s*(?:/\s*(?:月|年)|左右|以内|以下|以上)?`, "gi");

export function stripShoppingFinancialDetails(prompt: string): string {
  return prompt.normalize("NFKC").trim()
    .replace(financialAmount, " ")
    .split(/[,。;!?、\n]+/)
    .filter((clause) => !financialField.test(clause) && clause.trim())
    .join(",").trim();
}

export function shoppingSearchTerms(prompt: string): string {
  return stripShoppingFinancialDetails(prompt)
    .replace(/^(?:请问\s*)/, "")
    .replace(/^(?:(?:我(?:们)?\s*)?(?:最近|现在)?\s*(?:想要?|准备|打算|计划)\s*(?:给家里\s*)?(?:添置|买|选|换|入手)|(?:我(?:们)?\s*)?(?:想要|买|入手|查一下)|我(?:们)?\s*想)\s*(?:一[个台部副把双款只盏张套件口]|个)?\s*/, "")
    .replace(/[,，。!?？\s]*(?:一般|通常|大概|大约)?\s*(?:要)?(?:多少钱|什么价(?:格)?|预算多少|贵不贵|怎么卖)(?:啊|呀|呢)?[。!?？\s]*$/, "")
    .replace(/[,，。!?？\s]+$/, "")
    .trim();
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
