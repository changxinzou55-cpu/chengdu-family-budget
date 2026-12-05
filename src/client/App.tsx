import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { sha256 } from "@noble/hashes/sha2.js";
import { createWorker } from "tesseract.js";
import {
  CATEGORIES,
  CATEGORY_ICONS,
  CATEGORY_LABELS,
  DEFAULT_ALLOCATIONS,
  DEFAULT_BASKET,
  allocateBudget,
  chinaDate,
  estimateBasket,
  formatMoney,
  getMonthDayCount,
  monthDayMetrics,
  moneyToCents,
  nextCalendarMonth,
  type BasketItem,
  type Category,
  type Dashboard,
  type Expense,
  type Household,
  type RecurringExpense,
} from "../shared/domain";
import { parseReceiptAmount } from "../shared/receipt-parser";
import type { OnlinePriceResult } from "../shared/shopping-prices";
import { ScanTaskController, type ScanTaskToken } from "../shared/scan-task";
import {
  BUDGET_PRESETS,
  analyzeSpendingInsights,
  classifyExpenseText,
  inferReceiptDetails,
  parseNaturalExpense,
  suggestSmartAllocations,
} from "../shared/smart-assistant";
import { ShoppingPlan } from "./ShoppingPlan";
import { createRecurringExpenseId } from "./recurring-expense-id";

type Page = "overview" | "expenses" | "scan" | "budget" | "savings" | "family";
type Notice = { kind: "success" | "error" | "info"; text: string };
type ExpenseDraft = {
  amount: string;
  category: Category;
  memberName: string;
  merchant: string;
  note: string;
  date: string;
  receiptFingerprint: string | null;
};
type RecurringDraft = {
  id: string;
  name: string;
  amount: string;
  category: Category;
  memberName: string;
  dayOfMonth: string;
  startMonth: string;
};

const navItems: Array<{ id: Page; label: string; icon: string }> = [
  { id: "overview", label: "总览", icon: "home" },
  { id: "expenses", label: "支出明细", icon: "list" },
  { id: "scan", label: "票据识别", icon: "scan" },
  { id: "budget", label: "预算参考", icon: "chart" },
  { id: "savings", label: "攒钱计划", icon: "target" },
  { id: "family", label: "家庭设置", icon: "people" },
];

function localMonth() {
  return chinaDate().slice(0, 7);
}

function readCode() {
  try {
    return localStorage.getItem("rongcheng-family-code") ?? "";
  } catch {
    return "";
  }
}

