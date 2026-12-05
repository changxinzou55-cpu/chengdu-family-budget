import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_ALLOCATIONS, DEFAULT_BASKET, createEmptyCategoryTotals, type Dashboard, type Expense, type Household } from "../src/shared/domain";
import {
  BUDGET_PRESETS,
  analyzeSpendingInsights,
  classifyExpenseText,
  extractReceiptDate,
  extractReceiptMerchant,
  inferReceiptDetails,
  parseNaturalExpense,
  suggestSmartAllocations,
} from "../src/shared/smart-assistant";

test("classifyExpenseText recognizes Chengdu merchants and daily categories", () => {
  assert.equal(classifyExpenseText("红旗连锁买青菜和鸡蛋").category, "groceries");
  assert.equal(classifyExpenseText("海底捞火锅聚餐").category, "dining");
  assert.equal(classifyExpenseText("成都地铁天府通充值").category, "transport");
  assert.equal(classifyExpenseText("交成都燃气天然气费").category, "utilities");
  assert.equal(classifyExpenseText("德仁堂买感冒药").category, "medical");
  assert.equal(classifyExpenseText("名创优品买抽纸和洗衣液").category, "household");
  assert.equal(classifyExpenseText("淘宝买运动鞋").category, "clothing");
  assert.equal(classifyExpenseText("支付宝交车险").category, "insurance");
  assert.equal(classifyExpenseText("宠物医院体检").category, "pets");
  assert.equal(classifyExpenseText("京东买奶粉").category, "childcare");
  assert.equal(classifyExpenseText("随手一笔").category, "other");
});

test("extractReceiptDate and extractReceiptMerchant parse OCR text safely", () => {
  const ocr = `欢迎光临
红旗连锁高新店
日期: 2026年11月28日 18:22
时令蔬菜 18.50
实付金额: 68.50`;
  assert.equal(extractReceiptDate(ocr), "2026-11-28");
  assert.equal(extractReceiptMerchant(ocr), "红旗连锁");
  const details = inferReceiptDetails(ocr);
  assert.equal(details.category, "groceries");
  assert.equal(details.merchant, "红旗连锁");
  assert.equal(details.date, "2026-11-28");
  assert.equal(extractReceiptDate("2026-02-31"), null);
});

test("quick entry distinguishes utility bills and grocery discounts from goods and gifts", () => {
  assert.equal(parseNaturalExpense("交空调电费 180").category, "utilities");
  assert.equal(parseNaturalExpense("咖啡馆停车费 10元").category, "transport");
  assert.equal(parseNaturalExpense("坐网约车去宠物用品店 32元").category, "transport");
  assert.equal(parseNaturalExpense("在网约车上买宠物用品 32元").category, "pets");
  assert.equal(parseNaturalExpense("用红包买鸡蛋 18").category, "groceries");
  assert.equal(parseNaturalExpense("买空调 2600").category, "electronics");
  assert.equal(parseNaturalExpense("给侄女发红包 200").category, "gifts");
  assert.equal(parseNaturalExpense("婚礼红包 500").category, "gifts");
});

test("domestic services have their own category in quick entry and receipt suggestions", () => {
  for (const text of [
    "保姆工资 6500元", "付住家阿姨 5000元", "月嫂工资 12000元", "育儿嫂工资 7000元",
    "请钟点工 200元", "小时工 150元", "上门保洁服务 300元", "空调清洗 180元", "家政服务 500元",
  ]) {
    assert.equal(parseNaturalExpense(text).category, "housekeeping", text);
  }
  assert.equal(inferReceiptDetails("成都家政服务\n上门保洁\n实付金额 300元").category, "housekeeping");
  assert.equal(parseNaturalExpense("给保姆买纸巾 20元").category, "household");
  assert.equal(parseNaturalExpense("买奶粉 300元").category, "childcare");
  assert.equal(parseNaturalExpense("电影票 80元").category, "entertainment");
  assert.equal(parseNaturalExpense("婚礼随礼 800元").category, "gifts");
});

