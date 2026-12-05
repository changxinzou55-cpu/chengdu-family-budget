import { additionalCategories, additionalProducts, type Product } from "./shopping-price-catalog";

export type ShoppingPrice = {
  item: string;
  spec: string;
  cents: number;
  source: string;
  url: string;
  date: string;
};

export type OnlinePriceResult =
  | { status: "ok"; prices: ShoppingPrice[] }
  | { status: "unavailable" };

export type ShoppingPriceSearch = (query: string) => Promise<ShoppingPrice[]>;

const checkedOn = "2026-12-03";
const appleStore = "https://www.apple.com.cn/shop/";
const iphone17Launch = "https://www.apple.com.cn/newsroom/2025/09/apple-unveils-iphone-17-pro-and-iphone-17-pro-max-cn/";

const products: readonly Product[] = [
  { name: "iPhone 17e", aliases: ["iPhone 17e", "苹果17e"], category: "phone", source: "Apple 中国大陆", url: appleStore + "buy-iphone/iphone-17e", options: [{ spec: "256GB", yuan: 5299, storage: "256gb" }, { spec: "512GB", yuan: 7299, storage: "512gb" }] },
  { name: "iPhone 17", aliases: ["iPhone 17", "苹果17"], category: "phone", source: "Apple 中国大陆", url: appleStore + "buy-iphone/iphone-17", options: [{ spec: "256GB", yuan: 6799, storage: "256gb" }, { spec: "512GB", yuan: 8799, storage: "512gb" }] },
  { name: "iPhone 17 Pro", aliases: ["iPhone 17 Pro", "苹果17 Pro"], category: "phone", source: "Apple 中国大陆 · 发布价", url: iphone17Launch, date: "2025-09-10", options: [{ spec: "256GB", yuan: 8999, storage: "256gb" }] },
  { name: "iPhone 17 Pro Max", aliases: ["iPhone 17 Pro Max", "苹果17 Pro Max"], category: "phone", source: "Apple 中国大陆 · 发布价", url: iphone17Launch, date: "2025-09-10", options: [{ spec: "256GB", yuan: 9999, storage: "256gb" }] },
  { name: "AirPods 5", aliases: ["AirPods 5", "苹果耳机5代"], category: "headphones", source: "Apple 中国大陆", url: appleStore + "buy-airpods/airpods-5", options: [{ spec: "标准版", yuan: 999 }] },
  { name: "AirPods Pro 3", aliases: ["AirPods Pro 3", "AirPods Pro 第三代", "苹果耳机 Pro 3"], category: "headphones", source: "Apple 中国大陆", url: appleStore + "buy-airpods/airpods-pro-3", options: [{ spec: "标准版", yuan: 1899 }] },
  { name: "MacBook Neo", aliases: ["MacBook Neo"], category: "laptop", source: "Apple 中国大陆", url: appleStore + "buy-mac", options: [{ spec: "基础配置 · 起价", yuan: 5499 }] },
  { name: "MacBook Air", aliases: ["MacBook Air", "苹果笔记本Air"], category: "laptop", source: "Apple 中国大陆", url: appleStore + "buy-mac", options: [{ spec: "基础配置 · 起价", yuan: 9999 }] },
  { name: "iPad Air", aliases: ["iPad Air", "苹果平板Air"], category: "tablet", source: "Apple 中国大陆", url: appleStore + "buy-ipad", options: [{ spec: "基础配置 · 起价", yuan: 5999 }] },
  { name: "iPad mini", aliases: ["iPad mini", "苹果平板mini"], category: "tablet", source: "Apple 中国大陆", url: appleStore + "buy-ipad", options: [{ spec: "基础配置 · 起价", yuan: 5499 }] },
  { name: "米家扫拖机器人 5", aliases: ["米家扫拖机器人5", "米家扫地机器人5", "小米扫地机器人5", "小米扫拖机器人5"], category: "vacuum", source: "小米有品", url: "https://www.xiaomiyoupin.com/detail?gid=180177", options: [{ spec: "水箱版", yuan: 2449 }] },
  { name: "米家扫拖机器人 5 Pro", aliases: ["米家扫拖机器人5 Pro", "米家扫地机器人5 Pro", "小米扫地机器人5 Pro", "小米扫拖机器人5 Pro"], category: "vacuum", source: "小米有品", url: "https://www.xiaomiyoupin.com/detail?gid=178165", options: [{ spec: "水箱版", yuan: 3059 }] },
  { name: "宜家 FLINTAN 福通办公椅", aliases: ["FLINTAN", "福通办公椅", "福通椅"], category: "chair", source: "宜家中国", url: "https://www.ikea.cn/cn/zh/p/flintan-fu-tong-ban-gong-yi-hei-se-30489032/", options: [{ spec: "黑色 · 无扶手", yuan: 399 }] },
  { name: "宜家 MARKUS 马库斯办公椅", aliases: ["MARKUS", "马库斯办公椅", "马库斯椅"], category: "chair", source: "宜家中国", url: "https://www.ikea.cn/cn/zh/p/markus-ma-ku-si-ban-gong-yi-wei-suo-er-shen-hui-se-50261151/", options: [{ spec: "深灰色 · 502.611.51", yuan: 999 }] },
  { name: "宜家 TERTIAL 特提亚台灯", aliases: ["TERTIAL", "特提亚台灯", "特提亚工作灯"], category: "lamp", source: "宜家中国", url: "https://www.ikea.cn/cn/zh/p/tertial-te-ti-ya-gong-zuo-deng-qian-lan-se-80504290/", options: [{ spec: "浅蓝色 · 805.042.90", yuan: 89.99 }] },
  { name: "迪卡侬 Jogflow 190 MAX", aliases: ["Jogflow 190 MAX"], category: "running", source: "迪卡侬中国", url: "https://www.decathlon.com.cn/product-detail?category_id=644a1c540c5c730001d1e41e&dsm_code=365587&model_code=8943148", options: [{ spec: "男士缓震跑鞋 · 8943148", yuan: 249.90 }] },
  ...additionalProducts,
];

