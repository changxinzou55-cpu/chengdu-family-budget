import { useEffect, useRef, useState, type FormEvent } from "react";
import { CATEGORY_LABELS, chinaDate, formatMoney, type Category, type Dashboard } from "../shared/domain";
import { calculateShoppingPlan, shoppingSearchTerms, taobaoSearchUrl, type ShoppingPlanFields } from "../shared/shopping-plan";
import { lookupShoppingPrices, shoppingPriceCategories, type OnlinePriceResult, type ShoppingPrice, type ShoppingPriceResult } from "../shared/shopping-prices";

const initialFields: ShoppingPlanFields = {
  item: "", price: "", income: "", spending: "", saved: "", reserve: "", deadline: "",
};

const promptExamples = ["5L 空气炸锅", "洗衣机", "书桌", "iPhone 17 512GB"];

const goalName = (price: ShoppingPrice) => price.item + " · " + price.spec;
const priceKey = (price: ShoppingPrice) => JSON.stringify([price.url, price.item, price.spec, price.cents]);
type PriceRequest = { prompt: string; immediate: boolean };

function PriceCards({ prices, selected, onSelect }: {
  prices: ShoppingPrice[]; selected: ShoppingPrice | null; onSelect: (price: ShoppingPrice) => void;
}) {
  return <div className="goal-quote-grid">{prices.map((price) => {
    const key = priceKey(price);
    const active = selected !== null && key === priceKey(selected);
    return <article className="goal-quote" key={key} data-selected={active}>
      <h3>{price.item}</h3>
      <span className="goal-spec">{price.spec}</span>
      <strong className="goal-price">{formatMoney(price.cents)}</strong>
      <a href={price.url} target="_blank" rel="noreferrer">{price.source} <span aria-hidden="true">↗</span></a>
      <time dateTime={price.date}>{price.date}</time>
      <button type="button" className="button button-secondary" aria-pressed={active}
        aria-label={goalName(price) + (active ? " 已用作目标价" : " 用作目标价")}
        onClick={() => onSelect(price)}>{active ? "已设为目标价" : "用作目标价"}</button>
    </article>;
  })}</div>;
}

function GoalIllustration() {
  return <svg className="goal-illustration" viewBox="0 0 290 180" fill="none" aria-hidden="true">
    <circle cx="169" cy="90" r="69" stroke="currentColor" opacity=".18" />
    <circle cx="169" cy="90" r="52" stroke="currentColor" opacity=".18" />
    <circle cx="169" cy="90" r="35" stroke="currentColor" opacity=".18" />
    <path d="M8 148C54 148 64 118 99 118C135 118 134 89 167 89C207 89 219 48 267 48" stroke="#e4cb92" strokeWidth="2" strokeDasharray="3 7" strokeLinecap="round" />
    <circle cx="43" cy="142" r="5" fill="#c5e1d1" />
    <circle cx="99" cy="118" r="5" fill="#c5e1d1" />
    <circle cx="169" cy="90" r="21" fill="#e4cb92" />
    <circle cx="169" cy="90" r="16" stroke="#264f42" strokeOpacity=".4" />
    <path d="m163 83 6 7 6-7m-6 7v8m-5-7h10m-10 3h10" stroke="#264f42" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M246 53V24l24 8-24 7" fill="#c5e1d1" fillOpacity=".18" stroke="#c5e1d1" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M74 57v12m-6-6h12M223 115v10m-5-5h10" stroke="#e4cb92" strokeLinecap="round" />
  </svg>;
}

const flexibleSpending: { category: Category; tip: string }[] = [
  { category: "dining", tip: "试着每周少点一两次外卖，用家里已有的食材做饭。" },
  { category: "entertainment", tip: "暂停不常用的会员，周末选一次免费活动。" },
  { category: "clothing", tip: "把非必需款先放进愿望清单，等换季再决定。" },
  { category: "electronics", tip: "推迟非必要的配件和升级，先用好手里的设备。" },
  { category: "travel", tip: "推迟可选的旅行，或者先改为近郊出行。" },
];

