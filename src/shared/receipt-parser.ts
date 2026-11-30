import { moneyToCents } from "./domain";

export type ReceiptAmountResult = {
  amountCents: number | null;
  status: "found" | "ambiguous" | "not-found";
  candidates: number[];
  matchedText: string | null;
};

type LabelDefinition = { pattern: RegExp; priority: number | null };
type LabelMatch = { start: number; end: number; priority: number | null };

const labelDefinitions: LabelDefinition[] = [
  { pattern: /(?:实付(?:金额)?|应付(?:金额)?|支付金额|付款金额)/i, priority: 0 },
  { pattern: /(?:amount\s+due|grand\s+total|total\s+paid|paid\s+total)/i, priority: 0 },
  { pattern: /(?:合计|总计|订单总额|总金额|应收)/i, priority: 1 },
  { pattern: /(?<![a-z])total(?![a-z])/i, priority: 1 },
  { pattern: /(?:商品|项目)合计|小计|\bsub\s*total\b/i, priority: null },
  { pattern: /(?:实收(?:金额)?|现金(?:收款|支付)?|找零|找赎|cash\s*(?:tendered|received)|change(?:\s+due)?)/i, priority: null },
  { pattern: /(?:商品数量|件数|数量)|\b(?:items?|count|qty|quantity)\b/i, priority: null },
  { pattern: /(?:日期|时间|电话|手机号|联系电话)|\b(?:date|time|phone)\b/i, priority: null },
];

const amountPattern = /^[\s:：=]*(?:[¥￥$]\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)(?![\d.,\x2f-])\s*(?:元|CNY|RMB)?(?!\s+\d)(?=$|[^\p{L}\p{N}])/iu;

function normalizeLabelSpacing(line: string): string {
  return line.replace(/(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/gu, "");
}

function findLabels(line: string): LabelMatch[] {
  const matches: LabelMatch[] = [];
  for (const { pattern, priority } of labelDefinitions) {
    const expression = new RegExp(pattern.source, `${pattern.flags}g`);
    for (const match of line.matchAll(expression)) {
      matches.push({ start: match.index, end: match.index + match[0].length, priority });
    }
  }
  matches.sort((left, right) => left.start - right.start || right.end - left.end || (left.priority ?? -1) - (right.priority ?? -1));
  return matches.filter((match, index) => !matches.slice(0, index).some((previous) => previous.start < match.end && previous.end > match.start));
}

export function parseReceiptAmount(text: string): ReceiptAmountResult {
  const matches: Array<{ priority: number; cents: number; matchedText: string }> = [];
  for (const originalLine of text.split(/\r?\n/)) {
    const line = normalizeLabelSpacing(originalLine.trim());
    if (!line) continue;
    const labels = findLabels(line);
    for (const [index, label] of labels.entries()) {
      if (label.priority === null) continue;
      const end = labels[index + 1]?.start ?? line.length;
      const amountMatch = amountPattern.exec(line.slice(label.end, end));
      if (!amountMatch) continue;
      const cents = moneyToCents(amountMatch[1].replaceAll(",", ""));
      if (cents === null) continue;
      matches.push({ priority: label.priority, cents, matchedText: originalLine.trim() });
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
