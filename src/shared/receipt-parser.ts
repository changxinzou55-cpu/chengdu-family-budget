import { moneyToCents } from "./domain";

export type ReceiptAmountResult = {
  amountCents: number | null;
  status: "found" | "ambiguous" | "not-found";
  candidates: number[];
  matchedText: string | null;
};

const priorities: Array<{ label: RegExp; priority: number }> = [
  {
    label: /(?:实付(?:金额)?|应付(?:金额)?|实收|支付金额|付款金额|amount\s+due|grand\s+total|total\s+paid|paid\s+total)/i,
    priority: 0,
  },
  { label: /(?:合计|总计|订单总额|总金额|应收|total)/i, priority: 1 },
];

const amountPattern = /(?:[¥￥]\s*)?(\d{1,7}(?:[.,]\d{1,2})?)(?:\s*(?:元|CNY|RMB))?/i;
const excludedLine = /(?:找零|找赎|cash\s*(?:tendered|received)|change\s*due|现金支付|电话|手机号|phone|日期|时间)/i;

export function parseReceiptAmount(text: string): ReceiptAmountResult {
  const matches: Array<{ priority: number; cents: number; matchedText: string }> = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || (excludedLine.test(trimmed) && !priorities.some(({ label }) => label.test(trimmed)))) continue;
    for (const { label, priority } of priorities) {
      const labelMatch = label.exec(trimmed);
      if (!labelMatch) continue;
      const remainder = trimmed.slice(labelMatch.index + labelMatch[0].length);
      const amountMatch = amountPattern.exec(remainder);
      if (!amountMatch) continue;
      const cents = moneyToCents(amountMatch[1].replace(",", "."));
      if (cents === null) continue;
      matches.push({ priority, cents, matchedText: trimmed });
      break;
    }
  }
  if (matches.length === 0) return { amountCents: null, status: "not-found", candidates: [], matchedText: null };
  const bestPriority = Math.min(...matches.map(({ priority }) => priority));
  const best = matches.filter(({ priority }) => priority === bestPriority);
  const candidates = [...new Set(best.map(({ cents }) => cents))];
  if (candidates.length !== 1) return { amountCents: null, status: "ambiguous", candidates, matchedText: null };
  return {
    amountCents: candidates[0],
    status: "found",
    candidates,
    matchedText: best.find(({ cents }) => cents === candidates[0])?.matchedText ?? null,
  };
}
