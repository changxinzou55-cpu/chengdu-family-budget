import {
  CATEGORIES,
  CATEGORY_LABELS,
  allocateBudget,
  chinaDate,
  createEmptyCategoryTotals,
  estimateBasket,
  formatMoney,
  getMonthDayCount,
  moneyToCents,
  monthDayMetrics,
  type Category,
  type CategoryTotals,
  type Dashboard,
  type Expense,
  type Household,
} from "./domain";

type KeywordRule = {
  category: Category;
  keywords: readonly string[];
};

const GROCERY_MERCHANTS = [
  "红旗连锁", "舞东风", "盒马", "永辉", "山姆", "沃尔玛", "益民菜市", "菜市场", "农贸市场",
  "朴朴", "美团买菜", "叮咚买菜", "小象超市", "大润发", "伊藤洋华堂", "伊藤", "麦德龙", "菜市", "超市",
] as const;

const GROCERY_OR_DINING_ITEMS = new Set(["包子", "馒头", "面包", "蛋糕", "甜品", "咖啡"]);
const GROCERY_LANDMARK = new RegExp(
  "(?:" + GROCERY_MERCHANTS.join("|") + ")(?:超市|门店|店)?(?=\\s*的?(?:附近|旁|对面|斜对面|隔壁|门口(?!\\s*(?:自提|取货))|周边|边上))",
  "g",
);

const KEYWORD_RULES: readonly KeywordRule[] = [
  { category: "housing", keywords: ["房租", "房贷", "租金", "住房贷款", "租房押金"] },
  { category: "clothing", keywords: ["服装", "衣服", "羽绒服", "运动鞋", "裤子", "外套", "童装", "鞋包"] },
  { category: "education", keywords: ["学费", "培训费", "补习班", "兴趣班", "教辅", "教材", "课本", "文具", "书店", "网课"] },
  { category: "childcare", keywords: ["母婴", "尿不湿", "纸尿裤", "奶粉", "婴儿车", "托育"] },
  { category: "pets", keywords: ["宠物", "猫粮", "狗粮", "猫砂", "宠物医院", "逗猫棒", "猫抓板", "牵引绳", "宠物用品"] },
  { category: "insurance", keywords: ["商业保险", "车险", "重疾险", "医疗险", "寿险", "保费"] },
  { category: "entertainment", keywords: ["电影票", "看电影", "电影院", "游戏充值", "演唱会", "桌游", "视频会员", "健身房"] },
  { category: "travel", keywords: ["旅游", "旅行团", "酒店", "民宿", "景区门票", "度假"] },
  { category: "gifts", keywords: ["礼金", "发红包", "生日红包", "过年红包", "婚礼红包", "结婚红包", "婚宴红包", "份子钱", "礼物", "伴手礼", "随礼"] },
  {
    category: "groceries",
    keywords: [
      "生鲜", "买菜", "蔬菜", "青菜", "水果", "猪肉", "牛肉", "排骨", "鸡蛋", "大米",
      "菜籽油", "粮油", "豆腐", "牛奶", "酸奶", "米面", "鲜肉", "水产", "海鲜", "果蔬",
    ],
  },
  {
    category: "dining",
    keywords: [
      "海底捞", "小龙坎", "大龙燚", "蜀大侠", "巴奴", "茶百道", "霸王茶姬", "蜜雪冰城", "喜茶",
      "瑞幸", "星巴克", "肯德基", "麦当劳", "必胜客", "乡村基", "大米先生", "老麻抄手", "钟水饺",
      "火锅", "串串", "冒菜", "钵钵鸡", "川菜", "烧烤", "烤肉", "日料", "奶茶", "咖啡", "喝咖啡",
      "外卖", "美团外卖", "饿了么", "吃饭", "聚餐", "早餐", "午饭", "午餐", "晚饭", "晚餐",
      "宵夜", "夜宵", "面馆", "抄手", "米线", "包子", "馒头", "面包", "蛋糕", "甜品",
      "餐饮", "饭店", "酒楼", "餐厅", "小吃", "快餐",
    ],
  },
  {
    category: "transport",
    keywords: [
      "成都地铁", "天府通", "地铁", "公交", "滴滴", "高德打车", "曹操出行", "T3出行", "打车",
      "网约车", "出租车", "中石油", "中石化", "加油", "油费", "充电桩", "特来电", "星星充电",
      "停车", "停车费", "高速", "过路费", "ETC", "12306", "高铁", "火车", "机票", "单车",
      "哈啰", "青桔", "骑车", "洗车", "保养", "修车", "交通",
    ],
  },
  {
    category: "utilities",
    keywords: [
      "国家电网", "兴蓉环境", "成都燃气", "中国移动", "中国联通", "中国电信",
      "电费", "水费", "燃气费", "天然气", "气费", "宽带", "网费", "话费", "流量",
      "物业费", "物管费", "垃圾费", "水电气", "水电", "通信", "手机费",
    ],
  },
  { category: "electronics", keywords: ["手机壳", "笔记本电脑", "平板电脑", "电脑", "耳机", "显示器", "数码", "电饭煲", "洗衣机", "冰箱", "空调", "iPhone"] },
  {
    category: "medical",
    keywords: [
      "华西医院", "省医院", "华西", "德仁堂", "太极大药房", "海王星辰", "一心堂", "老百姓大药房",
      "药房", "药店", "医院", "诊所", "体检", "挂号", "看病", "买药", "感冒药", "退烧药",
      "牙科", "口腔", "眼科", "中医", "门诊", "医保", "医疗", "疫苗", "保健品",
    ],
  },
  {
    category: "household",
    keywords: [
      "名创优品", "宜家", "屈臣氏", "无印良品", "MUJI",
      "纸巾", "抽纸", "卷纸", "洗衣液", "洗洁精", "洗发水", "沐浴露", "牙膏", "日用",
      "家居", "百货", "五金", "灯泡", "电池", "拖把", "垃圾袋",
      "理发", "剪头发", "洗衣", "干洗",
    ],
  },
  {
    category: "housekeeping",
    keywords: [
      "家政服务", "家政", "保姆工资", "保姆费", "保姆", "住家阿姨", "月嫂工资", "月嫂",
      "育儿嫂工资", "育儿嫂", "育婴师", "钟点工", "小时工", "保洁服务", "保洁费", "保洁",
      "家电清洗", "空调清洗", "油烟机清洗",
    ],
  },
];