const categories: readonly { label: string; id: string; aliases: readonly string[] }[] = [
  { label: "手机", id: "phone", aliases: ["手机", "苹果手机", "iphone"] },
  { label: "降噪耳机", id: "headphones", aliases: ["降噪耳机", "无线降噪耳机", "苹果耳机", "airpods"] },
  { label: "笔记本电脑", id: "laptop", aliases: ["笔记本电脑", "笔记本", "苹果笔记本", "macbook"] },
  { label: "平板电脑", id: "tablet", aliases: ["平板电脑", "平板", "苹果平板", "ipad"] },
  { label: "扫地机器人", id: "vacuum", aliases: ["扫地机器人", "扫拖机器人", "米家扫地机器人", "小米扫地机器人", "米家扫拖机器人", "小米扫拖机器人"] },
  { label: "办公椅", id: "chair", aliases: ["办公椅", "人体工学椅", "电脑椅", "宜家办公椅"] },
  { label: "台灯", id: "lamp", aliases: ["台灯", "工作灯", "书桌台灯", "宜家台灯"] },
  { label: "跑鞋", id: "running", aliases: ["跑鞋", "跑步鞋", "迪卡侬跑鞋", "迪卡侬跑步鞋"] },
  ...additionalCategories,
];

export const shoppingPriceCategories = categories.map(({ label }) => label);

const compact = (value: string) => value.replace(/[\s\-‐‑–—·]/g, "");

function aliasSpans(input: string, alias: string) {
  const token = compact(alias.toLowerCase());
  const spans: { start: number; end: number }[] = [];
  let start = input.indexOf(token);
  while (start >= 0) {
    const end = start + token.length;
    const before = input[start - 1] ?? "";
    const after = input[end] ?? "";
    if (!(/[a-z0-9]$/.test(token) && /[a-z0-9]/.test(after)) &&
        !(/^[a-z0-9]/.test(token) && /[a-z0-9]/.test(before))) spans.push({ start, end });
    start = input.indexOf(token, end);
  }
  return spans;
}

