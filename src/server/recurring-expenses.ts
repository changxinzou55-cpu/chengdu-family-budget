import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { chinaDate, monthlyDueDate, nextCalendarMonth, type Category, type RecurringExpense } from "../shared/domain";

type RecurringRow = {
  id: string;
  name: string;
  amount_cents: number;
  category: Category;
  member_name: string;
  day_of_month: number;
  next_month: string;
};

export function recurringExpenseFromRow(row: RecurringRow): RecurringExpense {
  return {
    id: row.id,
    name: row.name,
    amountCents: row.amount_cents,
    category: row.category,
    memberName: row.member_name,
    dayOfMonth: row.day_of_month,
    nextDate: monthlyDueDate(row.next_month, row.day_of_month),
  };
}

export function prepareRecurringExpenses(database: Database.Database) {
  const pending = database.prepare<[string, string], RecurringRow>(
    "SELECT * FROM recurring_expenses WHERE household_id = ? AND stopped = 0 AND next_month <= ?",
  );
  const insertExpense = database.prepare(`INSERT INTO expenses
    (id, household_id, amount_cents, category, member_name, merchant, spent_on, is_recurring, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`);
  const advance = database.prepare("UPDATE recurring_expenses SET next_month = ? WHERE id = ?");
  const list = database.prepare<[string], RecurringRow>(
    "SELECT * FROM recurring_expenses WHERE household_id = ? AND stopped = 0 ORDER BY next_month, day_of_month, name, id",
  );
  const find = database.prepare<[string, string], RecurringRow>(
    "SELECT * FROM recurring_expenses WHERE household_id = ? AND id = ? AND stopped = 0",
  );

  const materialize = database.transaction((householdId: string, now: Date) => {
    const today = chinaDate(now);
    for (const rule of pending.all(householdId, today.slice(0, 7))) {
      let month = rule.next_month;
      let date = monthlyDueDate(month, rule.day_of_month);
      while (date <= today) {
        insertExpense.run(randomUUID(), householdId, rule.amount_cents, rule.category, rule.member_name,
          rule.name, date, now.toISOString());
        month = nextCalendarMonth(month);
        date = monthlyDueDate(month, rule.day_of_month);
      }
      // The cursor advances with the ledger entries and survives deleting or editing a posted entry.
      if (month !== rule.next_month) advance.run(month, rule.id);
    }
  });

  return { sync: materialize.immediate, list, find };
}