const KNOWN_MERCHANTS = [
  "红旗连锁", "舞东风", "盒马鲜生", "盒马", "永辉超市", "永辉", "山姆会员店", "山姆", "沃尔玛",
  "益民菜市", "伊藤洋华堂", "大润发", "麦德龙", "朴朴超市", "叮咚买菜", "小象超市",
  "海底捞", "小龙坎", "大龙燚", "蜀大侠", "茶百道", "霸王茶姬", "蜜雪冰城", "喜茶",
  "瑞幸咖啡", "瑞幸", "星巴克", "肯德基", "麦当劳", "必胜客", "乡村基", "大米先生",
  "成都地铁", "天府通", "滴滴出行", "高德打车", "中石油", "中石化",
  "国家电网", "兴蓉环境", "成都燃气", "中国移动", "中国联通", "中国电信",
  "华西医院", "德仁堂", "太极大药房", "海王星辰", "一心堂",
  "名创优品", "宜家", "屈臣氏", "无印良品",
] as const;

export function classifyExpenseText(text: string): {
  category: Category;
  matchedKeyword: string | null;
  confidence: "high" | "medium" | "low";
} {
  const normalized = text.trim().toLowerCase().replace(GROCERY_LANDMARK, " ");
  if (!normalized) return { category: "other", matchedKeyword: null, confidence: "low" };
  const ride = /^(?:在[^，。,\n]{1,20})?(?:坐|乘(?:坐)?|叫(?:了)?)?\s*(网约车|出租车|打车|滴滴(?:打车)?|高德打车)\s*(?:去|到|前往)/.exec(normalized);
  if (ride) return { category: "transport", matchedKeyword: ride[1], confidence: "high" };

  // At mixed-purpose venues, classify what was purchased before falling back to the venue.
  const groceryMerchants = GROCERY_MERCHANTS.filter((name) => normalized.includes(name));
  const withoutPetCafe = normalized.replace(/宠物\s*(?:友好\s*的?\s*)?咖啡[馆店]/g, " ");
  const categoryText = groceryMerchants
    .reduce((text, name) => text.replaceAll(name, " "), withoutPetCafe)
    // A worker mentioned before a purchase is its recipient or buyer.
    .replace(/(?:住家阿姨|育儿嫂|育婴师|钟点工|小时工|保姆|月嫂|保洁)(?:阿姨)?\s*(?=买|购买|代购)/g, " ")
    .replace(/交通(?=路|街|巷|大道)/g, " ");
  let best: { category: Category; keyword: string; score: number } | null = null;
  for (const rule of KEYWORD_RULES) {
    for (const keyword of rule.keywords) {
      if (groceryMerchants.length && rule.category === "dining" && GROCERY_OR_DINING_ITEMS.has(keyword)) continue;
      if (categoryText.includes(keyword.toLowerCase())) {
        const score = keyword.length;
        if (!best || score > best.score) {
          best = { category: rule.category, keyword, score };
        }
      }
    }
  }
  if (!best) {
    if (groceryMerchants[0]) {
      return { category: "groceries", matchedKeyword: groceryMerchants[0], confidence: "medium" };
    }
    if (withoutPetCafe !== normalized) {
      return { category: "dining", matchedKeyword: "咖啡", confidence: "medium" };
    }
    return { category: "other", matchedKeyword: null, confidence: "low" };
  }
  return {
    category: best.category,
    matchedKeyword: best.keyword,
    confidence: best.score >= 3 ? "high" : "medium",
  };
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 2000 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

export function extractReceiptDate(text: string): string | null {
  const patterns = [
    /(20\d{2})[-/.年]\s*(1[0-2]|0?[1-9])[-/.月]\s*(3[01]|[12]\d|0?[1-9])(?![\d])(?:\s*日)?/,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (!match) continue;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (isValidCalendarDate(year, month, day)) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }
  return null;
}

const NOISE_HEADER = /^(?:欢迎光临|谢谢惠顾|收银小票|购物小票|销售小票|机打小票|结账单|收据|发票|单号|流水号|时间|日期|收银员|机号|电话|地址|receipt|invoice|welcome)/i;

export function extractReceiptMerchant(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  for (const merchant of KNOWN_MERCHANTS) {
    if (trimmed.includes(merchant)) return merchant;
  }
  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length >= 2 && line.length <= 28);
  for (const line of lines.slice(0, 5)) {
    if (NOISE_HEADER.test(line)) continue;
    if (/^[\d\s:：./¥￥$,-]+$/.test(line)) continue;
    if (/(?:合计|总计|实付|应付|找零|数量|单价|金额)/.test(line)) continue;
    if (/[\u4e00-\u9fff]{2,}/.test(line)) return line;
  }
  return null;
}