// A capacity, screen size, or furniture dimension is a constraint on the price, not part of the model name.
const measurePattern = /(?<![\d.])(?:(\d+(?:\.\d+)?)(?:\s*(?:厘米|cm))?\s*[x×*]\s*(\d+(?:\.\d+)?)(?:\s*(?:厘米|cm))?|(\d+(?:\.\d+)?)\s*(英寸|寸|厘米|cm(?![a-z])|升|l(?![a-z])|公斤|千克|kg(?![a-z])|匹))(?![\d.])/gi;
const measureUnits: Record<string, string> = { 英寸: "in", 寸: "in", 厘米: "cm", 升: "l", 公斤: "kg", 千克: "kg" };
const measurements = (input: string) => Array.from(input.matchAll(measurePattern), ([, width, length, amount, unit]) =>
  width ? Number(width) + "x" + Number(length) : Number(amount) + (measureUnits[unit.toLowerCase()] ?? unit.toLowerCase()));
const requiredFeatures = /蜂窝|洗烘|(?:[248]k)(?![a-z0-9])|不粘/gi;
type SpecFilter = (spec: string) => boolean;

function priceOptions(product: Product, requested: string, examples: boolean, excludedSpecs: readonly SpecFilter[]): ShoppingPrice[] {
  const storageRequested = [...new Set(Array.from(requested.matchAll(storagePattern), ([, amount, unit]) => amount + unit + "b"))];
  const sizes = measurements(requested);
  const features = requested.match(requiredFeatures) ?? [];
  const eligible = product.options.filter(({ spec, storage }) => {
    const dimensions = measurements(spec);
    return (storageRequested.length === 0 || (storageRequested.length === 1 && storage === storageRequested[0])) &&
      sizes.every((size) => dimensions.includes(size)) &&
      features.every((feature) => spec.toLowerCase().includes(feature)) &&
      !excludedSpecs.some((excluded) => excluded(spec));
  });
  return (examples ? eligible.slice(0, 1) : eligible).map(({ spec, yuan }) => ({
    item: product.name,
    spec,
    cents: Math.round(yuan * 100),
    source: product.source,
    url: product.url,
    date: product.date ?? checkedOn,
  }));
}

export type ShoppingPriceResult =
  | { kind: "model" | "category"; label: string; prices: ShoppingPrice[] }
  | { kind: "missing" };

const drainage = /(?:自动[上下排]水|上下水|[上下排]水版)(?:版|款)?/;
const alternateConfigurations = [
  { excluded: drainage, catalogSpec: /水箱(?:版|款)/ },
  { excluded: /带扶手(?:版|款)?/, catalogSpec: /无扶手(?:版|款)?/ },
];
const chargingCase = /充电盒/;
const bundleParts = /充电盒|单耳|耳机裸机/;
const extras = new RegExp("(?:保护|手机|耳机)壳|保护套|钢化膜|充电[器线]|(?:手机)?支架|滤芯|配件|耗材|带扶手|" + drainage.source);
const unsupportedSpec = new RegExp(extras.source + "|二手|翻新|官换|" + bundleParts.source);
const negation = /不想要|不需要|不考虑|不要|不带|不用|不含|不买|不选|排除/;
const afterNegation = "(?:" + negation.source + ")\\s*(?:带|买|选)?\\s*";
const excludedSpec = new RegExp(afterNegation + "(?:" + extras.source + "|扶手)(?:版|款)?", "g");
const inlineExclusions = alternateConfigurations.map(({ catalogSpec }) => ({
  catalogSpec,
  text: new RegExp(afterNegation + "(?:" + catalogSpec.source + ")", "g"),
}));
const modifierExclusion = new RegExp(afterNegation + "(" + measurePattern.source + "|" + requiredFeatures.source + ")" +
  "(?:网络|涂层)?(?:版|款)?(?:的(?=\\s*$))?", "g");

const storagePattern = /(\d{1,4})\s*([gt])b?(?![a-z0-9])/gi;
const variantAfterStorage = /^\s*(?:pro(?:\s*max)?|max|plus|ultra|mini|air|lite|se|e)(?![a-z0-9])/;
const comparisonBreak = /对比|比较|和|与|\bvs\b/;
const sharedConfiguration = /(?:两(?:款|台|部)\s*)?(?<!成)(?:都|均)\s*(?=(?:(?:想|只)?要|选|用|是|为|不要|不带|不含|\d))/;