test("purchases for domestic workers use the purchased item's category", () => {
  const purchases = [
    ["给住家阿姨买大米 50元", "groceries"],
    ["为育儿嫂购买牛奶 30元", "groceries"],
    ["帮钟点工买鸡蛋 20元", "groceries"],
    ["给小时工买纸巾 20元", "household"],
    ["给育婴师买奶粉 300元", "childcare"],
    ["给保洁阿姨买拖把 30元", "household"],
    ["给月嫂买衣服 200元", "clothing"],
    ["给保姆买耳机 100元", "electronics"],
  ] as const;
  for (const [text, category] of purchases) {
    assert.equal(parseNaturalExpense(text).category, category, text);
    assert.equal(inferReceiptDetails(`${text}\n实付金额 50元`).category, category, text);
  }
  for (const text of ["住家阿姨工资 6500元", "付小时工 150元", "请钟点工清洗空调 200元"]) {
    assert.equal(parseNaturalExpense(text).category, "housekeeping", text);
  }
});

test("specific items take precedence over mixed-product supermarket names", () => {
  assert.equal(parseNaturalExpense("在沃尔玛买洗衣机 2600").category, "electronics");
  assert.equal(classifyExpenseText("永辉超市买猫粮").category, "pets");
  assert.equal(classifyExpenseText("红旗连锁高新店").category, "groceries");
});

test("quick entry treats pet-friendly cafés as venues while keeping actual pet purchases", () => {
  assert.equal(parseNaturalExpense("在宠物友好咖啡馆买拿铁 32元").category, "dining");
  assert.equal(parseNaturalExpense("在宠物咖啡馆买猫粮 32元").category, "pets");
  assert.equal(parseNaturalExpense("在宠物咖啡馆买逗猫棒 32元").category, "pets");
  assert.equal(parseNaturalExpense("在宠物咖啡馆买牵引绳 32元").category, "pets");
  assert.equal(parseNaturalExpense("在宠物咖啡馆交停车费 10元").category, "transport");
  assert.equal(parseNaturalExpense("宠物咖啡馆隔壁的永辉超市买面包 18元").category, "groceries");
});

test("supermarket bread stays groceries and receipt addresses do not describe the purchase", () => {
  assert.equal(parseNaturalExpense("在沃尔玛买面包 18元").category, "groceries");
  assert.equal(parseNaturalExpense("瑞幸买面包 18元").category, "dining");
  assert.equal(parseNaturalExpense("在超市旁边喝咖啡 18元").category, "dining");
  assert.equal(parseNaturalExpense("在永辉超市附近吃蛋糕 18元").category, "dining");
  assert.equal(parseNaturalExpense("永辉超市门口自提面包 18元").category, "groceries");
  assert.equal(parseNaturalExpense("永辉超市门口喝咖啡 18元").category, "dining");
  assert.equal(inferReceiptDetails("沃尔玛\r\n门店地址：交通路 8 号\r\n实付 18.00").category, "groceries");
  assert.equal(inferReceiptDetails("红旗连锁\n成都市交通路 8 号\n地址：航空港高铁站\n实付 18.00").category, "groceries");
  assert.equal(parseNaturalExpense("交通 18元").category, "transport");
});

test("parseNaturalExpense extracts amount, date, merchant, and category from Chinese sentences", () => {
  const r1 = parseNaturalExpense("在红旗连锁买菜花了68.5元", "2026-12-01");
  assert.equal(r1.amountCents, 6850);
  assert.equal(r1.category, "groceries");
  assert.equal(r1.merchant, "红旗连锁");
  assert.equal(r1.date, "2026-12-01");

  const r2 = parseNaturalExpense("昨天吃火锅 248", "2026-12-01");
  assert.equal(r2.amountCents, 24800);
  assert.equal(r2.category, "dining");
  assert.equal(r2.date, "2026-11-30");

  const r3 = parseNaturalExpense("2026-11-25 交电费150元", "2026-12-01");
  assert.equal(r3.amountCents, 15000);
  assert.equal(r3.category, "utilities");
  assert.equal(r3.date, "2026-11-25");
});