async function api<T>(path: string, code: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (code) headers.set("Authorization", `Bearer ${code}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(path, { ...init, headers });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => ({})) as { error?: string; code?: string } & T;
  if (!response.ok) {
    const error = new Error(payload.error ?? "请求失败") as Error & { status?: number; code?: string };
    error.status = response.status;
    error.code = payload.code;
    throw error;
  }
  return payload;
}

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9" /><path d="M9 20v-6h6v6" /></>,
    list: <><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></>,
    scan: <><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2" /><path d="M4 12h16" /></>,
    chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 5-7" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
    people: <><circle cx="9" cy="8" r="3" /><path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    camera: <><path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" /><circle cx="12" cy="13" r="3" /></>,
    download: <><path d="M12 3v12m-5-5 5 5 5-5" /><path d="M5 17v4h14v-4" /></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9a7 7 0 0 1 11.8-2L20 12M4 12l2.6 5a7 7 0 0 0 11.8-2" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6" /><path d="M10 11v5m4-5v5" /></>,
    edit: <><path d="m4 16-.8 4.8L8 20l11-11a2.8 2.8 0 0 0-4-4L4 16Z" /><path d="m13.5 6.5 4 4" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    alert: <><path d="M12 3 2.8 19h18.4L12 3Z" /><path d="M12 9v4m0 3h.01" /></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.spark}</svg>;
}

function PageTitle({ eyebrow, title, note, right }: { eyebrow: string; title: string; note?: string; right?: ReactNode }) {
  return <div className="page-title"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{note && <p className="page-note">{note}</p>}</div>{right}</div>;
}

function NoticeBar({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  if (!notice) return null;
  return <div className={`notice notice-${notice.kind}`} role="status"><span>{notice.text}</span><button className="icon-button" aria-label="关闭提示" onClick={onClose}><Icon name="close" size={16} /></button></div>;
}

function Onboarding({ onConnected }: { onConnected: (code: string, household: Household, created: boolean) => void }) {
  const [mode, setMode] = useState<"create" | "join">("create");
  const [name, setName] = useState("我们的家");
  const [householdSize, setHouseholdSize] = useState(2);
  const [memberNames, setMemberNames] = useState(["我", "家人"]);
  const [monthlyBudget, setMonthlyBudget] = useState("5000");
  const [accessCode, setAccessCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const changeSize = (size: number) => {
    setHouseholdSize(size);
    setMemberNames((current) => Array.from({ length: size }, (_, index) => current[index] ?? `家人${index + 1}`));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "create") {
        const result = await api<{ household: Household; accessCode: string }>("/api/households", "", {
          method: "POST",
          body: JSON.stringify({ name, householdSize, memberNames, monthlyBudget }),
        });
        onConnected(result.accessCode, result.household, true);
      } else {
        const result = await api<{ household: Household }>("/api/households/join", "", {
          method: "POST",
          body: JSON.stringify({ accessCode }),
        });
        onConnected(accessCode.trim(), result.household, false);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "暂时无法连接，请稍后再试");
    } finally {
      setLoading(false);
    }
  };

  return <main className="welcome-screen"><div className="welcome-card">
    <div className="brand-lockup"><div className="brand-mark"><span>蓉</span></div><div><strong>蓉城家账</strong><small>RONGCHENG FAMILY LEDGER</small></div></div>
    <div className="welcome-copy"><p className="eyebrow">把日常，记得明白</p><h1>一家人的开销，<br />一起好好打理。</h1><p>简单记下每一笔，慢慢找到适合自己家的节奏。</p></div>
    <div className="mode-switch" role="tablist"><button className={mode === "create" ? "active" : ""} onClick={() => setMode("create")} role="tab" aria-selected={mode === "create"}>创建家庭</button><button className={mode === "join" ? "active" : ""} onClick={() => setMode("join")} role="tab" aria-selected={mode === "join"}>加入已有家庭</button></div>
    <form className="welcome-form" onSubmit={submit}>
      {mode === "create" ? <>
        <label>家庭名称<input maxLength={40} value={name} onChange={(event) => setName(event.target.value)} required /></label>
        <label>家庭人数<select value={householdSize} onChange={(event) => changeSize(Number(event.target.value))}>{Array.from({ length: 20 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1} 人</option>)}</select></label>
        <div className="member-fields"><span className="field-label">成员称呼</span><div className="member-input-grid">{memberNames.map((member, index) => <input aria-label={`成员${index + 1}`} key={index} maxLength={24} value={member} onChange={(event) => setMemberNames((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} required />)}</div></div>
        <label>每月预算（元）<div className="input-prefix"><span>¥</span><input type="number" min="0.01" max="1000000" step="0.01" value={monthlyBudget} onChange={(event) => setMonthlyBudget(event.target.value)} required /></div><small>示例预算，可随时按月调整。</small></label>
      </> : <label>家庭访问码<input className="code-input" autoComplete="off" placeholder="请输入 32 位家庭访问码" value={accessCode} onChange={(event) => setAccessCode(event.target.value)} required /></label>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary button-wide" disabled={loading}>{loading ? "正在连接…" : mode === "create" ? "创建我的家庭" : "加入家庭"}<Icon name="arrow" size={18} /></button>
    </form>
    <p className="privacy-line"><Icon name="lock" size={14} />家庭之间彼此独立，访问码只保存在你的设备上。</p>
  </div><div className="welcome-footnote">日常记账 · 仅供家庭内部使用</div></main>;
}

function App() {
  const [code, setCode] = useState(readCode);
  const [household, setHousehold] = useState<Household | null>(null);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>([]);
  const [month, setMonth] = useState(localMonth);
  const ledgerDate = useRef(chinaDate());
  const [page, setPage] = useState<Page>("overview");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [celebration, setCelebration] = useState<{ id: number; amount: string; category: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [expenseDraft, setExpenseDraft] = useState<ExpenseDraft | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [codeDialog, setCodeDialog] = useState("");

  const loadSavingsReference = useCallback(async (referenceMonth: string, signal: AbortSignal) => {
    const { dashboard } = await api<{ dashboard: Dashboard }>(`/api/dashboard?month=${encodeURIComponent(referenceMonth)}`, code, { signal });
    return dashboard;
  }, [code]);
  const searchShoppingPrices = useCallback((query: string, signal: AbortSignal) =>
    api<OnlinePriceResult>("/api/shopping-prices", code, { method: "POST", body: JSON.stringify({ query }), signal }), [code]);

  const load = useCallback(async () => {
    if (!code) return;
    setLoading(true);
    try {
      const [home, summary, list] = await Promise.all([
        api<{ household: Household }>("/api/household", code),
        api<{ dashboard: Dashboard }>(`/api/dashboard?month=${encodeURIComponent(month)}`, code),
        api<{ expenses: Expense[]; recurringExpenses: RecurringExpense[] }>(`/api/expenses?month=${encodeURIComponent(month)}`, code),
      ]);
      setHousehold(home.household);
      setDashboard(summary.dashboard);
      setExpenses(list.expenses);
      setRecurringExpenses(list.recurringExpenses);
    } catch (caught) {
      const error = caught as Error & { status?: number };
      if (error.status === 401) {
        localStorage.removeItem("rongcheng-family-code");
        setCode("");
        setHousehold(null);
      } else setNotice({ kind: "error", text: error.message || "读取家庭账本失败" });
    } finally {
      setLoading(false);
    }
  }, [code, month]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!code) return;
    const refreshIfVisible = (onlyOnNewDay: boolean) => {
      if (document.visibilityState !== "visible") return;
      const today = chinaDate();
      const previousDate = ledgerDate.current;
      ledgerDate.current = today;
      if (onlyOnNewDay && today === previousDate) return;
      const currentMonth = today.slice(0, 7);
      if (month === previousDate.slice(0, 7) && month !== currentMonth) setMonth(currentMonth);
      else void load();
    };
    const refresh = () => refreshIfVisible(false);
    const rollover = window.setInterval(() => refreshIfVisible(true), 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(rollover);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [code, load, month]);

  const connect = (nextCode: string, nextHousehold: Household, created: boolean) => {
    localStorage.setItem("rongcheng-family-code", nextCode);
    setCode(nextCode);
    setHousehold(nextHousehold);
    setRecurringExpenses([]);
    setCodeDialog(created ? nextCode : "");
    setPage("overview");
    setNotice({ kind: "success", text: created ? "家庭已创建。请先保存访问码，再开始记账。" : `已加入「${nextHousehold.name}」` });
  };

  const reload = async () => { await load(); };
  const saveExpense = async (draft: ExpenseDraft, id?: string) => {
    await api<{ expense: Expense }>(id ? `/api/expenses/${id}` : "/api/expenses", code, {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(draft),
    });
    setExpenseDraft(null);
    setEditingExpense(null);
    setNotice({ kind: "success", text: id ? "支出已更新" : "已记下一笔" });
    if (!id) {
      const cents = moneyToCents(draft.amount);
      setCelebration({ id: Date.now(), amount: cents ? formatMoney(cents) : `¥${draft.amount}`, category: CATEGORY_LABELS[draft.category] });
    }
    await reload();
  };

  const deleteExpense = async (expense: Expense) => {
    const planNote = expense.isRecurring ? "可在「固定支出」栏管理之后的自动记账。" : "";
    if (!window.confirm(`确定删除「${expense.merchant || CATEGORY_LABELS[expense.category]}」的 ${formatMoney(expense.amountCents)} 记录吗？${planNote}`)) return;
    try {
      await api(`/api/expenses/${expense.id}`, code, { method: "DELETE" });
      setNotice({ kind: "success", text: "支出记录已删除" });
      await reload();
    } catch (caught) {
      setNotice({ kind: "error", text: caught instanceof Error ? caught.message : "删除失败" });
    }
  };

  const saveRecurringExpense = async (draft: RecurringDraft, editing: boolean) => {
    await api(editing ? `/api/recurring-expenses/${draft.id}` : "/api/recurring-expenses", code, {
      method: editing ? "PUT" : "POST",
      body: JSON.stringify({ ...draft, dayOfMonth: Number(draft.dayOfMonth) }),
    });
    setNotice({ kind: "success", text: editing ? "固定支出已更新" : "固定支出已添加" });
    await reload();
  };

  const stopRecurringExpense = async (id: string) => {
    await api(`/api/recurring-expenses/${id}`, code, { method: "DELETE" });
    setNotice({ kind: "success", text: "已停止固定支出，历史记录已保留" });
    await reload();
  };

  const updateHousehold = async (next: Household) => {
    const result = await api<{ household: Household }>("/api/household", code, {
      method: "PUT",
      body: JSON.stringify({
        name: next.name,
        memberNames: next.memberNames,
        householdSize: next.householdSize,
        allocations: next.allocations,
        basket: next.basket,
      }),
    });
    setHousehold(result.household);
    setNotice({ kind: "success", text: "家庭设置已保存" });
    await reload();
  };

  if (!code || !household) {
    return <>
      <Onboarding onConnected={connect} />
      {codeDialog && <AccessCodeDialog code={codeDialog} onClose={() => setCodeDialog("")} />}
    </>;
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand-lockup"><div className="brand-mark"><span>蓉</span></div><div><strong>蓉城家账</strong><small>FAMILY LEDGER</small></div></div>
      <div className="household-badge"><span className="household-dot" /><div><small>当前家庭</small><strong>{household.name}</strong></div><span className="member-count">{household.householdSize}人</span></div>
      <nav className="side-nav" aria-label="主导航">{navItems.map((item) => <button key={item.id} className={`nav-item ${page === item.id ? "selected" : ""}`} onClick={() => setPage(item.id)}><Icon name={item.icon} /><span>{item.label}</span>{item.id === "scan" && <span className="nav-tag">本地</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-tip"><span className="tip-spark"><Icon name="spark" size={17} /></span><p>把每笔日常开销记下来，预算就更有方向。</p><button onClick={() => setPage("budget")}>看看预算参考 <Icon name="arrow" size={14} /></button></div><div className="sidebar-footer"><span>蓉城家账</span><span>为日常而记</span></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="topbar-family"><div className="mobile-brand-mark">蓉</div><div><span className="breadcrumb">家庭账本</span><strong>{household.name}</strong></div></div><div className="topbar-actions"><label className="month-picker"><span>账期</span><input type="month" aria-label="选择月份" value={month} onChange={(event) => { if (event.target.value) setMonth(event.target.value); }} /></label><button className="button button-primary top-add" onClick={() => setExpenseDraft(blankDraft(household))}><Icon name="plus" size={17} /><span>记一笔</span></button></div></header>
      <div className="content-wrap"><NoticeBar notice={notice} onClose={() => setNotice(null)} />
        {loading && !dashboard ? <div className="loading-state"><span className="spinner" />正在打开家庭账本…</div> : <div className="page-stage" key={page}>
          {page === "overview" && <OverviewPage month={month} household={household} dashboard={dashboard} expenses={expenses} onPage={setPage} onAdd={() => setExpenseDraft(blankDraft(household))} onEdit={setEditingExpense} onQuickSave={saveExpense} onQuickEdit={(draft) => setExpenseDraft(draft)} />}
          {page === "expenses" && <ExpensesPage month={month} expenses={expenses} household={household} onAdd={() => setExpenseDraft(blankDraft(household))} onEdit={setEditingExpense} onDelete={deleteExpense} fixedExpenses={<RecurringExpensesPanel plans={recurringExpenses} memberNames={household.memberNames} onSave={saveRecurringExpense} onStop={stopRecurringExpense} />} />}
          {page === "scan" && <ScanPage household={household} month={month} onSave={async (draft, id) => {
            const expenseMonth = draft.date.slice(0, 7);
            await saveExpense(draft, id);
            if (expenseMonth !== month) setNotice({ kind: "success", text: `已记入 ${expenseMonth} 月；当前仍显示 ${month} 月。` });
          }} onManual={() => setExpenseDraft(blankDraft(household))} />}
          {page === "budget" && <BudgetPage month={month} household={household} dashboard={dashboard} expenses={expenses} onSaveBudget={async (amount) => { await api(`/api/budgets/${month}`, code, { method: "PUT", body: JSON.stringify({ amount }) }); setNotice({ kind: "success", text: `${month} 月预算已更新` }); await reload(); }} onSaveHousehold={updateHousehold} />}
          {page === "savings" && <ShoppingPlan key={household.id} loadReference={loadSavingsReference} searchOnline={searchShoppingPrices} />}
          {page === "family" && <FamilyPage household={household} onSave={updateHousehold} onRevealCode={() => setCodeDialog("reveal")} onRotateCode={async () => {
            const result = await api<{ accessCode: string }>("/api/household/rotate-code", code, { method: "POST" });
            localStorage.setItem("rongcheng-family-code", result.accessCode);
            setCode(result.accessCode);
            setCodeDialog(result.accessCode);
            setNotice({ kind: "success", text: "访问码已重置。其他设备需要使用新访问码重新加入。" });
          }} onExport={async () => {
            try {
              const response = await fetch("/api/export.csv", { headers: { Authorization: `Bearer ${code}` } });
              if (!response.ok) throw new Error("导出失败，请稍后重试");
              const blob = await response.blob();
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a"); link.href = url; link.download = "蓉城家账-支出记录.csv"; link.click(); URL.revokeObjectURL(url);
              setNotice({ kind: "success", text: "账本 CSV 已导出" });
            } catch (caught) { setNotice({ kind: "error", text: caught instanceof Error ? caught.message : "导出失败" }); }
          }} onLeave={() => { if (window.confirm("仅从此设备移除访问码，不会删除家庭账本。确定继续吗？")) { localStorage.removeItem("rongcheng-family-code"); setCode(""); setHousehold(null); setDashboard(null); setExpenses([]); } }} />}
        </div>}
        <footer className="content-footer"><span>家庭日常账本 · 私密共享</span><span>所有金额均以人民币计</span></footer>
      </div>
    </main>
    <nav className="mobile-nav" aria-label="移动端主导航">{navItems.map((item) => <button key={item.id} className={page === item.id ? "active" : ""} onClick={() => setPage(item.id)}><Icon name={item.icon} size={19} /><span>{item.label}</span></button>)}</nav>
    {(expenseDraft || editingExpense) && <ExpenseModal key={editingExpense?.id ?? "new"} household={household} expense={editingExpense} draft={expenseDraft} onClose={() => { setExpenseDraft(null); setEditingExpense(null); }} onSave={saveExpense} />}
    {codeDialog && <AccessCodeDialog code={codeDialog === "reveal" ? code : codeDialog} onClose={() => setCodeDialog("")} />}
    {celebration && <CelebrationBurst key={celebration.id} amount={celebration.amount} category={celebration.category} onDone={() => setCelebration(null)} />}
  </div>;
}

function blankDraft(household: Household): ExpenseDraft {
  return { amount: "", category: "groceries", memberName: household.memberNames[0] ?? "我", merchant: "", note: "", date: chinaDate(), receiptFingerprint: null };
}

function AccessCodeDialog({ code, onClose }: { code: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(code !== "reveal");
  const value = code === "reveal" ? readCode() : code;
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); }
    catch { setCopied(false); }
  };
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="dialog code-dialog" role="dialog" aria-modal="true" aria-labelledby="code-title">
    <button className="dialog-close icon-button" onClick={onClose} aria-label="关闭"><Icon name="close" /></button><div className="dialog-icon"><Icon name="lock" size={23} /></div><p className="eyebrow">家庭访问权限</p><h2 id="code-title">访问码请妥善保管</h2><p>任何拿到访问码的人都能查看和修改这个家庭的账本。请只分享给可信任的家人，不要公开发送。</p>
    {revealed ? <div className="access-code-value">{value}</div> : <div className="access-code-hidden">••••••••••••••••••••••••••••••••</div>}
    <div className="dialog-actions">{!revealed ? <button className="button button-primary" onClick={() => setRevealed(true)}>我了解风险，显示访问码</button> : <button className="button button-primary" onClick={copy}><Icon name="copy" size={16} />{copied ? "已复制" : "复制访问码"}</button>}<button className="button button-secondary" onClick={onClose}>完成</button></div>
    {copied && <p className="copy-hint"><Icon name="check" size={15} />已复制到剪贴板，建议保存在安全的位置。</p>}
  </section></div>;
}

const BURST_PARTICLES = [
  { dx: -72, dy: -46, rot: -40, color: "#64b687", delay: 0 },
  { dx: -44, dy: -66, rot: 25, color: "#d4a94e", delay: 25 },
  { dx: -16, dy: -74, rot: -18, color: "#2b4252", delay: 40 },
  { dx: 18, dy: -72, rot: 35, color: "#64b687", delay: 20 },
  { dx: 48, dy: -62, rot: -30, color: "#d67b67", delay: 35 },
  { dx: 74, dy: -42, rot: 45, color: "#d4a94e", delay: 15 },
  { dx: -62, dy: 24, rot: 60, color: "#d4a94e", delay: 45 },
  { dx: 64, dy: 22, rot: -55, color: "#64b687", delay: 30 },
] as const;

function CelebrationBurst({ amount, category, onDone }: { amount: string; category: string; onDone: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 1550);
    return () => window.clearTimeout(timer);
  }, [onDone]);
  return (
    <div className="celebration-layer" aria-hidden="true">
      <div className="celebration-toast">
        <span className="celebration-check"><Icon name="check" size={14} /></span>
        <strong>{category} {amount}</strong>
        {BURST_PARTICLES.map((p, index) => (
          <span
            key={index}
            className="burst-particle"
            style={{
              ["--dx" as string]: `${p.dx}px`,
              ["--dy" as string]: `${p.dy}px`,
              ["--rot" as string]: `${p.rot}deg`,
              backgroundColor: p.color,
              animationDelay: `${p.delay}ms`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

function BudgetRing({ progress, over }: { progress: number; over: boolean }) {
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, progress));
  const offset = circumference - (clamped / 100) * circumference;
  return (
    <div className={`budget-ring ${over ? "over" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 60 60" width="56" height="56">
        <circle className="budget-ring-bg" cx="30" cy="30" r={radius} />
        <circle
          className="budget-ring-fill"
          cx="30"
          cy="30"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span>{clamped}%</span>
    </div>
  );
}

function AnimatedMoney({ cents }: { cents: number }) {
  const reducedMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [display, setDisplay] = useState(cents);
  const previousRef = useRef(cents);

  useEffect(() => {
    if (reducedMotion) {
      previousRef.current = cents;
      return;
    }
    const startValue = previousRef.current;
    if (startValue === cents) return;
    const duration = 420;
    const startTime = performance.now();
    let frameId = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startValue + (cents - startValue) * eased);
      setDisplay(next);
      if (t < 1) frameId = requestAnimationFrame(step);
      else previousRef.current = cents;
    };
    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [cents, reducedMotion]);

  return <>{formatMoney(reducedMotion ? cents : display)}</>;
}