export function inferReceiptDetails(text: string): {
  category: Category;
  categoryMatched: string | null;
  merchant: string | null;
  date: string | null;
} {
  const merchant = extractReceiptMerchant(text);
  const date = extractReceiptDate(text);
  const purchaseLines = text.split(/\r?\n/).filter((line) => !/^\s*(?:(?:门店|店铺|商家|营业|联系)?地址|address\b)/i.test(line));
  const classification = classifyExpenseText([merchant ?? "", ...purchaseLines].join("\n"));
  return {
    category: classification.category,
    categoryMatched: classification.matchedKeyword,
    merchant,
    date,
  };
}

function shiftDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export type NaturalExpenseResult = {
  amount: string | null;
  amountCents: number | null;
  category: Category;
  categoryReason: string | null;
  merchant: string;
  note: string;
  date: string;
};

export function parseNaturalExpense(input: string, today = chinaDate()): NaturalExpenseResult {
  const raw = input.trim();
  let date = today;

  const explicitDate = extractReceiptDate(raw);
  if (explicitDate) {
    date = explicitDate;
  } else if (/大前天/.test(raw)) {
    date = shiftDate(today, -3);
  } else if (/前天/.test(raw)) {
    date = shiftDate(today, -2);
  } else if (/昨天|昨日/.test(raw)) {
    date = shiftDate(today, -1);
  }

  // Strip explicit dates before extracting money so date digits aren't mistaken for amounts
  const withoutDates = raw.replace(/20\d{2}[-/.年]\s*\d{1,2}[-/.月]\s*\d{1,2}\s*日?/g, " ");

  let amountCents: number | null = null;
  const amountMatches = [
    ...withoutDates.matchAll(/(?:[¥￥]\s*)(\d{1,6}(?:\.\d{1,2})?)|(\d{1,6}(?:\.\d{1,2})?)\s*(?:元|块|rmb|cny)|(?:花了|消费|付款|付了|支付|一共|共|用掉|用了)\s*(\d{1,6}(?:\.\d{1,2})?)|(?<![\d.])(\d{1,6}(?:\.\d{1,2})?)(?![\d.])/gi),
  ];
  for (const match of amountMatches) {
    const candidate = match[1] ?? match[2] ?? match[3] ?? match[4];
    if (!candidate) continue;
    const cents = moneyToCents(candidate);
    if (cents !== null) {
      amountCents = cents;
      break;
    }
  }

  const classification = classifyExpenseText(raw);
  const knownMerchant = KNOWN_MERCHANTS.find((name) => raw.includes(name)) ?? "";

  let merchant = knownMerchant;
  if (!merchant) {
    const atMatch = /(?:在|去)([一-鿿A-Za-z0-9]{2,14}?)(?:买|吃|喝|花|消费|充|交|付|看|打)/.exec(raw);
    if (atMatch && !/^(?:今天|昨天|前天|家里|网上|附近)$/.test(atMatch[1])) {
      merchant = atMatch[1];
    }
  }

  return {
    amount: amountCents !== null ? (amountCents / 100).toFixed(2).replace(/\.00$/, "") : null,
    amountCents,
    category: classification.category,
    categoryReason: classification.matchedKeyword,
    merchant,
    note: raw.slice(0, 120),
    date,
  };
}

