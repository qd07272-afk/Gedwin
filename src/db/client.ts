import * as SQLite from 'expo-sqlite';
import { DEFAULT_CATEGORIES, SCHEMA_SQL } from './schema';

let dbInitPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync('fund_app.db');
  await db.execAsync(SCHEMA_SQL);

  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT OR IGNORE INTO app_settings
      (id, member_a_name, member_b_name, low_balance_threshold_vnd, theme_mode, ai_model, updated_at)
     VALUES (1, 'Người A', 'Người B', 500000, 'system', 'gemini-flash-latest', ?)`,
    [now]
  );

  for (const cat of DEFAULT_CATEGORIES) {
    await db.runAsync(
      `INSERT OR IGNORE INTO categories
        (id, name, icon, color_hex, sort_order, is_default, is_archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, 0, ?, ?)`,
      [cat.id, cat.name, cat.icon, cat.colorHex, cat.sortOrder, now, now]
    );
  }

  const verRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVer = Number(verRow?.user_version ?? 0);
  if (currentVer < 2) {
    await db.runAsync(
      `UPDATE app_settings
       SET ai_model = 'gemini-flash-latest', updated_at = ?
       WHERE id = 1 AND ai_model = 'gemini-2.5-flash'`,
      [now]
    );
  }

  await db.execAsync('PRAGMA user_version = 2;');
  return db;
}

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbInitPromise) {
    dbInitPromise = initializeDatabase().catch((err) => {
      dbInitPromise = null;
      throw err;
    });
  }
  return dbInitPromise;
}