function OverviewPage({ month, household, dashboard, expenses, onPage, onAdd, onEdit, onQuickSave, onQuickEdit }: {
  month: string; household: Household; dashboard: Dashboard | null; expenses: Expense[];
  onPage: (page: Page) => void; onAdd: () => void; onEdit: (expense: Expense) => void;
  onQuickSave: (draft: ExpenseDraft) => Promise<void>; onQuickEdit: (draft: ExpenseDraft) => void;
}) {
  const [quickInput, setQuickInput] = useState("");
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickError, setQuickError] = useState("");
  const parsedQuick = useMemo(() => (quickInput.trim() ? parseNaturalExpense(quickInput) : null), [quickInput]);
  const insights = useMemo(() => analyzeSpendingInsights({ month, dashboard, household, expenses }), [month, dashboard, household, expenses]);

  const totals = dashboard?.categoryTotals;
  const maxCategory = Math.max(1, ...CATEGORIES.map(({ id }) => totals?.[id] ?? 0));
  const metrics = monthDayMetrics(month);
  const remaining = dashboard?.remainingCents ?? 0;
  const allowance = metrics.allowanceDays > 0 ? Math.round(remaining / metrics.allowanceDays) : remaining;
  const allowanceLabel = metrics.period === "current" ? "剩余日均可用" : metrics.period === "future" ? "月均预算 / 天" : "当月日均预算";
  const progress = dashboard && dashboard.budgetCents > 0 ? Math.min(100, Math.round(dashboard.totalCents / dashboard.budgetCents * 100)) : 0;

  const buildQuickDraft = (): ExpenseDraft | null => {
    if (!parsedQuick || !parsedQuick.amount) return null;
    return {
      amount: parsedQuick.amount,
      category: parsedQuick.category,
      memberName: household.memberNames[0] ?? "我",
      merchant: parsedQuick.merchant,
      note: parsedQuick.note,
      date: parsedQuick.date,
      receiptFingerprint: null,
    };
  };

  const submitQuick = async (event: FormEvent) => {
    event.preventDefault();
    const draft = buildQuickDraft();
    if (!draft) {
      setQuickError("请包含金额，例如：红旗连锁买菜 68.5元");
      return;
    }
    setQuickSaving(true);
    setQuickError("");
    try {
      await onQuickSave(draft);
      setQuickInput("");
    } catch (caught) {
      setQuickError(caught instanceof Error ? caught.message : "快记失败，请重试");
    } finally {
      setQuickSaving(false);
    }
  };

  return <>
    <PageTitle eyebrow="家庭账本 · OVERVIEW" title="今天的家用，心里有数。" note={`${month.replace("-", "年")}月 · 记录每一笔，预算更从容`} right={<button className="button button-secondary quick-scan" onClick={() => onPage("scan")}><Icon name="scan" size={16} />识别小票</button>} />
    <section className="smart-quick-card panel">
      <div className="smart-quick-head">
        <span className="smart-pill"><Icon name="spark" size={14} />一句话智能快记</span>
        <span className="smart-quick-hint">自动识别金额、成都常见商家、分类和昨天/前天日期</span>
      </div>
      <form className="smart-quick-form" onSubmit={(event) => void submitQuick(event)}>
        <input
          type="text"
          value={quickInput}
          onChange={(event) => { setQuickInput(event.target.value); setQuickError(""); }}
          placeholder="试试输入：红旗连锁买菜 68.5元 / 昨天吃火锅 248 / 交电费 150"
          aria-label="一句话智能记账"
        />
        <button type="submit" className="button button-primary" disabled={quickSaving || !parsedQuick?.amount}>
          <Icon name="check" size={15} />{quickSaving ? "记录中…" : "一键记账"}
        </button>
        {parsedQuick?.amount && (
          <button
            type="button"
            className="button button-secondary"
            onClick={() => { const draft = buildQuickDraft(); if (draft) { onQuickEdit(draft); setQuickInput(""); } }}
          >
            核对细节
          </button>
        )}
      </form>
      {parsedQuick && (
        <div className="smart-preview-chips">
          <span className={`preview-chip ${parsedQuick.amountCents ? "chip-strong" : "chip-muted"}`}>
            {parsedQuick.amountCents ? `金额 ${formatMoney(parsedQuick.amountCents)}` : "未识别到金额"}
          </span>
          <span className="preview-chip chip-cat">
            分类 · {CATEGORY_LABELS[parsedQuick.category]}{parsedQuick.categoryReason ? `（${parsedQuick.categoryReason}）` : ""}
          </span>
          {parsedQuick.merchant && <span className="preview-chip">商家 · {parsedQuick.merchant}</span>}
          <span className="preview-chip">日期 · {parsedQuick.date}</span>
        </div>
      )}
      {quickError && <p className="form-error">{quickError}</p>}
    </section>
    {!dashboard || dashboard.expenseCount === 0 ? <section className="empty-banner"><div className="empty-art"><span className="empty-art-circle" /><span className="empty-art-line" /><span className="empty-art-dot" /></div><div><p className="eyebrow">从第一笔开始</p><h2>这月还没有支出记录</h2><p>用上方一句话快记、手动记一笔，或拍下购物小票开始整理家庭开销。</p><div className="empty-actions"><button className="button button-primary" onClick={onAdd}><Icon name="plus" size={16} />记下第一笔</button><button className="text-button" onClick={() => onPage("scan")}>用小票识别 <Icon name="arrow" size={15} /></button></div></div><div className="empty-budget-note"><span>本月参考预算</span><strong><AnimatedMoney cents={dashboard?.budgetCents ?? household.defaultMonthlyBudgetCents} /></strong><small>可在预算页调整</small></div></section> : <section className="overview-grid">
      <article className="summary-card summary-main"><div className="summary-top"><span className="summary-label">本月已记支出</span><BudgetRing progress={progress} over={remaining < 0} /></div><strong className="summary-amount"><AnimatedMoney cents={dashboard.totalCents} /></strong><div className="summary-progress"><div className="progress-label"><span>预算使用</span><span>{progress}%</span></div><div className="progress-track"><span style={{ width: `${progress}%` }} className={remaining < 0 ? "over" : "progress-shimmer"} /></div></div><div className="summary-bottom"><span>月预算 {formatMoney(dashboard.budgetCents)}</span><span className={remaining < 0 ? "status-over" : "status-good"}>{remaining < 0 ? `超出 ${formatMoney(Math.abs(remaining))}` : `还剩 ${formatMoney(remaining)}`}</span></div></article>
      <article className={`summary-card summary-allowance ${remaining < 0 ? "allowance-over" : ""}`}><div className="summary-top"><span className="summary-label">{allowanceLabel}</span><span className="allowance-icon"><Icon name="chart" size={18} /></span></div><strong className="summary-amount"><AnimatedMoney cents={allowance} /><small> / 天</small></strong><p>{metrics.period === "current" ? `本月还剩 ${metrics.daysRemainingInclusive} 天（含今天）` : metrics.period === "future" ? `按 ${metrics.daysInMonth} 天平均计算` : "过去月份按全月天数折算，仅供回看"}</p><div className="allowance-note">{remaining < 0 ? "当前已超预算；日均数值也会如实显示为负数。" : "按当前账面余额平摊，结合下方节奏预测更安心。"}</div></article>
    </section>}
    <section className="insights-panel panel">
      <div className="insights-header">
        <div>
          <span className="smart-pill"><Icon name="spark" size={14} />智能账本洞察</span>
          <h3>本月消费节奏与成都参考诊断</h3>
        </div>
        <span className={`pace-badge pace-${insights.paceStatus}`}>{insights.paceLabel}</span>
      </div>
      {dashboard && dashboard.expenseCount > 0 && metrics.period === "current" && (
        <div className="pace-compare">
          <div className="pace-meter">
            <div className="pace-meter-label"><span>时间进度</span><strong>{Math.round(insights.elapsedRatio * 100)}%</strong></div>
            <div className="progress-track"><span style={{ width: `${Math.min(100, Math.round(insights.elapsedRatio * 100))}%` }} className="pace-bar-time" /></div>
          </div>
          <div className="pace-meter">
            <div className="pace-meter-label"><span>预算消耗</span><strong>{Math.round(insights.spentRatio * 100)}%</strong></div>
            <div className="progress-track"><span style={{ width: `${Math.min(100, Math.round(insights.spentRatio * 100))}%` }} className={insights.paceStatus === "over" ? "pace-bar-over" : insights.paceStatus === "watch" ? "pace-bar-watch" : "pace-bar-good"} /></div>
          </div>
        </div>
      )}
      <div className="insights-grid">
        {insights.items.map((item, idx) => (
          <article className={`insight-card insight-${item.tone}`} key={item.id} style={{ animationDelay: `${idx * 65}ms` }}>
            <strong>{item.title}</strong>
            <p>{item.detail}</p>
          </article>
        ))}
      </div>
    </section>
    <div className="section-row"><div><p className="eyebrow">SPENDING SNAPSHOT</p><h2>支出分布</h2></div><button className="text-button" onClick={() => onPage("expenses")}>全部明细 <Icon name="arrow" size={15} /></button></div>
    <section className="overview-lower">
      <article className="panel category-panel"><div className="panel-heading"><div><h3>按分类</h3><span>显示本月有记录的分类</span></div><span className="panel-count">{dashboard?.expenseCount ?? 0} 笔</span></div>{dashboard?.expenseCount ? <div className="category-list">{CATEGORIES.filter(({ id }) => (totals?.[id] ?? 0) > 0).map(({ id, label }, idx) => {
        const amount = totals?.[id] ?? 0;
        return <div className="category-row" key={id} style={{ animationDelay: `${Math.min(idx, 6) * 45}ms` }}><div className={`category-icon category-${id}`}>{categoryIcon(id)}</div><div className="category-info"><div className="category-meta"><span>{label}</span><strong>{formatMoney(amount)}</strong></div><div className="category-track"><span style={{ width: `${Math.max(0, amount / maxCategory * 100)}%` }} /></div></div></div>;
      })}</div> : <div className="panel-empty"><span className="panel-empty-icon"><Icon name="chart" /></span><p>记下一笔后，这里会显示支出分类。</p></div>}</article>
      <article className="panel recent-panel"><div className="panel-heading"><div><h3>最近记录</h3><span>家庭最近的日常支出</span></div><button className="small-link" onClick={() => onPage("expenses")}>查看全部 <Icon name="arrow" size={14} /></button></div>{expenses.length ? <div className="recent-list">{expenses.slice(0, 5).map((expense) => <ExpenseRow key={expense.id} expense={expense} compact onEdit={onEdit} />)}</div> : <div className="panel-empty"><span className="panel-empty-icon"><Icon name="list" /></span><p>账本还是空的，添加第一笔日常支出吧。</p><button className="text-button" onClick={onAdd}>添加支出 <Icon name="arrow" size={15} /></button></div>}</article>
    </section>
    <div className="member-strip"><div className="member-strip-heading"><div><p className="eyebrow">SHARED AT HOME</p><h3>家庭成员</h3></div><span>共同记录，共同了解</span></div><div className="member-total-list">{household.memberNames.map((name, index) => <div className="member-total" key={name} style={{ animationDelay: `${index * 60}ms` }}><span className={`avatar avatar-${index % 4}`}>{name.slice(0, 1)}</span><div><span>{name}</span><strong>{formatMoney(dashboard?.memberTotals[name] ?? 0)}</strong></div></div>)}</div></div>
    <div className="overview-bottom-cta"><div><span className="cta-icon"><Icon name="camera" size={18} /></span><div><strong>手里有小票？</strong><span>在设备本地识别，核对后再记入账本。</span></div></div><button className="button button-secondary" onClick={() => onPage("scan")}>开始识别 <Icon name="arrow" size={15} /></button></div>
    <div className="overview-bottom-cta"><div><span className="cta-icon"><Icon name="target" size={18} /></span><div><strong>最近想买点什么？</strong><span>按你的收入和开销，算算多久能攒够。</span></div></div><button className="button button-secondary" onClick={() => onPage("savings")}>规划一下 <Icon name="arrow" size={15} /></button></div>
  </>;
}

