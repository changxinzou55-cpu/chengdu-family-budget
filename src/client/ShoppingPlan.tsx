import { useEffect, useState, type FormEvent } from "react";
import { CATEGORY_LABELS, chinaDate, formatMoney, type Category, type Dashboard } from "../shared/domain";
import { calculateShoppingPlan, taobaoSearchUrl, type ShoppingPlanFields } from "../shared/shopping-plan";

const initialFields: ShoppingPlanFields = {
  item: "", price: "", income: "", spending: "", saved: "", reserve: "", deadline: "",
};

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

export function ShoppingPlan({ loadReference }: {
  loadReference: (month: string, signal: AbortSignal) => Promise<Dashboard>;
}) {
  const [fields, setFields] = useState(initialFields);
  const [submitted, setSubmitted] = useState(false);
  const [reference, setReference] = useState<Dashboard | null>(null);
  const [usedReference, setUsedReference] = useState(false);
  const referenceMonth = lastCompleteMonth();
  useEffect(() => {
    const controller = new AbortController();
    void loadReference(referenceMonth, controller.signal).then((dashboard) => {
      if (!controller.signal.aborted) setReference(dashboard);
    }).catch(() => { /* The form also works with manually entered spending. */ });
    return () => controller.abort();
  }, [loadReference, referenceMonth]);

  const update = (key: keyof ShoppingPlanFields, value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    setSubmitted(false);
    if (key === "spending") setUsedReference(false);
  };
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

  return <>
    <div className="page-title"><div><p className="eyebrow">GOAL · SAVINGS</p><h1>购物攒钱计划</h1>
      <p className="page-note">先算清每月能存多少，再决定什么时候买。</p></div></div>
    <div className="shopping-grid">
      <form className="panel expense-form shopping-form" onSubmit={submit}>
        <div className="shopping-panel-heading"><p className="eyebrow">01 · 设定目标</p><h2>想买什么？</h2></div>
        <div className="shopping-search">
          <label>商品名称<input value={fields.item} onChange={(event) => update("item", event.target.value)}
            maxLength={120} placeholder="例如：降噪耳机、小米扫地机器人" required /></label>
          {searchUrl
            ? <a className="button button-secondary taobao-link" href={searchUrl} target="_blank" rel="noreferrer">去淘宝搜<span aria-hidden="true">↗</span></a>
            : <button className="button button-secondary taobao-link" type="button" disabled>去淘宝搜<span aria-hidden="true">↗</span></button>}
        </div>
        <p className="shopping-hint">淘宝会在新窗口打开。确认规格、优惠和运费后，把预计实付价填在下面。</p>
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
        <p className="shopping-hint">收入和计划只在当前页面计算，不写入家庭账本。淘宝搜索只使用商品名称。</p>
      </form>
      <section className="panel shopping-result" aria-live="polite" aria-label="攒钱计划结果">
        <div className="shopping-panel-heading"><p className="eyebrow">02 · 攒钱路线</p><h2>{plan ? plan.item : "一步步攒到手"}</h2></div>
        {plan ? <>
          <div className="shopping-target">
            <span>已攒 {formatMoney(Math.min(plan.saved, plan.price))} / {formatMoney(plan.price)}</span>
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
        </> : <p className="shopping-placeholder">填完目标价和收支，这里会给出每月建议存款、预计用时，以及赶上目标期限需要调整的开销。</p>}
      </section>
    </div>
  </>;
}