function matchingProducts(input: string) {
  // A capacity can appear inside the model name, but must not join it to an adjacent amount.
  const modelInput = compact(input.replace(storagePattern, (capacity: string, _amount: string, _unit: string, index: number) =>
    variantAfterStorage.test(input.slice(index + capacity.length)) ? "" : "/")
    .replace(/(?:[¥￥]|rmb)\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:元|块钱?)/g, "/")
    .replace(measurePattern, ""));
  const matches = products.flatMap((product) => product.aliases.flatMap((alias) =>
    aliasSpans(modelInput, alias).map((span) => ({ product, ...span }))));
  // Keep distinct models in comparison prompts, but prefer the specific name when matches overlap.
  return [...new Set(matches.filter(({ start, end }) => !matches.some((other) =>
    other.start <= start && other.end >= end && other.end - other.start > end - start)).map(({ product }) => product))];
}

function requestedProductText(prompt: string) {
  const rejectedProduct = /^(?:(?:我(?:们)?)\s*)?(?:(?:但(?:是)?|并|也)\s*)?(?:不(?:要|想要|考虑|选|(?:想|打算)?买)|排除)/;
  const configurationOrPrice = /^(?:只?(?:想要|想买|要|买|选|看|查))?\s*(.*?)\s*(?:的?(?:多少钱|价格|报价))?$/;
  const isOnlyConfiguration = (clause: string, spec: RegExp) => {
    // “水箱版的” refers to the configuration alone, unlike “石头 G20 水箱版的”.
    const configuration = configurationOrPrice.exec(clause)?.[1].replace(/\s*的(?:版本|款式)?$/, "");
    return configuration !== undefined && (!configuration || spec.exec(configuration)?.[0] === configuration);
  };
  const wanted: string[] = [];
  const variantOnly: { text: string; catalogSpec: RegExp }[] = [];
  const withoutCase = new Set<Product>();
  const excludedOptions: { named: Product[]; excludes: SpecFilter }[] = [];
  const stripRejectedModifiers = (clause: string, named: Product[]) => clause.replace(modifierExclusion, (_, modifier: string) => {
    const [size] = measurements(modifier);
    excludedOptions.push({ named, excludes: (spec) => size ? measurements(spec).includes(size) : spec.toLowerCase().includes(modifier) });
    return " ";
  }).trim();
  const normalized = prompt.normalize("NFKC").toLowerCase();
  const multipleModels = matchingProducts(normalized).length > 1;
  const parts = normalized.split(/[,。;!?、\n]+|而是|改买/).flatMap((part) => {
    const shared = multipleModels && sharedConfiguration.exec(part);
    return shared ? [part.slice(0, shared.index), part.slice(shared.index + shared[0].length)] : [part];
  });
  const clauses = parts.flatMap((part) => {
    if (rejectedProduct.test(part.trim())) return [part];
    const segments = part.split(comparisonBreak);
    const modelSegments = segments.filter((segment) => matchingProducts(segment).length > 0);
    return modelSegments.length > 1 ? segments : [part];
  });
  for (const part of clauses) {
    const clause = part.trim();
    if (!clause) continue;
    const excluded = rejectedProduct.exec(clause);
    const named = matchingProducts(clause);
    if (!excluded) {
      let remaining = clause;
      for (const { catalogSpec, text } of inlineExclusions) {
        const cleaned = remaining.replace(text, " ").trim();
        if (cleaned !== remaining) excludedOptions.push({ named, excludes: (spec) => catalogSpec.test(spec) });
        remaining = cleaned;
      }
      remaining = stripRejectedModifiers(remaining, named);
      if (remaining) wanted.push(remaining);
      continue;
    }
    const detail = clause.slice(excluded[0].length).trim();
    const rejectedConfiguration = alternateConfigurations.find(({ catalogSpec }) => catalogSpec.test(detail));
    if (rejectedConfiguration) {
      const spec = rejectedConfiguration.catalogSpec;
      if (named.length || isOnlyConfiguration(detail, spec)) excludedOptions.push({ named, excludes: (option) => spec.test(option) });
      continue;
    }
    if (!named.length) {
      if (clause.replace(modifierExclusion, "").trim()) wanted.push(clause);
      else stripRejectedModifiers(clause, named);
      continue;
    }
    if (bundleParts.test(detail)) {
      // A named case exclusion belongs to those earbuds; a rejected single earbud is not a bundle request.
      if (chargingCase.test(detail)) named.forEach((product) => withoutCase.add(product));
      continue;
    }
    // Declining an optional configuration can leave the same model as the intended purchase.
    const alternate = alternateConfigurations.find(({ catalogSpec, excluded }) =>
      excluded.test(detail) && named.some(({ options }) => options.some(({ spec }) => catalogSpec.test(spec))));
    if (alternate) variantOnly.push({ text: detail.replace(alternate.excluded, " "), catalogSpec: alternate.catalogSpec });
  }
  const [alternate] = variantOnly;
  const useAlternate = variantOnly.length === 1 && wanted.every((clause) => isOnlyConfiguration(clause, alternate.catalogSpec));
  const text = useAlternate ? alternate.text : wanted.join(", ");
  const specsExcludedFor = (product: Product) => excludedOptions.filter(({ named }) => !named.length || named.includes(product))
    .map(({ excludes }) => excludes);
  return { text, withoutCase, specsExcludedFor };
}