export type BudgetPreset = {
  id: string;
  label: string;
  summary: string;
  allocations: Record<Category, number>;
};

export const BUDGET_PRESETS: readonly BudgetPreset[] = [
  {
    id: "home-cook",
    label: "居家做饭型",
    summary: "常去菜市买菜做饭，外食偏少，适合成都三口之家日常过日子。",
    allocations: { ...createEmptyCategoryTotals(), groceries: 38, dining: 8, transport: 8, housing: 12, household: 9, utilities: 9, medical: 7, insurance: 3, other: 6 },
  },
  {
    id: "foodie",
    label: "外食社交型",
    summary: "常吃火锅串串、点外卖或周末聚餐，提高餐饮与交通占比。",
    allocations: { ...createEmptyCategoryTotals(), groceries: 24, dining: 22, transport: 10, housing: 12, household: 7, utilities: 8, medical: 5, entertainment: 6, travel: 3, other: 3 },
  },
  {
    id: "care-first",
    label: "顾老养娃型",
    summary: "兼顾食材营养、日用母婴与医疗健康预留，更注重稳健抗风险。",
    allocations: { ...createEmptyCategoryTotals(), groceries: 29, dining: 7, transport: 7, housing: 12, household: 8, utilities: 8, medical: 10, education: 6, childcare: 7, insurance: 4, other: 2 },
  },
];