function categoryIcon(category: Category) {
  return CATEGORY_ICONS[category];
}

function CategoryOptions() {
  return CATEGORIES.map(({ id, label, description }) =>
    <option key={id} value={id}>{label}（{description}）</option>);
}

function RecurringExpensesPanel({ plans, memberNames, onSave, onStop }: {
  plans: RecurringExpense[];
  memberNames: string[];
  onSave: (draft: RecurringDraft, editing: boolean) => Promise<void>;
  onStop: (id: string) => Promise<void>;
}) {
  const [editor, setEditor] = useState<{ draft: RecurringDraft; editing: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nameInput = useRef<HTMLInputElement>(null);
  const editingId = editor?.draft.id;
  useEffect(() => {
    if (editingId) nameInput.current?.focus();
  }, [editingId]);
  const currentMonth = localMonth();
  const monthlyTotal = plans.reduce((sum, plan) => sum + plan.amountCents, 0);
  const change = <K extends keyof RecurringDraft>(field: K, value: RecurringDraft[K]) => {
    setEditor((current) => current && { ...current, draft: { ...current.draft, [field]: value } });
  };
  const open = (plan?: RecurringExpense) => {
    const draft: RecurringDraft = plan
      ? { ...plan, amount: String(plan.amountCents / 100), dayOfMonth: String(plan.dayOfMonth), startMonth: "" }
      : { id: createRecurringExpenseId(), name: "", amount: "", category: "housing", memberName: memberNames[0], dayOfMonth: "1", startMonth: nextCalendarMonth(currentMonth) };
    setError("");
    setEditor({ draft, editing: Boolean(plan) });
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editor || busy) return;
    setBusy(true);
    setError("");
    try {
      await onSave(editor.draft, editor.editing);
      setEditor(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存失败，请重试");
    } finally {
      setBusy(false);
    }
  };
  const stop = async (plan: RecurringExpense) => {
    if (busy || !window.confirm(`停止「${plan.name}」以后月份的自动记账？已到期的记录会保留。`)) return;
    setBusy(true);
    setError("");
    try {
      await onStop(plan.id);
      if (editor?.draft.id === plan.id) setEditor(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "停止失败，请重试");
    } finally {
      setBusy(false);
    }
  };

  const draft = editor?.draft;
  return <section className="panel recurring-panel" aria-labelledby="recurring-heading">
    <div className="recurring-heading">
      <div><h2 id="recurring-heading">固定支出</h2><p>房租、保姆工资等到期自动记账，计入当月预算。</p></div>
      <button className="button button-secondary" disabled={busy} onClick={() => open()}><Icon name="plus" size={16} />添加固定支出</button>
    </div>
    {draft && <form className="expense-form recurring-form" onSubmit={submit} aria-label={editor.editing ? "编辑固定支出" : "新增固定支出"}>
      <fieldset className="recurring-fields" disabled={busy}>
        <label>项目名称<input ref={nameInput} value={draft.name} onChange={(event) => change("name", event.target.value)} placeholder="如：房租" maxLength={60} required /></label>
        <label>每月金额（元）<input type="number" min="0.01" max="1000000" step="0.01" value={draft.amount} onChange={(event) => change("amount", event.target.value)} required /></label>
        <label>支出分类<select value={draft.category} onChange={(event) => change("category", event.target.value as Category)}><CategoryOptions /></select></label>
        <label>家庭成员<select value={draft.memberName} onChange={(event) => change("memberName", event.target.value)}>{memberNames.map((name) => <option key={name}>{name}</option>)}</select></label>
        <label>每月记账日<input type="number" min="1" max="31" step="1" value={draft.dayOfMonth} onChange={(event) => change("dayOfMonth", event.target.value)} required /></label>
        {!editor.editing && <label>首次记账月份<input type="month" min={currentMonth} max="2100-12" value={draft.startMonth} onChange={(event) => change("startMonth", event.target.value)} required /></label>}
      </fieldset>
      <p className="recurring-hint">月份不足所选天数时，在当月最后一天记账。{editor.editing ? "修改只影响尚未记账的支出。" : "选本月且记账日已到时，保存后立即记账。"}</p>
      <div className="dialog-actions"><button className="button button-secondary" type="button" disabled={busy} onClick={() => { setEditor(null); setError(""); }}>取消</button><button className="button button-primary" disabled={busy}>{editor.editing ? "保存修改" : "添加项目"}</button></div>
    </form>}
    {error && <p className="form-error recurring-error" role="alert">{error}</p>}
    {plans.length > 0 && <>
      <p className="recurring-total">每月固定支出 <strong>{formatMoney(monthlyTotal)}</strong></p>
      <ul className="recurring-list">{plans.map((plan) => <li key={plan.id}>
        <div className="recurring-plan"><strong>{plan.name}</strong><span>{CATEGORY_LABELS[plan.category]} · {plan.memberName} · 每月 {plan.dayOfMonth} 日</span><span>下次 {plan.nextDate}</span></div>
        <strong className="recurring-amount">{formatMoney(plan.amountCents)}</strong>
        <div className="recurring-actions">
          <button className="icon-button" aria-label={`编辑 ${plan.name}`} disabled={busy} onClick={() => open(plan)}><Icon name="edit" size={16} /></button>
          <button className="text-button" aria-label={`停止 ${plan.name}`} disabled={busy} onClick={() => void stop(plan)}>停止</button>
        </div>
      </li>)}</ul>
    </>}
  </section>;
}

function ExpensesPage({ month, expenses, household, onAdd, onEdit, onDelete, fixedExpenses }: {
  month: string; expenses: Expense[]; household: Household; onAdd: () => void;
  onEdit: (expense: Expense) => void; onDelete: (expense: Expense) => void;
  fixedExpenses: ReactNode;
}) {
  const total = expenses.reduce((sum, expense) => sum + expense.amountCents, 0);
  const [filter, setFilter] = useState<"all" | Category>("all");
  const [memberFilter, setMemberFilter] = useState("all");
  const filtered = expenses.filter((expense) => (filter === "all" || expense.category === filter) && (memberFilter === "all" || expense.memberName === memberFilter));
  const byDate = useMemo(() => {
    const groups = new Map<string, Expense[]>();
    for (const expense of filtered) groups.set(expense.date, [...(groups.get(expense.date) ?? []), expense]);
    return [...groups.entries()];
  }, [filtered]);
  return <>
    <PageTitle eyebrow="LEDGER · EXPENSES" title="每一笔，都有迹可循。" note={`${month.replace("-", "年")}月 · ${expenses.length} 笔支出 · 共 ${formatMoney(total)}`} right={<button className="button button-primary" onClick={onAdd}><Icon name="plus" size={17} />记一笔</button>} />
    {fixedExpenses}
    <section className="panel expenses-panel"><div className="expense-filter-bar"><div className="filter-group"><label>分类<select value={filter} onChange={(event) => setFilter(event.target.value as "all" | Category)}><option value="all">全部分类</option><CategoryOptions /></select></label><label>成员<select value={memberFilter} onChange={(event) => setMemberFilter(event.target.value)}><option value="all">所有成员</option>{household.memberNames.map((name) => <option key={name}>{name}</option>)}</select></label></div><div className="expense-summary-mini"><span>筛选结果</span><strong>{formatMoney(filtered.reduce((sum, expense) => sum + expense.amountCents, 0))}</strong></div></div>
      {byDate.length ? <div className="dated-expenses">{byDate.map(([date, list], groupIdx) => <div className="date-group" key={date} style={{ animationDelay: `${Math.min(groupIdx, 6) * 55}ms` }}><div className="date-group-heading"><span>{formatDateLong(date)}</span><span>{formatMoney(list.reduce((sum, item) => sum + item.amountCents, 0))}</span></div>{list.map((expense) => <ExpenseRow key={expense.id} expense={expense} onEdit={onEdit} onDelete={onDelete} />)}</div>)}</div> : <div className="large-empty"><span className="empty-circle-icon"><Icon name="list" size={24} /></span><h3>{expenses.length ? "没有符合筛选条件的支出" : "这个月还没有支出"}</h3><p>{expenses.length ? "换个分类或成员看看。" : "先记下第一笔，之后的家庭开销会按时间整理在这里。"}</p>{!expenses.length && <button className="button button-primary" onClick={onAdd}><Icon name="plus" size={16} />添加支出</button>}</div>}
    </section>
    <p className="footnote-line"><Icon name="lock" size={14} />记录仅属于当前家庭；需要留存副本，可在家庭设置中导出 CSV。</p>
  </>;
}

function ExpenseRow({ expense, compact = false, onEdit, onDelete }: { expense: Expense; compact?: boolean; onEdit: (expense: Expense) => void; onDelete?: (expense: Expense) => void }) {
  return <div className={`expense-row ${compact ? "compact" : ""}`}><div className={`category-icon category-${expense.category}`}>{categoryIcon(expense.category)}</div><div className="expense-row-main"><strong>{expense.merchant || CATEGORY_LABELS[expense.category]}</strong><span>{expense.isRecurring ? "固定支出 · " : ""}{CATEGORY_LABELS[expense.category]} · {expense.memberName}{!compact && expense.note ? ` · ${expense.note}` : ""}</span></div><div className="expense-row-date">{formatDateShort(expense.date)}</div><strong className="expense-row-amount">−{formatMoney(expense.amountCents)}</strong><div className="row-actions"><button className="icon-button" aria-label="编辑支出" onClick={() => onEdit(expense)}><Icon name="edit" size={16} /></button>{onDelete && <button className="icon-button delete-button" aria-label="删除支出" onClick={() => onDelete(expense)}><Icon name="trash" size={16} /></button>}</div></div>;
}

function ExpenseModal({ household, expense, draft, onClose, onSave }: {
  household: Household; expense: Expense | null; draft: ExpenseDraft | null; onClose: () => void;
  onSave: (draft: ExpenseDraft, id?: string) => Promise<void>;
}) {
  const [form, setForm] = useState<ExpenseDraft>(() => expense ? {
    amount: (expense.amountCents / 100).toFixed(2), category: expense.category, memberName: expense.memberName,
    merchant: expense.merchant, note: expense.note, date: expense.date, receiptFingerprint: expense.receiptFingerprint,
  } : draft ?? blankDraft(household));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (field: keyof ExpenseDraft, value: string) => setForm((current) => ({ ...current, [field]: value }));
  const suggestion = useMemo(() => {
    const text = `${form.merchant} ${form.note}`.trim();
    if (!text) return null;
    const result = classifyExpenseText(text);
    if (!result.matchedKeyword || result.category === form.category) return null;
    return result;
  }, [form.merchant, form.note, form.category]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (moneyToCents(form.amount) === null) { setError("请输入有效金额，最多两位小数。"); return; }
    setSaving(true);
    try { await onSave(form, expense?.id); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "保存失败，请重试"); }
    finally { setSaving(false); }
  };
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="dialog expense-dialog" role="dialog" aria-modal="true" aria-labelledby="expense-dialog-title">
    <button className="dialog-close icon-button" onClick={onClose} aria-label="关闭"><Icon name="close" /></button><p className="eyebrow">家庭账本 · 支出</p><h2 id="expense-dialog-title">{expense ? "编辑支出" : "记下一笔"}</h2><p className="dialog-subtitle">金额和分类先记清楚，其他信息可以稍后补充。</p>
    <form onSubmit={submit} className="expense-form"><label>金额（元）<div className="input-prefix amount-input"><span>¥</span><input autoFocus type="number" min="0.01" max="1000000" step="0.01" placeholder="0.00" value={form.amount} onChange={(event) => set("amount", event.target.value)} required /></div></label><div className="form-grid"><label>支出分类<select value={form.category} onChange={(event) => set("category", event.target.value)}><CategoryOptions /></select></label><label>家庭成员<select value={form.memberName} onChange={(event) => set("memberName", event.target.value)}>{household.memberNames.map((name) => <option key={name}>{name}</option>)}</select></label></div><div className="form-grid"><label>日期<input type="date" value={form.date} onChange={(event) => set("date", event.target.value)} required /></label><label>商家（选填）<input maxLength={120} value={form.merchant} onChange={(event) => set("merchant", event.target.value)} placeholder="如：附近菜市场" /></label></div><label>备注（选填）<input maxLength={240} value={form.note} onChange={(event) => set("note", event.target.value)} placeholder="补充说明" /></label>{suggestion && <button type="button" className="smart-suggest-pill" onClick={() => set("category", suggestion.category)}><Icon name="spark" size={14} />检测到「{suggestion.matchedKeyword}」，推荐改为「{CATEGORY_LABELS[suggestion.category]}」· 点击应用</button>}{form.receiptFingerprint && <p className="receipt-linked"><Icon name="check" size={14} />此记录关联一张已确认的小票</p>}{error && <p className="form-error" role="alert">{error}</p>}<div className="dialog-actions"><button type="button" className="button button-secondary" onClick={onClose}>取消</button><button className="button button-primary" disabled={saving}>{saving ? "保存中…" : expense ? "保存修改" : "确认记账"}</button></div></form>
  </section></div>;
}

