import { createHmac } from "node:crypto";
import { moneyToCents } from "../shared/domain";
import type { ShoppingPrice } from "../shared/shopping-prices";

const endpoint = "https://eco.taobao.com/router/rest";
const method = "taobao.tbk.dg.material.optional.upgrade";
const responseKey = "tbk_dg_material_optional_upgrade_response";

export type TaobaoSearch = (query: string) => Promise<ShoppingPrice[]>;

const object = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;

function listingUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.startsWith("//") ? "https:" + value : value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    return /(^|\.)(taobao|tmall)\.com$/.test(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

function parseListings(payload: unknown, date: string): ShoppingPrice[] {
  const reply = object(payload);
  const result = object(reply?.[responseKey]);
  if (!result || reply?.error_response) throw new Error("Taobao returned a search error");
  const entries = object(result.result_list)?.map_data;
  if (!Array.isArray(entries)) {
    if (result.total_results === 0 || result.total_results === "0") return [];
    throw new Error("Taobao returned an unrecognized search response");
  }

  const prices = new Map<string, ShoppingPrice>();
  for (const entry of entries) {
    const row = object(entry);
    const itemInfo = object(row?.item_basic_info);
    const promo = object(row?.price_promotion_info);
    const item = typeof itemInfo?.title === "string" ? itemInfo.title.trim() : "";
    const shop = typeof itemInfo?.shop_title === "string" ? itemInfo.shop_title.trim().slice(0, 80) : "";
    const listingPrice = moneyToCents(promo?.zk_final_price);
    const cents = listingPrice ?? moneyToCents(promo?.final_promotion_price);
    const url = listingUrl(object(row?.publish_info)?.click_url);
    if (!item || cents === null || !url) continue;
    const id = typeof row?.item_id === "string" && row.item_id ? row.item_id : url;
    if (prices.has(id)) continue;
    const spec = [listingPrice === null ? "预估优惠价" : "商品折扣价", shop].filter(Boolean).join(" · ");
    prices.set(id, { item: item.slice(0, 120), spec, cents, source: "淘宝联盟 · 商品链接", url, date });
    if (prices.size === 4) break;
  }
  return [...prices.values()];
}

export function createTaobaoSearch(env: NodeJS.ProcessEnv, fetcher: typeof fetch = fetch): TaobaoSearch | null {
  const appKey = env.TAOBAO_APP_KEY?.trim();
  const appSecret = env.TAOBAO_APP_SECRET?.trim();
  const adzoneId = env.TAOBAO_ADZONE_ID?.trim();
  if (!appKey || !appSecret || !adzoneId || !/^\d+$/.test(adzoneId)) return null;

  return async (query) => {
    const timestamp = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 19).replace("T", " ");
    const params = {
      adzone_id: adzoneId, app_key: appKey, format: "json", method, page_size: "10",
      q: query, sign_method: "hmac", sort: "match_des", timestamp, v: "2.0",
    };
    const message = (Object.keys(params) as (keyof typeof params)[]).sort().map((key) => key + params[key]).join("");
    const sign = createHmac("md5", appSecret).update(message, "utf8").digest("hex").toUpperCase();
    const response = await fetcher(endpoint, {
      method: "POST",
      body: new URLSearchParams({ ...params, sign }),
      redirect: "error",
      signal: AbortSignal.timeout(6500),
    });
    if (!response.ok) throw new Error("Taobao search was unavailable");
    return parseListings(await response.json(), timestamp.slice(0, 10));
  };
}