export function suggestSmartAllocations(
  categoryTotals: CategoryTotals,
  currentAllocations: Record<Category, number>,
): Record<Category, number> {
  const totalSpent = CATEGORIES.reduce((sum, { id }) => sum + (categoryTotals[id] ?? 0), 0);
  if (totalSpent <= 0) return { ...currentAllocations };

  // Blend 70% actual spending distribution with 30% current allocations for smooth, realistic recommendations
  const activeCategories = CATEGORIES.filter(({ id }) => categoryTotals[id] > 0 || currentAllocations[id] > 0);
  const rawWeights = activeCategories.map(({ id }, index) => {
    const actualPct = ((categoryTotals[id] ?? 0) / totalSpent) * 100;
    const blended = actualPct * 0.7 + (currentAllocations[id] ?? 0) * 0.3;
    const floored = Math.max(3, Math.floor(blended));
    return { id, index, exact: Math.max(3, blended), value: floored, remainder: Math.max(3, blended) - floored };
  });

  let sum = rawWeights.reduce((acc, item) => acc + item.value, 0);
  if (sum < 100) {
    const order = [...rawWeights].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
    let cursor = 0;
    while (sum < 100) {
      order[cursor % order.length].value += 1;
      sum += 1;
      cursor += 1;
    }
  } else if (sum > 100) {
    const order = [...rawWeights].sort((a, b) => b.value - a.value || a.index - b.index);
    let cursor = 0;
    while (sum > 100) {
      const target = order[cursor % order.length];
      if (target.value > 3) {
        target.value -= 1;
        sum -= 1;
      }
      cursor += 1;
    }
  }

  return { ...createEmptyCategoryTotals(), ...Object.fromEntries(rawWeights.map(({ id, value }) => [id, value])) };
}

export type InsightItem = {
  id: string;
  tone: "good" | "warn" | "info";
  title: string;
  detail: string;
};

export type SpendingInsights = {
  paceStatus: "healthy" | "watch" | "over";
  paceLabel: string;
  elapsedRatio: number;
  spentRatio: number;
  projectedCents: number | null;
  items: InsightItem[];
};