function ScanPage({ household, month, onSave, onManual }: {
  household: Household; month: string; onSave: (draft: ExpenseDraft, id?: string) => Promise<void>; onManual: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [ocrText, setOcrText] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<Category>("groceries");
  const [memberName, setMemberName] = useState(household.memberNames[0] ?? "");
  const [merchant, setMerchant] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(chinaDate());
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const [fingerprintPending, setFingerprintPending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<"idle" | "working" | "ready" | "error">("idle");
  const [message, setMessage] = useState("");
  const taskControllerRef = useRef(new ScanTaskController());
  const activeTaskRef = useRef<{ token: ScanTaskToken; timeoutId: number } | null>(null);
  const selectedFileRef = useRef<File | null>(null);
  const fileGenerationRef = useRef(0);
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const reselectRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => () => {
    const active = activeTaskRef.current;
    if (active) {
      window.clearTimeout(active.timeoutId);
      taskControllerRef.current.invalidate(active.token);
      activeTaskRef.current = null;
    } else {
      taskControllerRef.current.invalidate();
    }
    fileGenerationRef.current += 1;
    selectedFileRef.current = null;
  }, []);

  const invalidateActiveRun = () => {
    const active = activeTaskRef.current;
    if (active) {
      window.clearTimeout(active.timeoutId);
      if (activeTaskRef.current?.token === active.token) activeTaskRef.current = null;
      taskControllerRef.current.invalidate(active.token);
    } else {
      taskControllerRef.current.invalidate();
    }
  };

  const selectFile = async (selected: File | undefined) => {
    if (!selected) return;
    invalidateActiveRun();
    const generation = ++fileGenerationRef.current;
    selectedFileRef.current = null;
    setFile(null); setOcrText(""); setAmount(""); setFingerprint(null); setFingerprintPending(false); setMessage(""); setProgress(0);
    setCategory("groceries"); setMemberName(household.memberNames[0] ?? ""); setMerchant(""); setNote(""); setDate(chinaDate());
    if (!/^(image\/jpeg|image\/png|image\/webp)$/.test(selected.type)) { setMessage("请选择 JPEG、PNG 或 WebP 图片。"); setStatus("error"); return; }
    if (selected.size > 10 * 1024 * 1024) { setMessage("图片不能超过 10 MB，请先压缩后再试。"); setStatus("error"); return; }
    selectedFileRef.current = selected;
    setFile(selected); setStatus("idle"); setFingerprintPending(true);
    try {
      const digest = sha256(new Uint8Array(await selected.arrayBuffer()));
      if (generation !== fileGenerationRef.current || selectedFileRef.current !== selected) return;
      setFingerprint(Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join(""));
      setFingerprintPending(false);
    } catch {
      if (generation === fileGenerationRef.current && selectedFileRef.current === selected) {
        setFingerprintPending(false);
        setMessage("图片指纹计算失败。仍可手动填写，但这张小票暂不能检查重复。");
      }
    }
  };

  const runOCR = async () => {
    const selected = selectedFileRef.current;
    if (!selected) return;
    const generation = fileGenerationRef.current;
    const token = taskControllerRef.current.begin();
    setStatus("working"); setProgress(0); setMessage("识别在此设备本地进行，图片不会上传。");
    const timeoutId = window.setTimeout(() => {
      if (!taskControllerRef.current.invalidate(token)) return;
      if (activeTaskRef.current?.token === token) activeTaskRef.current = null;
      if (generation === fileGenerationRef.current && selectedFileRef.current === selected) {
        setStatus("error"); setMessage("识别超过 90 秒已停止。可重试，或直接手动填写。");
      }
    }, 90_000);
    activeTaskRef.current = { token, timeoutId };
    try {
      const worker = await createWorker("eng+chi_sim", 1, {
        workerPath: "/ocr/worker.min.js",
        corePath: "/ocr",
        langPath: "/ocr/lang",
        workerBlobURL: false,
        cacheMethod: "none",
        logger: ({ status: workerStatus, progress: workerProgress }) => {
          if (!taskControllerRef.current.isCurrent(token) || generation !== fileGenerationRef.current || selectedFileRef.current !== selected) return;
          if (workerStatus === "recognizing text") setProgress(Math.round(workerProgress * 100));
          else if (workerStatus) setMessage(workerStatus === "loading language traineddata" ? "正在加载本地中文识别数据…" : "正在准备本地识别…");
        },
      });
      if (!taskControllerRef.current.attach(token, worker)) return;
      if (generation !== fileGenerationRef.current || selectedFileRef.current !== selected) return;
      const image = await resizedImage(selected);
      if (!taskControllerRef.current.isCurrent(token) || generation !== fileGenerationRef.current || selectedFileRef.current !== selected) return;
      const { data } = await worker.recognize(image);
      if (!taskControllerRef.current.isCurrent(token) || generation !== fileGenerationRef.current || selectedFileRef.current !== selected) return;
      setOcrText(data.text);
      const parsed = parseReceiptAmount(data.text);
      const inferred = inferReceiptDetails(data.text);
      const autoNotes: string[] = [];
      if (inferred.merchant) { setMerchant(inferred.merchant); autoNotes.push(`商家「${inferred.merchant}」`); }
      if (inferred.date) { setDate(inferred.date); autoNotes.push(`日期 ${inferred.date}`); }
      if (inferred.categoryMatched) { setCategory(inferred.category); autoNotes.push(`分类「${CATEGORY_LABELS[inferred.category]}」`); }
      const autoHint = autoNotes.length ? `；已智能预填：${autoNotes.join("、")}` : "";
      if (parsed.status === "found" && parsed.amountCents !== null) {
        setAmount((parsed.amountCents / 100).toFixed(2));
        setMessage(`识别到候选金额 ${formatMoney(parsed.amountCents)}${autoHint}，请核对小票后再确认。`);
      } else if (parsed.status === "ambiguous") {
        setAmount(""); setMessage(`小票中有多个可能金额（${parsed.candidates.map((value) => formatMoney(value)).join("、")}）${autoHint}，请手动核对填写。`);
      } else {
        setAmount(""); setMessage(`没有找到明确的实付或合计金额${autoHint}。请查看识别文字并手动填写。`);
      }
      setStatus("ready");
    } catch {
      if (taskControllerRef.current.isCurrent(token) && generation === fileGenerationRef.current && selectedFileRef.current === selected) {
        setStatus("error"); setMessage("本地识别暂不可用。图片不会上传，可直接手动填写金额和商家。");
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (activeTaskRef.current?.token === token) activeTaskRef.current = null;
      const worker = taskControllerRef.current.finish(token);
      if (worker) await Promise.resolve().then(() => worker.terminate()).catch(() => undefined);
    }
  };

  const cancelOCR = () => {
    invalidateActiveRun();
    setStatus("idle"); setMessage("识别已取消。你可以重试或手动录入。");
  };
  const removeSelectedFile = () => {
    invalidateActiveRun();
    fileGenerationRef.current += 1;
    selectedFileRef.current = null;
    setFile(null); setOcrText(""); setAmount(""); setFingerprint(null); setFingerprintPending(false); setProgress(0);
    setCategory("groceries"); setMemberName(household.memberNames[0] ?? ""); setMerchant(""); setNote(""); setDate(chinaDate());
    setStatus("idle"); setMessage("");
  };
  const confirmExpense = async () => {
    if (savingRef.current) return;
    if (moneyToCents(amount) === null) { setMessage("请填写有效金额后再确认。小票不会自动保存为支出。"); return; }
    if (!date) { setMessage("请选择这笔支出的日期。"); return; }
    savingRef.current = true;
    setSaving(true);
    try {
      await onSave({ amount, category, memberName, merchant, note, date, receiptFingerprint: fingerprint });
      fileGenerationRef.current += 1;
      selectedFileRef.current = null;
      setFile(null); setOcrText(""); setAmount(""); setMerchant(""); setNote(""); setDate(chinaDate()); setFingerprint(null); setFingerprintPending(false); setStatus("idle"); setMessage("已确认并记入支出。");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "保存失败，请重试");
      setStatus("error");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return <>
    <PageTitle eyebrow="RECEIPT · ON-DEVICE OCR" title="小票先识别，再由你确认。" note="识别在当前设备本地运行。未确认之前，不会写入家庭账本。" right={<span className="local-badge"><span />本地处理</span>} />
    <section className="scan-layout"><div className="scan-main panel"><div className="scan-step"><span className="step-number">01</span><div><h3>选择一张购物小票</h3><p>支持 JPEG、PNG、WebP，单张不超过 10 MB。</p></div></div>
      <input ref={reselectRef} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" disabled={status === "working" || saving} onChange={(event) => { void selectFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      {status === "error" && !file && <div className="scan-message message-error"><Icon name="alert" size={17} /><span>{message}</span></div>}
      {!file ? <div className="upload-drop"><div className="upload-symbol"><Icon name="camera" size={26} /></div><strong>拍下小票，或选择已有照片</strong><p>图片仅在当前设备上识别，不会上传或保存到服务器。</p><div className="upload-actions"><button className="button button-primary" disabled={saving} onClick={() => cameraRef.current?.click()}><Icon name="camera" size={17} />打开相机</button><button className="button button-secondary" disabled={saving} onClick={() => uploadRef.current?.click()}>选择照片</button></div><input ref={cameraRef} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={saving} onChange={(event) => { void selectFile(event.target.files?.[0]); event.currentTarget.value = ""; }} /><input ref={uploadRef} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => { void selectFile(event.target.files?.[0]); event.currentTarget.value = ""; }} /><span className="upload-divider">摄像头不可用？也可以直接手动记账。</span><button className="text-button" onClick={onManual}>手动填写支出 <Icon name="arrow" size={14} /></button></div> : <div className="receipt-workspace"><div className={`receipt-preview ${status === "working" ? "scanning" : ""}`}>{preview && <img src={preview} alt="所选小票预览" />}{status === "working" && <div className="scan-laser-overlay" aria-hidden="true"><span className="scan-corner scan-corner-tl" /><span className="scan-corner scan-corner-tr" /><span className="scan-corner scan-corner-bl" /><span className="scan-corner scan-corner-br" /><span className="scan-laser-line" /><span className="scan-progress-pill">本地识别中 {progress}%</span></div>}<button className="remove-image icon-button" aria-label="移除图片" disabled={status === "working" || saving} onClick={removeSelectedFile}><Icon name="close" /></button></div><div className="receipt-actions"><div className="receipt-file-name"><strong>{file.name}</strong><span>{(file.size / 1024 / 1024).toFixed(2)} MB · 图片不会上传</span></div><button className="button button-primary" disabled={status === "working" || saving} onClick={() => void runOCR()}>{status === "working" ? "识别中…" : status === "ready" ? "重新识别" : "开始本地识别"}<Icon name="spark" size={16} /></button><button className="text-button" disabled={status === "working" || saving} onClick={() => reselectRef.current?.click()}>重新选择</button></div>{status === "working" && <div className="ocr-progress"><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><span>{progress}%</span><button className="text-button" onClick={cancelOCR}>取消</button></div>}
      {message && <div className={`scan-message ${status === "error" ? "message-error" : ""}`}><Icon name={status === "error" ? "alert" : "spark"} size={17} /><span>{message}</span></div>}
      {file && status !== "working" && <div className="scan-review">
        <label>候选金额（元）<div className="input-prefix amount-input"><span>¥</span><input type="number" min="0.01" max="1000000" step="0.01" placeholder="需人工核对" value={amount} onChange={(event) => setAmount(event.target.value)} /></div></label>
        <div className="review-fields">
          <label>分类<select value={category} onChange={(event) => setCategory(event.target.value as Category)}><CategoryOptions /></select></label>
          <label>成员<select value={memberName} onChange={(event) => setMemberName(event.target.value)}>{household.memberNames.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
          <label>支出日期<input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
          <label>商家（可选）<input value={merchant} onChange={(event) => setMerchant(event.target.value)} maxLength={80} /></label>
          <label>备注（可选）<input value={note} onChange={(event) => setNote(event.target.value)} maxLength={160} /></label>
        </div>
        <label>识别到的文字<textarea rows={6} value={ocrText} onChange={(event) => setOcrText(event.target.value)} placeholder="识别文字会显示在这里" /></label>
        <p className="review-note"><Icon name="alert" size={15} />请对照图片确认金额。识别结果可能有误，不会自动记账。</p>
        <button className="button button-primary button-wide" onClick={() => void confirmExpense()} disabled={saving || fingerprintPending}><Icon name="check" size={17} />{saving ? "保存中…" : fingerprintPending ? "正在计算图片指纹…" : "核对无误，确认记账"}</button>
      </div>}
      </div>}
    </div><aside className="scan-aside"><article className="panel scan-security"><div className="aside-icon"><Icon name="lock" size={18} /></div><h3>图片留在本地</h3><p>识别使用浏览器内的 Tesseract 引擎。小票图片不会上传，也不会保存进账本。</p><div className="security-list"><span><Icon name="check" size={14} />中文简体 + 英文</span><span><Icon name="check" size={14} />仅保存确认后的字段</span><span><Icon name="check" size={14} />用图片指纹发现重复票据</span></div></article><article className="panel scan-how"><p className="eyebrow">HOW IT WORKS</p><h3>三步完成记录</h3><ol><li><span>1</span><div><strong>选择或拍摄</strong><small>图片只用于当前识别。</small></div></li><li><span>2</span><div><strong>核对候选金额</strong><small>不确定时留空，不猜金额。</small></div></li><li><span>3</span><div><strong>确认后记账</strong><small>确认前不会保存任何支出。</small></div></li></ol></article><article className="panel scan-manual"><span className="manual-mini-icon"><Icon name="edit" size={16} /></span><div><strong>识别不了也没关系</strong><p>随时可以手动填写，不影响正常记账。</p></div><button className="small-link" onClick={onManual}>手动记账 <Icon name="arrow" size={14} /></button></article></aside></section>
    <p className="footnote-line"><Icon name="calendar" size={14} />当前账期为 {month}；本次日期 {date}，将按日期归入 {date.slice(0, 7)} 月。</p>
  </>;
}

async function resizedImage(file: File): Promise<Blob> {
  if (typeof createImageBitmap !== "function") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  if (scale === 1) { bitmap.close(); return file; }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) { bitmap.close(); return file; }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  return await new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? file), "image/jpeg", 0.88));
}

