import { chinaDate } from "../shared/domain";
import type { ShoppingPrice } from "../shared/shopping-prices";

const endpoint = "https://mcp.yuantoutao.com/mcp";
const relatedProducts = /喷油壶|喷油瓶|杯垫|滤芯|保护壳|保护套|钢化膜|收纳包|硅油纸|烘焙纸|防尘罩|替换头|专用支架|遥控器|配件|食材|半成品|薯条|烤肠|鸡排|鸡块|牛肉丸/g;
const washerCleaner = /清洗剂|清洁剂|清洁粉|清洗片|泡腾片|除垢剂|养护液/;
const laundryDetergent = /洗衣液|洗衣凝珠/;
const automaticDispensing = /洗衣液\s*(?:(?:自动|智能|精准)\s*)?投放|投放\s*洗衣液/g;
const detergentPackaging = /补充装|补充包|替换装|袋装|瓶装|洗衣机专用/;
const packageSize = /\d+(?:\.\d+)?\s*(?:ml|毫升|升|l(?![a-z])|瓶|袋|盒)/i;
const dispenserCompartment = /(?:投放|储液|洗衣液)(?:盒|仓|槽)/;
const builtInDispenser =
  /(?:内置|配备|搭载|自带|带有?)\s*(?:(?:洗衣液|自动|智能|精准|\d+(?:\.\d+)?\s*(?:ml|毫升|l|升)(?![a-z])(?:\s*的)?)\s*)*$/;
const washerLoad = /(?<![\d.])\d+(?:\.\d+)?kg(?![a-z])[^,，;；。]{0,24}洗衣机|洗衣机\s*\d+(?:\.\d+)?kg(?![a-z])/;
const washerPart = /替换|更换|配件|拆机|单卖|洗衣机通用/;
// Commas can split a model description. A complete audience phrase ends at the comma.
const compatibilityTarget = /(?:适配|适用|适合|兼容)[^;；。!?！？]{0,40}?(洗衣机|app(?![a-z])|应用程序|小程序|(?:户型|之家|家庭|宿舍|租房|独居)\s*(?=,|$))/g;
const units: Readonly<Record<string, string>> = { 升: "l", 公斤: "kg", 千克: "kg", 英寸: "in", 寸: "in", 厘米: "cm" };

const record = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;

function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase()
    .replace(/(\d)\s*(升|公斤|千克|英寸|寸|厘米|ml|l|kg|cm|in)(?![a-z])/g, (_, digit: string, unit: string) => digit + (units[unit] ?? unit));
}

function productTerms(query: string) {
  return normalize(query).match(/[a-z0-9]+(?:[.-][a-z0-9]+)*|\p{Script=Han}+|[\p{L}\p{N}]+/gu)?.map((term) =>
    new RegExp((/^[a-z0-9]/.test(term) ? "(?<![a-z0-9.])" : "") +
      term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (/[a-z0-9]$/.test(term) ? "(?![a-z0-9])" : ""))) ?? [];
}

function detailUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.origin === "https://yuantoutao.com" && !url.username && !url.password &&
      /^\/p\/tb\/[a-z0-9_-]+\/?$/i.test(url.pathname) ? url.href : null;
  } catch {
    return null;
  }
}

function isLaundryDetergentListing(title: string): boolean {
  if (!laundryDetergent.test(title)) return false;
  if (detergentPackaging.test(title)) return true;
  return packageSize.test(title) || laundryDetergent.test(title.replace(automaticDispensing, ""));
}

function isWasherAccessory(title: string, query: string): boolean {
  if (washerCleaner.test(title)) return !washerCleaner.test(query);
  const dispenserIndex = title.search(dispenserCompartment);
  if (dispenserIndex !== -1) {
    if (detergentPackaging.test(title) && laundryDetergent.test(title)) return !laundryDetergent.test(query);
    if (dispenserCompartment.test(query)) return false;
    const beforeDispenser = title.slice(0, dispenserIndex);
    // When a title leads with a dispenser, a later washer spec can describe the model it fits.
    const describesWasher = washerLoad.test(beforeDispenser) ||
      (builtInDispenser.test(beforeDispenser) && washerLoad.test(title));
    return !describesWasher || washerPart.test(title) ||
      Array.from(title.matchAll(compatibilityTarget)).some((match) => match[1] === "洗衣机");
  }
  return isLaundryDetergentListing(title) && !laundryDetergent.test(query);
}

export async function searchPublicShoppingPrices(query: string, fetcher: typeof fetch = fetch): Promise<ShoppingPrice[]> {
  const terms = productTerms(query);
  if (!terms.length) return [];
  // The catalog handles short product names better than exact model and size queries.
  const names = normalize(query).match(/\p{Script=Han}+/gu);
  const catalogQuery = names?.length === 1 ? names[0] : query;
  const response = await fetcher(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name: "shelf_search", arguments: { query: catalogQuery, platform: "tb", page_size: 20 } },
    }),
    redirect: "error",
    signal: AbortSignal.timeout(8500),
  });
  if (!response.ok) throw new Error("Public price search was unavailable");
  const payload = record(await response.json());
  const result = record(payload?.result);
  const items = record(result?.structuredContent)?.items;
  if (!Array.isArray(items) || result?.isError || payload?.error) throw new Error("Public price search did not return a list");

  const prices = new Map<string, ShoppingPrice>();
  for (const value of items) {
    const row = record(value);
    if (row?.platform !== "tb") continue;
    const url = detailUrl(row.detail_url);
    const item = typeof row?.title === "string" ? row.title.trim() : "";
    const subtitle = typeof row?.subtitle === "string" ? row.subtitle.trim() : "";
    const cents = row?.price_final;
    const observed = typeof row?.synced_at === "string" ? Date.parse(row.synced_at) : NaN;
    if (!url || !item || typeof cents !== "number" || !Number.isSafeInteger(cents) ||
        cents <= 0 || cents > 100_000_000 || !Number.isFinite(observed)) continue;
    const listing = normalize(item + " " + subtitle);
    if (!terms.every((term) => term.test(listing)) ||
        (item.match(relatedProducts) ?? []).some((product) => !query.includes(product))) continue;
    if (query.includes("洗衣机") && isWasherAccessory(normalize(item), query)) continue;
    prices.set(url, {
      item: item.slice(0, 120), spec: "淘宝 · 目录参考价",
      cents, source: "源头淘 · 商品详情", url, date: chinaDate(new Date(observed)),
    });
    if (prices.size === 4) break;
  }
  return [...prices.values()];
}