export function analyzeSpendingInsights(params: {
  month: string;
  dashboard: Dashboard | null;
  household: Household;
  expenses: Expense[];
  today?: string;
}): SpendingInsights {
  const { month, dashboard, household, expenses, today = chinaDate() } = params;
  const metrics = monthDayMetrics(month, today);
  const budgetCents = dashboard?.budgetCents ?? household.defaultMonthlyBudgetCents;
  const totalCents = dashboard?.totalCents ?? 0;
  const spentRatio = budgetCents > 0 ? totalCents / budgetCents : 0;

  const elapsedDays =
    metrics.period === "current"
      ? Math.max(1, metrics.daysInMonth - metrics.daysRemainingInclusive + 1)
      : metrics.period === "past"
        ? metrics.daysInMonth
        : 0;
  const elapsedRatio = metrics.daysInMonth > 0 ? elapsedDays / metrics.daysInMonth : 0;

  const projectedCents =
    metrics.period === "current" && totalCents > 0
      ? Math.round((totalCents / elapsedDays) * metrics.daysInMonth)
      : null;

  let paceStatus: "healthy" | "watch" | "over" = "healthy";
  let paceLabel = "节奏稳健";
  if (totalCents > budgetCents || (projectedCents !== null && projectedCents > budgetCents * 1.15)) {
    paceStatus = "over";
    paceLabel = totalCents > budgetCents ? "已超预算" : "偏快预警";
  } else if (metrics.period === "current" && spentRatio > elapsedRatio + 0.12) {
    paceStatus = "watch";
    paceLabel = "略微偏快";
  }

  const items: InsightItem[] = [];

  if (totalCents === 0) {
    items.push({
      id: "empty-start",
      tone: "info",
      title: "本月尚未开账",
      detail: `试试用上方「一句话快记」或拍摄小票，系统会自动识别分类并跟踪消费节奏。`,
    });
    return { paceStatus, paceLabel, elapsedRatio, spentRatio, projectedCents, items };
  }

  if (projectedCents !== null) {
    const diff = budgetCents - projectedCents;
    items.push({
      id: "pace",
      tone: diff < 0 ? "warn" : "good",
      title: diff < 0 ? `按当前节奏预计月底超支 ${formatMoney(Math.abs(diff))}` : `按当前节奏月底预计结余 ${formatMoney(diff)}`,
      detail: `本月已过 ${elapsedDays}/${metrics.daysInMonth} 天（${Math.round(elapsedRatio * 100)}%），预算已用 ${Math.round(spentRatio * 100)}%，预计全月约 ${formatMoney(projectedCents)}。`,
    });
  }

  const shares = allocateBudget(budgetCents, household.allocations);
  const categoryTotals = dashboard?.categoryTotals;
  if (categoryTotals) {
    const overCategories = CATEGORIES
      .map(({ id, label }) => ({ id, label, spent: categoryTotals[id] ?? 0, share: shares[id] ?? 0 }))
      .filter((item) => item.spent > item.share)
      .sort((a, b) => (b.spent - b.share) - (a.spent - a.share));

    if (overCategories.length > 0) {
      const top = overCategories[0];
      items.push({
        id: "cat-over",
        tone: "warn",
        title: `「${top.label}」已超出分类预算 ${formatMoney(top.spent - top.share)}`,
        detail: top.share === 0
          ? `该分类已花 ${formatMoney(top.spent)}，目前没有分配预算。可在预算页为它设置额度。`
          : `该分类已花 ${formatMoney(top.spent)}（分配额度 ${formatMoney(top.share)}），建议在预算页微调比例或放缓该项消费。`,
      });
    } else {
      const topSpent = CATEGORIES
        .map(({ id, label }) => ({ id, label, spent: categoryTotals[id] ?? 0, share: shares[id] ?? 0 }))
        .sort((a, b) => b.spent - a.spent)[0];
      if (topSpent && topSpent.spent > 0) {
        const pct = Math.round((topSpent.spent / totalCents) * 100);
        items.push({
          id: "cat-top",
          tone: "info",
          title: `「${topSpent.label}」是本月主力支出（占 ${pct}%）`,
          detail: `累计 ${formatMoney(topSpent.spent)}，仍在 ${formatMoney(topSpent.share)} 的分类预算内。`,
        });
      }
    }

    const basketEstimate = estimateBasket(household.basket, getMonthDayCount(month), household.householdSize);
    const grocerySpent = categoryTotals.groceries ?? 0;
    if (grocerySpent > 0 && basketEstimate.totalCents > 0) {
      const ratio = Math.round((grocerySpent / basketEstimate.totalCents) * 100);
      items.push({
        id: "chengdu-basket",
        tone: grocerySpent > basketEstimate.totalCents ? "warn" : "good",
        title: `买菜支出相当于成都菜篮子估算的 ${ratio}%`,
        detail: `${household.householdSize}人家庭参考菜篮子约 ${formatMoney(basketEstimate.totalCents)}/月，当前已记买菜 ${formatMoney(grocerySpent)}。`,
      });
    }
  }

  if (expenses.length >= 3) {
    const largest = [...expenses].sort((a, b) => b.amountCents - a.amountCents)[0];
    items.push({
      id: "largest",
      tone: "info",
      title: `单笔最高：${largest.merchant || CATEGORY_LABELS[largest.category]} ${formatMoney(largest.amountCents)}`,
      detail: `${largest.date} · 由「${largest.memberName}」记录，共 ${expenses.length} 笔，笔均 ${formatMoney(Math.round(totalCents / expenses.length))}。`,
    });
  }

  return { paceStatus, paceLabel, elapsedRatio, spentRatio, projectedCents, items: items.slice(0, 4) };
}