function balanceAllocations(current: Record<Category, number>, selected: Category, value: number): Record<Category, number> {
  const others = CATEGORIES.filter(({ id }) => id !== selected).map(({ id }, index) => ({ id, index, previous: current[id] }));
  const previousTotal = others.reduce((sum, item) => sum + item.previous, 0);
  const remaining = 100 - value;
  const shares = others.map((item) => {
    const exact = previousTotal ? remaining * item.previous / previousTotal : remaining / others.length;
    return { ...item, value: Math.floor(exact), remainder: exact - Math.floor(exact) };
  });
  const unassigned = remaining - shares.reduce((sum, item) => sum + item.value, 0);
  const order = [...shares].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let index = 0; index < unassigned; index += 1) order[index % order.length].value += 1;
  return { ...current, [selected]: value, ...Object.fromEntries(shares.map(({ id, value: share }) => [id, share])) } as Record<Category, number>;
}

function BudgetPage({ month, household, dashboard, expenses, onSaveBudget, onSaveHousehold }: {
  month: string; household: Household; dashboard: Dashboard | null; expenses: Expense[];
  onSaveBudget: (amount: string) => Promise<void>; onSaveHousehold: (household: Household) => Promise<void>;
}) {
  const [budgetValue, setBudgetValue] = useState(dashboard ? (dashboard.budgetCents / 100).toFixed(2).replace(/\.00$/, "") : "5000");
  const [allocations, setAllocations] = useState(household.allocations ?? { ...DEFAULT_ALLOCATIONS });
  const [basket, setBasket] = useState<BasketItem[]>(household.basket ?? DEFAULT_BASKET.map((item) => ({ ...item })));
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [presetPulse, setPresetPulse] = useState(0);
  const applyPreset = (next: Record<Category, number>) => {
    setAllocations(next);
    setPresetPulse((count) => count + 1);
  };
  useEffect(() => { if (dashboard) setBudgetValue((dashboard.budgetCents / 100).toFixed(2).replace(/\.00$/, "")); }, [dashboard, month]);
  useEffect(() => { setAllocations(household.allocations); setBasket(household.basket); }, [household]);
  const budgetCents = moneyToCents(budgetValue) ?? dashboard?.budgetCents ?? 0;
  const budgetShares = allocateBudget(budgetCents, allocations);
  const percentTotal = CATEGORIES.reduce((sum, { id }) => sum + allocations[id], 0);
  const basketEstimate = estimateBasket(basket, getMonthDayCount(month), household.householdSize);
  const grocerySpent = expenses.filter((expense) => expense.category === "groceries").reduce((sum, expense) => sum + expense.amountCents, 0);
  const groceryBudget = budgetShares.groceries;
  const shoppingGap = groceryBudget - basketEstimate.totalCents;
  const saveAll = async () => {
    setSaving(true); setSaveError("");
    try {
      if (moneyToCents(budgetValue) === null) throw new Error("请输入有效月预算。");
      if (percentTotal !== 100) throw new Error("分类比例合计需要正好为100%。");
      await onSaveBudget(budgetValue);
      await onSaveHousehold({ ...household, allocations, basket });
    } catch (caught) { setSaveError(caught instanceof Error ? caught.message : "保存失败"); }
    finally { setSaving(false); }
  };

  return <>
    <PageTitle eyebrow="BUDGET · CHENGDU REFERENCE" title="预算是参考，日子按自己的过。" note={`${month} 月 · 预算分配与成都生活价格参考，可按家庭情况调整`} right={<button className="button button-primary" onClick={() => void saveAll()} disabled={saving || percentTotal !== 100}><Icon name="check" size={16} />{saving ? "保存中…" : "保存预算设置"}</button>} />
    {saveError && <p className="form-error page-error" role="alert">{saveError}</p>}
    <section className="budget-overview-grid"><article className="budget-total-card"><div className="budget-total-top"><span>这个月的家庭预算</span><span className="budget-month-badge">{month.replace("-", " / ")}</span></div><label className="budget-edit-input"><span>¥</span><input aria-label="月预算金额" type="number" min="0.01" max="1000000" step="0.01" value={budgetValue} onChange={(event) => setBudgetValue(event.target.value)} /></label><p>每个月单独保存。修改当前月份，不会覆盖其他月份的历史预算。</p><div className="budget-total-footer"><span>已记录 {formatMoney(dashboard?.totalCents ?? 0)}</span><strong className={(dashboard?.remainingCents ?? 0) < 0 ? "status-over" : "status-good"}>{(dashboard?.remainingCents ?? 0) < 0 ? `超出 ${formatMoney(Math.abs(dashboard?.remainingCents ?? 0))}` : `剩余 ${formatMoney(dashboard?.remainingCents ?? 0)}`}</strong></div></article><article className="budget-context-card"><div className="context-icon"><Icon name="spark" /></div><p className="eyebrow">先从适合自己的方式开始</p><h3>下面是可编辑的分配思路，<br />不是标准答案。</h3><p>比例是示例策略；价格是有来源的历史参考。请按家庭实际支出和当地当天价格调整。</p></article></section>
    <div className="section-row budget-section-heading"><div><p className="eyebrow">MONTHLY ALLOCATION</p><h2>分类预算分配</h2><p>调整比例，或一键应用成都生活模式与智能优化方案。</p></div><div className={`percent-total ${percentTotal === 100 ? "balanced" : "unbalanced"}`}><strong>{percentTotal}%</strong><span>{percentTotal === 100 ? "已平衡" : "需合计100%"}</span></div></div>
    <section className="smart-preset-strip">
      {BUDGET_PRESETS.map((preset) => (
        <button key={preset.id} type="button" className="preset-card" onClick={() => applyPreset({ ...preset.allocations })}>
          <strong>{preset.label}</strong>
          <span>{preset.summary}</span>
        </button>
      ))}
      <button
        type="button"
        className="preset-card preset-smart"
        disabled={!dashboard || dashboard.totalCents === 0}
        onClick={() => { if (dashboard) applyPreset(suggestSmartAllocations(dashboard.categoryTotals, allocations)); }}
      >
        <strong><Icon name="spark" size={14} />按本月消费智能优化</strong>
        <span>{dashboard && dashboard.totalCents > 0 ? "结合本月实际支出与当前策略平滑重算，合计精准 100%。" : "记录本月支出后即可基于消费习惯智能生成。"}</span>
      </button>
    </section>
    <section className={`panel allocation-panel ${presetPulse ? "allocation-flash" : ""}`} key={presetPulse}><div className="allocation-head"><span>支出分类</span><span>预算比例</span><span>分配金额</span><span>本月已用</span></div>{CATEGORIES.map(({ id, label }) => {
      const spent = dashboard?.categoryTotals[id] ?? 0;
      const share = budgetShares[id];
      const gap = share - spent;
      return <div className="allocation-row" key={id}><div className="allocation-category"><span className={`category-icon category-${id}`}>{categoryIcon(id)}</span><span>{label}</span></div><label className="percent-input"><input aria-label={`${label}预算比例`} type="number" min="0" max="100" step="1" value={allocations[id]} onChange={(event) => setAllocations((current) => balanceAllocations(current, id, Math.max(0, Math.min(100, Number(event.target.value) || 0))))} /><span>%</span></label><strong>{formatMoney(share)}</strong><div className="allocation-spent"><span>{formatMoney(spent)}</span><small className={gap < 0 ? "status-over" : "status-good"}>{gap < 0 ? `超出 ${formatMoney(Math.abs(gap))}` : `余 ${formatMoney(gap)}`}</small></div></div>;
    })}<div className="allocation-footnote"><Icon name="alert" size={15} />分类预算可按家庭需要调整。已有账本的新分类初始为 0%，可以在这里分配。</div></section>
    <div className="section-row reference-heading"><div><p className="eyebrow">CHENGDU · PRICE REFERENCES</p><h2>成都生活参考</h2><p>历史采样，不是实时报价。市场、季节和门店会有差异。</p></div><span className="historical-pill">非实时 · 可编辑</span></div>
    <section className="basket-layout"><article className="panel basket-panel"><div className="panel-heading"><div><h3>家庭日常菜篮子估算</h3><span>参考单价 × 每人每日用量 × {getMonthDayCount(month)} 天 × {household.householdSize} 人</span></div><span className="basket-period">{month}</span></div><div className="basket-table"><div className="basket-table-head"><span>品项</span><span>每人每日用量</span><span>参考单价</span><span>月估算</span></div>{basket.map((item) => {
        const line = basketEstimate.lines.find(({ id }) => id === item.id)!;
        return <div className="basket-row" key={item.id}><strong>{item.label}<small>{item.unit}计价</small></strong><label><input aria-label={`${item.label}每日用量`} type="number" min="0" max="10" step="0.005" value={(item.quantityMilli / 1000).toString()} onChange={(event) => setBasket((current) => current.map((entry) => entry.id === item.id ? { ...entry, quantityMilli: Math.round((Number(event.target.value) || 0) * 1000) } : entry))} /><span>{item.unit} / 人 / 天</span></label><label className="unit-price-input"><span>¥</span><input aria-label={`${item.label}每${item.unit}单价`} type="number" min="0" max="100000" step="0.01" value={(item.priceCentsPerUnit / 100).toFixed(2)} onChange={(event) => setBasket((current) => current.map((entry) => entry.id === item.id ? { ...entry, priceCentsPerUnit: Math.round((Number(event.target.value) || 0) * 100) } : entry))} /><small>/{item.unit}</small></label><strong className="basket-row-total">{formatMoney(line.monthlyCents)}</strong></div>;
      })}</div><div className="basket-total-row"><span>本月估算合计</span><strong>{formatMoney(basketEstimate.totalCents)}</strong></div><p className="basket-disclaimer">仅含米、菜、猪肉、鸡蛋和菜籽油的简化购物清单，未计水果、奶制品、调味品等；用量只是演示算法的可编辑购物假设，不是营养建议，也不是完整饮食预算。</p></article>
      <aside className="panel basket-compare"><p className="eyebrow">买菜预算对照</p><h3>菜篮子估算 vs. 买菜分配</h3><div className="compare-numbers"><div><span>本月菜篮子估算</span><strong>{formatMoney(basketEstimate.totalCents)}</strong></div><div><span>买菜分类预算</span><strong>{formatMoney(groceryBudget)}</strong></div></div><div className={`compare-result ${shoppingGap < 0 ? "compare-short" : "compare-surplus"}`}><span>{shoppingGap < 0 ? "示例预算缺口" : "估算内的余量"}</span><strong>{formatMoney(Math.abs(shoppingGap))}</strong><small>{shoppingGap < 0 ? "按当前可编辑的假设，分配预算低于估算。" : "仍需考虑清单外食材及真实价格变化。"}</small></div><div className="actual-grocery"><span>本月实际买菜支出</span><strong className={grocerySpent > groceryBudget ? "status-over" : ""}>{formatMoney(grocerySpent)}</strong></div><p className="compare-caveat">这是简化情景估算，不代表家庭买菜预算一定充足。</p></aside></section>
    <section className="references-panel panel"><div className="references-title"><div><p className="eyebrow">SOURCES & ASSUMPTIONS</p><h3>来源与使用说明</h3></div><span>采样有日期 · 不接实时价格</span></div><div className="source-list"><article className="source-item"><span className="source-index">01</span><div><strong>商务预报 · 四川省生活必需品零售监测</strong><p>四川省（省级零售参考，非成都专属），发布 2026-06-26；监测期 2026-06-15 至 06-21。大米 ¥5.96/kg、蔬菜 ¥7.20/kg、猪肉 ¥22.57/kg、鸡蛋 ¥12.62/kg、菜籽油 ¥17.22/L。可能已过时，作为可编辑基线。</p><a href="https://cif.mofcom.gov.cn/cif/html/market_scanner/2026/6/1782453705960.html" target="_blank" rel="noreferrer">查看原始发布 <Icon name="arrow" size={13} /></a></div></article><article className="source-item"><span className="source-index">02</span><div><strong>《立冬后，成都“菜篮子”价格便宜、花样多！》</strong><p>成都本地零售观察，发布 2026-11-10，观察 11-09：豌豆尖普遍 ¥7–8/斤（¥14–16/kg），精品约 ¥9/斤。1斤 = 0.5kg。文章所列批发价不作为本应用零售价。</p><a href="https://www.sc.chinanews.com.cn/ms/2026-11-10/8720.html" target="_blank" rel="noreferrer">查看原始报道 <Icon name="arrow" size={13} /></a></div></article><article className="source-item"><span className="source-index">03</span><div><strong>《成都14区域公交票价统一了》</strong><p>成都公交政策参考，发布 2024-01-02：普通车 ¥1/次、空调车 ¥2/次；储值乘车优惠有适用条件，实际以运营方现行公告为准，不保证优惠。</p><a href="https://www.sc.chinanews.com.cn/rd/2024-01-02/6992.html" target="_blank" rel="noreferrer">查看原始报道 <Icon name="arrow" size={13} /></a></div></article><article className="source-item"><span className="source-index">04</span><div><strong>成都地铁票价 · 次级参考</strong><p>成都本地生活信息页面，检索于 2026-11-17：起步 ¥2（4公里内）；线路和最终票价请以地铁运营方为准。</p><a href="https://m.cd.bendibao.com/ditie/piaojia.shtml" target="_blank" rel="noreferrer">查看页面 <Icon name="arrow" size={13} /></a></div></article></div><div className="source-disclaimer"><Icon name="alert" size={16} /><p>价格是有日期的历史参考，不是实时数据或购买承诺。省级监测不能代表成都当日价格；菜篮子仅为少数品项的演示估算。公交折扣和地铁票价请购买前向运营方核实。</p></div></section>
  </>;
}