test("BUDGET_PRESETS and suggestSmartAllocations always total 100%", () => {
  for (const preset of BUDGET_PRESETS) {
    const sum = Object.values(preset.allocations).reduce((a, b) => a + b, 0);
    assert.equal(sum, 100, `preset ${preset.id} must sum to 100`);
  }
  const suggested = suggestSmartAllocations(
    { ...createEmptyCategoryTotals(), groceries: 200000, dining: 120000, transport: 30000, household: 40000, utilities: 50000, medical: 10000 },
    DEFAULT_ALLOCATIONS,
  );
  const sum = Object.values(suggested).reduce((a, b) => a + b, 0);
  assert.equal(sum, 100);
  assert.ok(suggested.groceries > suggested.medical);
});

test("smart allocation gives newly used categories a share while leaving unused zero categories alone", () => {
  const empty = createEmptyCategoryTotals();
  const selected = suggestSmartAllocations({ ...empty, pets: 10000 }, { ...empty, groceries: 100 });
  assert.equal(selected.pets, 70);
  assert.equal(selected.groceries, 30);
  assert.equal(selected.electronics, 0);
});

test("analyzeSpendingInsights predicts pace and flags over-budget categories", () => {
  const household: Household = {
    id: "h1",
    name: "成都之家",
    memberNames: ["爸爸", "妈妈"],
    householdSize: 3,
    defaultMonthlyBudgetCents: 500000,
    allocations: { ...DEFAULT_ALLOCATIONS },
    basket: DEFAULT_BASKET.map((item) => ({ ...item })),
  };
  const expenses: Expense[] = [
    { id: "e1", amountCents: 120000, category: "dining", memberName: "爸爸", merchant: "海底捞", note: "", date: "2026-12-02", receiptFingerprint: null, createdAt: "2026-12-02T10:00:00Z" },
    { id: "e2", amountCents: 80000, category: "groceries", memberName: "妈妈", merchant: "益民菜市", note: "", date: "2026-12-03", receiptFingerprint: null, createdAt: "2026-12-03T10:00:00Z" },
    { id: "e3", amountCents: 50000, category: "transport", memberName: "爸爸", merchant: "中石油", note: "", date: "2026-12-04", receiptFingerprint: null, createdAt: "2026-12-04T10:00:00Z" },
  ];
  const dashboard: Dashboard = {
    month: "2026-12",
    totalCents: 250000,
    budgetCents: 500000,
    remainingCents: 250000,
    expenseCount: 3,
    categoryTotals: { ...createEmptyCategoryTotals(), groceries: 80000, dining: 120000, transport: 50000 },
    memberTotals: { 爸爸: 170000, 妈妈: 80000 },
    recentExpenses: expenses,
  };

  const insights = analyzeSpendingInsights({
    month: "2026-12",
    dashboard,
    household,
    expenses,
    today: "2026-12-10",
  });
  assert.equal(insights.paceStatus, "over");
  assert.ok(insights.projectedCents !== null && insights.projectedCents > 500000);
  assert.ok(insights.items.some((item) => item.id === "cat-over"));
  assert.ok(insights.items.some((item) => item.id === "chengdu-basket"));

  const legacyAllocation = { ...createEmptyCategoryTotals(), groceries: 100 };
  const zeroBudgetCategory = analyzeSpendingInsights({
    month: "2026-12",
    today: "2026-12-10",
    dashboard: { ...dashboard, totalCents: 8000, categoryTotals: { ...createEmptyCategoryTotals(), pets: 8000 } },
    household: { ...household, allocations: legacyAllocation },
    expenses: [],
  });
  assert.equal(zeroBudgetCategory.items.find((item) => item.id === "cat-over")?.title, "「宠物开销」已超出分类预算 ¥80");
  assert.equal(zeroBudgetCategory.items.some((item) => item.id === "cat-top"), false);
});