function lastCompleteMonth() {
  const [year, month] = chinaDate().slice(0, 7).split("-").map(Number);
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

function YuanField({ label, value, onChange, optional, positive, placeholder }: {
  label: string; value: string; onChange: (value: string) => void;
  optional?: boolean; positive?: boolean; placeholder: string;
}) {
  return <label>{label}<div className="input-prefix"><span>¥</span><input type="number" inputMode="decimal"
    min={positive ? "0.01" : "0"} max="1000000" step="0.01" value={value} placeholder={placeholder}
    onChange={(event) => onChange(event.target.value)} required={!optional} /></div></label>;
}

export function ShoppingPlan({ loadReference, searchOnline }: {
  loadReference: (month: string, signal: AbortSignal) => Promise<Dashboard>;
  searchOnline: (query: string, signal: AbortSignal) => Promise<OnlinePriceResult>;
}) {
  const [fields, setFields] = useState(initialFields);
  const [prompt, setPrompt] = useState("");
  const [priceRequest, setPriceRequest] = useState<PriceRequest | null>(null);
  const [searchResult, setSearchResult] = useState<{
    request: PriceRequest; local: ShoppingPriceResult; online: OnlinePriceResult | null;
  } | null>(null);
  const [browseCategory, setBrowseCategory] = useState("");
  const [appliedPrice, setAppliedPrice] = useState<ShoppingPrice | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [reference, setReference] = useState<Dashboard | null>(null);
  const [usedReference, setUsedReference] = useState(false);
  const itemInput = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const referenceMonth = lastCompleteMonth();
  useEffect(() => {
    const controller = new AbortController();
    void loadReference(referenceMonth, controller.signal).then((dashboard) => {
      if (!controller.signal.aborted) setReference(dashboard);
    }).catch(() => { /* The form also works with manually entered spending. */ });
    return () => controller.abort();
  }, [loadReference, referenceMonth]);

  useEffect(() => {
    if (!priceRequest) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const local = lookupShoppingPrices(priceRequest.prompt);
      const show = (online: OnlinePriceResult | null) => {
        if (!controller.signal.aborted) setSearchResult({ request: priceRequest, local, online });
      };
      const terms = shoppingSearchTerms(priceRequest.prompt);
      if (!terms) {
        show({ status: "ok", prices: [] });
        return;
      }
      show(null);
      void searchOnline(terms, controller.signal).then(show).catch(() => show({ status: "unavailable" }));
    }, priceRequest.immediate ? 0 : 750);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [priceRequest, searchOnline]);

  const update = (key: keyof ShoppingPlanFields, value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    setSubmitted(false);
    if (key === "item" || key === "price") setAppliedPrice(null);
    if (key === "spending") setUsedReference(false);
  };
  const lookup = (value: string, immediate: boolean) => {
    setPrompt(value);
    setBrowseCategory("");
    setPriceRequest(value.trim() ? { prompt: value.trim(), immediate } : null);
  };
  const applyPrice = (price: ShoppingPrice) => {
    const item = goalName(price).slice(0, 120);
    setFields((current) => ({ ...current, item, price: String(price.cents / 100) }));
    setAppliedPrice(price);
    setSubmitted(false);
  };
  const currentSearch = searchResult?.request === priceRequest ? searchResult : null;
  const localQuote = browseCategory ? lookupShoppingPrices(browseCategory) : currentSearch?.local;
  const online = currentSearch?.online;
  const onlinePrices = online?.status === "ok" ? online.prices : [];
  const promptSearchUrl = priceRequest && taobaoSearchUrl(shoppingSearchTerms(priceRequest.prompt));
  const onlineStatus = online?.status === "ok"
    ? (onlinePrices.length ? `找到 ${onlinePrices.length} 条淘宝报价` : "暂未找到有价格和商品链接的淘宝结果")
    : online?.status === "disabled" ? "淘宝联网查价尚未开通，仍可查看已收录的参考价"
    : online?.status === "unavailable" ? "淘宝暂时无法查价，可稍后重试" : "正在查询商品价格…";
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
  };
  const searchUrl = taobaoSearchUrl(fields.item);
  const result = submitted ? calculateShoppingPlan(fields) : null;
  const plan = result?.plan;
  const history = usedReference ? reference?.categoryTotals : null;
  const tips = history ? flexibleSpending
    .map((entry) => ({ ...entry, spent: history[entry.category] }))
    .filter(({ spent }) => spent > 0)
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 3) : [];

  return <div className="shopping-workspace">
    <header className="goal-hero">
      <GoalIllustration />
      <div className="goal-hero-content">
        <p className="eyebrow goal-kicker">蓉城家账 <span aria-hidden="true">/</span> 愿望清单</p>
        <h1>购物攒钱计划</h1>
        <p className="goal-intro">输入商品和规格，停下后自动查价，再选一个价格来做攒钱计划。</p>
        <form className="goal-prompt" onSubmit={(event) => { event.preventDefault(); if (!composing.current) lookup(prompt, true); }}>
          <label htmlFor="goal-prompt"><span>你想买什么？</span></label>
          <div className="goal-prompt-row">
            <input id="goal-prompt" value={prompt} maxLength={180}
              onCompositionStart={() => { composing.current = true; setPriceRequest(null); }}
              onCompositionEnd={(event) => { composing.current = false; lookup(event.currentTarget.value, false); }}
              onChange={(event) => {
                if (composing.current) setPrompt(event.target.value);
                else lookup(event.target.value, false);
              }} placeholder="例如：米家空气炸锅 5L" required />
            <button className="button goal-lookup" type="submit" disabled={!prompt.trim()}>立即查价</button>
          </div>
          <div className="goal-examples"><span>试试</span>{promptExamples.map((example) =>
            <button key={example} type="button" onClick={() => lookup(example, true)}>{example}</button>)}</div>
        </form>
      </div>
    </header>
    <div className="goal-status" role="status">{appliedPrice && "已填入目标价：" + goalName(appliedPrice) + "。"}</div>
    {priceRequest && <section className="panel goal-quotes" aria-label="商品查价结果">
      <div className="goal-quotes-heading">
        <div><h2>淘宝在线报价</h2><p className="shopping-hint" role="status">{onlineStatus}</p></div>
        {promptSearchUrl && <a className="button button-secondary taobao-link" href={promptSearchUrl} target="_blank" rel="noreferrer">去淘宝搜 <span aria-hidden="true">↗</span></a>}
      </div>
      {onlinePrices.length > 0 && <>
        <p className="shopping-hint">来自淘宝联盟商品库。请核对规格、优惠条件与运费，实际价格以结算页为准。</p>
        <PriceCards prices={onlinePrices} selected={appliedPrice} onSelect={applyPrice} />
      </>}
    </section>}
    {localQuote && (localQuote.kind !== "missing" || onlinePrices.length === 0) && <section className="panel goal-quotes" aria-label="已收录参考价">
      {localQuote.kind === "missing" ? <div className="goal-missing">
        <div><h2>暂未收录这款的参考价</h2>
          <p>可以看看同类商品的样例，或手动填写核对后的到手价。</p></div>
        <div className="goal-missing-actions">
          <label>按品类看样例
            <select value="" onChange={(event) => setBrowseCategory(event.target.value)}>
              <option value="" disabled>选择商品品类</option>
              {shoppingPriceCategories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <button type="button" className="button button-secondary" onClick={() => itemInput.current?.focus()}>手动填写目标</button>
        </div>
      </div> : <>
        <div className="goal-quotes-heading">
          <div><p className="eyebrow">{localQuote.kind === "category" ? "已收录 · 同类样例价" : "已收录 · 商品参考价"}</p><h2>{localQuote.label}</h2></div>
          <p>以下价格按所示日期收录，可选一款作为攒钱目标。</p>
        </div>
        <PriceCards prices={localQuote.prices} selected={appliedPrice} onSelect={applyPrice} />
      </>}
    </section>}
    <div className="shopping-grid">
      <form className="panel expense-form shopping-form" onSubmit={submit}>
        <div className="shopping-panel-heading"><p className="eyebrow">02 · 设定预算</p><h2>每月能留多少？</h2></div>
        <div className="shopping-search">
          <label>商品名称<input ref={itemInput} value={fields.item} onChange={(event) => update("item", event.target.value)}
            maxLength={120} placeholder="从参考价带入，或手动填写" required /></label>
          {searchUrl
            ? <a className="button button-secondary taobao-link" href={searchUrl} target="_blank" rel="noreferrer">去淘宝搜<span aria-hidden="true">↗</span></a>
            : <button className="button button-secondary taobao-link" type="button" disabled>去淘宝搜<span aria-hidden="true">↗</span></button>}
        </div>
        <p className="shopping-hint">可以按实际优惠和运费调整目标价。淘宝搜索只使用上方商品名称。</p>
        <div className="form-grid">
          <YuanField label="商品到手价（元）" value={fields.price} onChange={(value) => update("price", value)} placeholder="1999" positive />
          <YuanField label="月到手收入（元）" value={fields.income} onChange={(value) => update("income", value)} placeholder="8000" positive />
        </div>
        <div className="form-grid">
          <YuanField label="平时月开销（元）" value={fields.spending} onChange={(value) => update("spending", value)} placeholder="5500" />
          <YuanField label="每月额外预留（选填）" value={fields.reserve} onChange={(value) => update("reserve", value)} optional placeholder="500" />
        </div>
        {reference && reference.expenseCount > 0 && <div className="shopping-reference">
          <button type="button" className="button button-secondary" disabled={usedReference} onClick={() => {
            update("spending", String(reference.totalCents / 100));
            setUsedReference(true);
          }}>{usedReference ? "已填入上月家庭支出" : "填入上月家庭支出"} · {formatMoney(reference.totalCents)}</button>
        </div>}
        <p className="shopping-hint">收入和开销请用同一范围（个人或全家）。月开销要包含房租、还款等固定支出；如果账本漏记了开销，填入后请补足。额外预留可用于应急。</p>
        <div className="form-grid">
          <YuanField label="为此已攒（选填）" value={fields.saved} onChange={(value) => update("saved", value)} optional placeholder="0" />
          <label>想在几个月内买（选填）<input type="number" inputMode="numeric" min="1" max="60" step="1"
            value={fields.deadline} onChange={(event) => update("deadline", event.target.value)} placeholder="3" /></label>
        </div>
        {result?.error && <p className="form-error" role="alert">{result.error}</p>}
        <button className="button button-primary" type="submit">生成攒钱计划</button>
        <p className="shopping-hint">联网查价仅发送商品搜索词。收入和计划在此页计算，不写入家庭账本。</p>
      </form>
      <section className="panel shopping-result" aria-live="polite" aria-label="攒钱计划结果">
        <div className="shopping-panel-heading"><p className="eyebrow">03 · 攒钱路线</p><h2>{plan ? plan.item : "一步步攒到手"}</h2></div>
        {plan ? <>
          <div className="shopping-target">
            <div><span>已攒 {formatMoney(Math.min(plan.saved, plan.price))} / {formatMoney(plan.price)}</span>
              <strong>{Math.floor(Math.min(plan.saved, plan.price) / plan.price * 100)}%</strong></div>
            <progress aria-label="当前攒钱进度" value={Math.min(plan.saved, plan.price)} max={plan.price} />
          </div>
          <dl className="shopping-metrics">
            <div><dt>还差</dt><dd>{formatMoney(plan.remaining)}</dd></div>
            <div><dt>每月建议存</dt><dd>{formatMoney(plan.monthlyTransfer)}</dd></div>
            <div><dt>按现开销预计</dt><dd>{plan.months === 0 ? "已攒够" : plan.months === null ? "暂算不出" : plan.months > 120 ? "超过 10 年" : plan.months + " 个月"}</dd></div>
          </dl>
          {plan.remaining > 0 && <div className="shopping-advice">
            {plan.monthlyBalance < 0
              ? <p>扣掉开销和预留后，每月还差 <strong>{formatMoney(-plan.monthlyBalance)}</strong>。建议先让收支平衡，再为商品存钱。</p>
              : plan.monthlyTransfer === 0
                ? <p>扣掉开销和预留后，暂时没有余额可存。先找一笔可推迟的开销，或改选价格更低的商品。</p>
                : <p>发薪时先把 <strong>{formatMoney(plan.monthlyTransfer)}</strong> 转到单独的攒钱账户；最后一个月只需补足余款。</p>}
            {plan.requiredMonthly !== null && plan.spendingLimit !== null && <p>
              想在 {fields.deadline} 个月内买到，每月需存 <strong>{formatMoney(plan.requiredMonthly)}</strong>。
              {plan.spendingLimit < 0 || (plan.spendingLimit === 0 && plan.requiredCut > 0)
                ? "按当前收入和预留，这个期限无法兼顾日常开销。建议延长时间或降低目标价。"
                : plan.requiredCut > 0
                  ? <>月开销需要再减少 <strong>{formatMoney(plan.requiredCut)}</strong>，控制在 <strong>{formatMoney(plan.spendingLimit)}</strong> 内。优先调整非必需支出。</>
                  : "按当前开销和预留，这个期限可以达到。"}
            </p>}
          </div>}
          {plan.remaining > 0 && <div className="shopping-tips">
            <h3>{tips.length > 0 ? "可以先看看这些开销" : "从一项可选开销开始"}</h3>
            <ul>{tips.length > 0
              ? tips.map(({ category, spent, tip }) => <li key={category}><strong>{CATEGORY_LABELS[category]} · 上月 {formatMoney(spent)}</strong>{tip}</li>)
              : <li>先给外卖、闲置会员或冲动购物设一个小上限。房租、还款、医疗和应急金继续照常预留。</li>}</ul>
          </div>}
          <p className="shopping-hint">估算假设收入和开销每月相近。价格或收支变了，可以重新计算。</p>
        </> : <div className="goal-route-preview">
          <p>填好目标价和收支，这里就会算出你的攒钱路线。</p>
          <ol>
            <li><strong>还差多少钱</strong><span>目标价扣掉已经攒下的金额</span></li>
            <li><strong>每月能攒多少</strong><span>用到手收入扣除日常开销和预留金</span></li>
            <li><strong>多久能买到</strong><span>有目标期限时，也会算出还要少花多少</span></li>
          </ol>
        </div>}
      </section>
    </div>
  </div>;
}