export function lookupShoppingPrices(prompt: string): ShoppingPriceResult {
  const { text, withoutCase, specsExcludedFor } = requestedProductText(prompt);
  const input = text.replace(excludedSpec, " ")
    .replace(/[,，\s]*预算\s*(?:[¥￥]|rmb)?\s*\d+(?:\.\d+)?\s*(?:[k千万元]|块钱?)?(?![a-z\d.])\s*(?:元|块钱?)?\s*(?:左右|以内|以下)?/g, " ")
    .trim();
  if (!input || unsupportedSpec.test(input)) return { kind: "missing" };
  const matches = matchingProducts(input);
  if (matches.length) {
    const clauses = matches.length > 1 ? input.split(",")
      .map((text) => ({ text, models: matchingProducts(text) })) : [];
    const separatelyNamed = matches.every((product) => clauses.some(({ models }) => models.length === 1 && models[0] === product));
    const prices = matches.filter((product) => !withoutCase.has(product))
      .flatMap((product) => {
        const requested = separatelyNamed
          ? clauses.filter(({ models }) => !models.length || models.includes(product)).map(({ text }) => text).join(", ")
          : input;
        return priceOptions(product, requested, false, specsExcludedFor(product));
      }).slice(0, 4);
    return prices.length ? { kind: "model", label: prices.every(({ item }) => item === prices[0].item) ? prices[0].item : "匹配到多个商品", prices } : { kind: "missing" };
  }
  const shortName = compact(input.replace(measurePattern, "").replace(storagePattern, "")
    .replace(/^(?:请问\s*)?(?:我(?:们)?\s*)?(?:最近|现在)?\s*(?:想要?|准备|打算|计划)?\s*(?:给家里\s*)?(?:添置|买|选|换|入手)?\s*/, "")
    .replace(/[,，。！？?!]*$/, "")
    .replace(/[,，\s]*(?:预算\s*\d+(?:\.\d+)?\s*(?:元|块钱?)?\s*左右|(?:一般|通常|大概|大约)?(?:要)?(?:多少钱|什么价(?:格)?|预算多少|贵不贵|怎么卖)(?:啊|呀|呢)?)$/, "")
    .trim());
  const withoutClassifier = shortName.replace(/^一?[个台部副把双款只盏张套件口]/, "");
  const category = categories.find(({ aliases }) => aliases.includes(shortName))
    ?? categories.find(({ aliases }) => aliases.includes(withoutClassifier));
  if (!category) return { kind: "missing" };
  const prices = products.filter((product) => product.category === category.id && !withoutCase.has(product))
    .flatMap((product) => priceOptions(product, input, true, specsExcludedFor(product))).slice(0, 3);
  return prices.length ? { kind: "category", label: category.label, prices } : { kind: "missing" };
}
