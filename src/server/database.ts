import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export function openDatabase(filename?: string): Database.Database {
  const dataDirectory = process.env.DATA_DIR ?? path.join(projectRoot, "data");
  if (!filename && dataDirectory !== ":memory:") mkdirSync(dataDirectory, { recursive: true, mode: 0o700 });
  const database = new Database(filename ?? path.join(dataDirectory, "chengdu-family.sqlite"));
  database.pragma("foreign_keys = ON");
  database.pragma("journal_mode = WAL");
  database.exec(`
    CREATE TABLE IF NOT EXISTS households (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      access_code_hash TEXT NOT NULL UNIQUE,
      member_names_json TEXT NOT NULL,
      household_size INTEGER NOT NULL,
      default_monthly_budget_cents INTEGER NOT NULL,
      allocations_json TEXT NOT NULL,
      basket_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS monthly_budgets (
      household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      month TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (household_id, month)
    );
    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      amount_cents INTEGER NOT NULL,
      category TEXT NOT NULL,
      member_name TEXT NOT NULL,
      merchant TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      spent_on TEXT NOT NULL,
      receipt_fingerprint TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS expenses_household_month ON expenses(household_id, spent_on);
    CREATE UNIQUE INDEX IF NOT EXISTS expenses_unique_receipt
      ON expenses(household_id, receipt_fingerprint) WHERE receipt_fingerprint IS NOT NULL;
  `);
  return database;
}