function FamilyPage({ household, onSave, onRevealCode, onRotateCode, onExport, onLeave }: {
  household: Household; onSave: (household: Household) => Promise<void>; onRevealCode: () => void;
  onRotateCode: () => Promise<void>; onExport: () => void; onLeave: () => void;
}) {
  const [name, setName] = useState(household.name);
  const [size, setSize] = useState(household.householdSize);
  const [members, setMembers] = useState(household.memberNames);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [rotating, setRotating] = useState(false);
  useEffect(() => { setName(household.name); setSize(household.householdSize); setMembers(household.memberNames); }, [household]);
  const rotate = async () => {
    if (!window.confirm("重置后，旧的访问码立即失效，每台设备（包括家人的设备）都需要输入新访问码才能继续使用。确定重置吗？")) return;
    setRotating(true); setError("");
    try { await onRotateCode(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "重置失败，请重试"); }
    finally { setRotating(false); }
  };
  const resize = (next: number) => { setSize(next); setMembers((current) => Array.from({ length: next }, (_, index) => current[index] ?? `家人${index + 1}`)); };
  const save = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError("");
    try { await onSave({ ...household, name, householdSize: size, memberNames: members }); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "保存失败"); }
    finally { setSaving(false); }
  };
  return <>
    <PageTitle eyebrow="HOUSEHOLD · SETTINGS" title="这是你们家的私密账本。" note="家庭信息保存在本地服务器上，可随时导出或在此设备退出。" />
    <section className="settings-layout"><div className="settings-main"><article className="panel settings-card"><div className="settings-card-heading"><div className="settings-avatar"><Icon name="people" size={22} /></div><div><h3>家庭与成员</h3><p>只与持有家庭访问码的成员共享。</p></div></div><form className="settings-form" onSubmit={save}><label>家庭名称<input maxLength={40} value={name} onChange={(event) => setName(event.target.value)} required /></label><label>家庭人数<select value={size} onChange={(event) => resize(Number(event.target.value))}>{Array.from({ length: 20 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1} 人</option>)}</select></label><div className="settings-member-fields"><span className="field-label">成员称呼</span><div className="settings-members-grid">{members.map((member, index) => <label key={index}><span className={`avatar avatar-${index % 4}`}>{member.slice(0, 1) || "?"}</span><input aria-label={`成员${index + 1}名称`} maxLength={24} value={member} onChange={(event) => setMembers((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} required /></label>)}</div></div>{error && <p className="form-error">{error}</p>}<button className="button button-primary" disabled={saving}>{saving ? "保存中…" : "保存家庭资料"}</button></form></article>
      <article className="panel settings-card access-settings"><div className="settings-card-heading"><div className="settings-icon-plain"><Icon name="lock" size={20} /></div><div><h3>访问码与共享</h3><p>访问码即完整读写权限，不是单独成员账号。</p></div></div><div className="access-warning"><Icon name="alert" size={17} /><p>仅分享给可信任的家人。任何持码者都可以查看、添加、修改和删除账目，以及导出 CSV。</p></div><div className="access-actions"><button className="button button-secondary" onClick={onRevealCode}>查看或复制访问码 <Icon name="arrow" size={15} /></button><button className="button button-secondary danger-outline" disabled={rotating} onClick={() => void rotate()}>{rotating ? "重置中…" : "重置访问码"}</button></div>{error && <p className="form-error">{error}</p>}</article></div>
      <aside className="settings-side"><article className="panel export-card"><div className="export-icon"><Icon name="download" size={19} /></div><h3>留一份账本副本</h3><p>将全部支出记录导出为 CSV，可用表格软件打开。导出仅在你点击后开始。</p><button className="button button-primary button-wide" onClick={onExport}><Icon name="download" size={16} />导出家庭账本</button><small>文件包含日期、金额、分类、成员、商家和备注，不含访问码或票据图片。</small></article><article className="panel device-card"><span className="device-icon"><Icon name="refresh" size={17} /></span><div><strong>当前设备</strong><p>访问码存于此浏览器的本地存储。清除此设备的访问码不会删除服务器中的账本。</p></div><button className="text-button danger-text" onClick={onLeave}>从此设备退出</button></article><p className="settings-security-note"><Icon name="lock" size={14} />请使用可信设备，并妥善保管家庭访问码。</p></aside></section>
    <section className="about-card"><div className="about-brand"><div className="brand-mark"><span>蓉</span></div><div><strong>蓉城家账</strong><span>家庭日常支出 · 记在一起</span></div></div><p>这是一份适合家人共同使用的日常账本。成都价格只是带来源与日期的参考，不提供实时行情，也不替代专业财务建议。</p></section>
  </>;
}

function formatDateShort(date: string) {
  const [, month, day] = date.split("-");
  return `${Number(month)}月${Number(day)}日`;
}
function formatDateLong(date: string) {
  const names = ["日", "一", "二", "三", "四", "五", "六"];
  const [year, month, day] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `${date.slice(5, 7)}月${date.slice(8, 10)}日 · 周${names[weekday]}`;
}

export default App;
