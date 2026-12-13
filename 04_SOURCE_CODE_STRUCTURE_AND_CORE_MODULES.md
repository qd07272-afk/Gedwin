# 04. CẤU TRÚC MÃ NGUỒN & CÁC MODULE CỐT LÕI (TYPESCRIPT / EXPO)

Tài liệu này cung cấp cấu hình dự án và mã nguồn hoàn chỉnh (không lược bỏ, không `TODO`) cho các module lõi của ứng dụng, đồng bộ 100% với lược đồ SQLite tại `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` và đặc tả giao diện tại `03_UI_UX_AND_SCREEN_SPECS.md`.

---

## 1. CẤU HÌNH DỰ ÁN (`package.json`, `app.json`, `tsconfig.json`)

### `package.json`
```json
{
  "name": "two-person-fund-app",
  "version": "1.0.0",
  "main": "expo-router/entry",
  "scripts": {
    "start": "expo start",
    "ios": "expo start --ios",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@react-native-community/datetimepicker": "8.2.0",
    "expo": "~52.0.0",
    "expo-clipboard": "~7.0.0",
    "expo-file-system": "~18.0.0",
    "expo-haptics": "~14.0.0",
    "expo-image-manipulator": "~13.0.0",
    "expo-image-picker": "~16.0.0",
    "expo-linear-gradient": "~14.0.0",
    "expo-router": "~4.0.0",
    "expo-secure-store": "~14.0.0",
    "expo-sharing": "~13.0.0",
    "expo-sqlite": "~15.0.0",
    "expo-status-bar": "~2.0.0",
    "lucide-react-native": "^0.460.0",
    "react": "18.3.1",
    "react-native": "0.76.5",
    "react-native-safe-area-context": "4.12.0",
    "react-native-screens": "~4.4.0",
    "react-native-svg": "15.8.0",
    "zustand": "^5.0.1"
  },
  "devDependencies": {
    "@types/react": "~18.3.12",
    "typescript": "~5.3.3",
    "vitest": "^2.1.5"
  },
  "private": true
}
```

### `app.json`
```json
{
  "expo": {
    "name": "Quỹ Chung 2 Người",
    "slug": "quy-chung-2-nguoi",
    "version": "1.0.0",
    "orientation": "portrait",
    "scheme": "quychung",
    "userInterfaceStyle": "automatic",
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "vn.local.quychung2nguoi",
      "infoPlist": {
        "NSCameraUsageDescription": "Ứng dụng cần quyền máy ảnh để chụp ảnh hóa đơn chi tiêu đính kèm giao dịch.",
        "NSPhotoLibraryUsageDescription": "Ứng dụng cần quyền thư viện ảnh để chọn ảnh hóa đơn hoặc lưu báo cáo."
      }
    },
    "plugins": [
      "expo-router",
      "expo-sqlite",
      "expo-secure-store",
      [
        "expo-image-picker",
        {
          "photosPermission": "Ứng dụng cần quyền thư viện ảnh để đính kèm hóa đơn chi tiêu.",
          "cameraPermission": "Ứng dụng cần quyền máy ảnh để chụp hóa đơn chi tiêu."
        }
      ]
    ],
    "experiments": {
      "typedRoutes": true
    }
  }
}
```

### `tsconfig.json`
```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["**/*.ts", "**/*.tsx", ".expo/types/**/*.ts", "expo-env.d.ts"]
}
```

---

## 2. ĐỊNH NGHĨA KIỂU MIỀN (`src/types/domain.ts`)

```typescript
// src/types/domain.ts

export type MemberId = 'A' | 'B';
export type TransactionType = 'deposit' | 'fund_expense' | 'advance';
export type AdvanceMode = 'reimburse_from_fund' | 'split_direct';
export type SettlementStatus = 'pending' | 'reimbursed' | 'settled';
export type TransactionSource = 'manual' | 'ai_chat';
export type ThemeMode = 'system' | 'light' | 'dark';
export type AuditAction = 'create' | 'update' | 'delete' | 'reimburse' | 'settle';
export type PeriodFilterMode = 'week' | 'month';

export interface AppSettings {
  id: 1;
  memberAName: string;
  memberBName: string;
  lowBalanceThresholdVnd: number;
  themeMode: ThemeMode;
  aiModel: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  colorHex: string;
  sortOrder: number;
  isDefault: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  txType: TransactionType;
  advanceMode: AdvanceMode | null;
  settlementStatus: SettlementStatus | null;
  actor: MemberId;
  amountVnd: number;
  splitShareVnd: number | null;
  categoryId: string | null;
  note: string;
  receiptUri: string | null;
  occurredAt: string;
  settledAt: string | null;
  source: TransactionSource;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionSnapshot extends Transaction {
  categoryName: string | null;
  actorDisplayName: string;
}

export interface AuditLogEntry {
  id: string;
  transactionId: string;
  action: AuditAction;
  beforeJson: string | null;
  afterJson: string | null;
  summaryText: string;
  performedAt: string;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  colorHex: string;
  icon: string;
  totalVnd: number;
  percentage: number;
  txCount: number;
}

export interface TrendBucket {
  label: string;
  startIso: string;
  endIso: string;
  expenseVnd: number;
  depositVnd: number;
}

export interface LedgerSummary {
  fundBalanceVnd: number;
  effectiveFundBalanceVnd: number;
  isLowBalance: boolean;
  pendingFundDebtAVnd: number;
  pendingFundDebtBVnd: number;
  netAOwesBVnd: number; // > 0: A cần trả B; < 0: B cần trả A; 0: cân bằng
  pendingReimburseList: Transaction[];
  pendingSplitList: Transaction[];
}

export interface PeriodStats {
  periodStart: string;
  periodEnd: string;
  openingBalanceVnd: number;
  totalDepositVnd: number;
  depositAVnd: number;
  depositBVnd: number;
  totalLivingExpenseVnd: number; // fund_expense + advance (cả 2 loại) theo occurredAt
  totalFundOutflowVnd: number;   // fund_expense + advance đã hoàn (theo settledAt)
  closingBalanceVnd: number;
  categoryBreakdown: CategoryBreakdownItem[];
  trendBuckets: TrendBucket[];
}

export interface MonthlyClosingRecord {
  id: string;
  periodKey: string; // YYYY-MM
  periodStart: string;
  periodEnd: string;
  openingBalanceVnd: number;
  totalDepositVnd: number;
  depositAVnd: number;
  depositBVnd: number;
  totalFundExpenseVnd: number;
  totalReimbursedVnd: number;
  closingBalanceVnd: number;
  pendingFundDebtAVnd: number;
  pendingFundDebtBVnd: number;
  netAOwesBVnd: number;
  snapshotJson: string;
  closedAt: string;
}

export interface AIPreviewDraft {
  draftId: string;
  txType: TransactionType;
  advanceMode: AdvanceMode | null;
  actor: MemberId;
  amountVnd: number;
  categoryId: string | null;
  suggestedCategoryName: string | null;
  note: string;
  occurredAt: string;
  confidence: number;
  savedTransactionId: string | null;
  discarded: boolean;
}
```

---

## 3. TIỆN ÍCH TIỀN TỆ & NGÀY THÁNG (`src/utils/currency.ts`, `src/utils/date.ts`)

```typescript
// src/utils/currency.ts

/** Định dạng số nguyên VNĐ theo chuẩn Việt Nam: 150000 -> "150.000 ₫" */
export function formatVnd(amountVnd: number, options?: { withSign?: boolean }): string {
  const rounded = Math.round(amountVnd);
  const absFormatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  if (options?.withSign) {
    const sign = rounded > 0 ? '+' : rounded < 0 ? '-' : '';
    return `${sign}${absFormatted} ₫`;
  }
  return rounded < 0 ? `-${absFormatted} ₫` : `${absFormatted} ₫`;
}

/** Định dạng ngắn cho biểu đồ/chip: 1500000 -> "1,5tr", 35000 -> "35k" */
export function formatCompactVnd(amountVnd: number): string {
  const abs = Math.abs(amountVnd);
  const sign = amountVnd < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    const text = Number.isInteger(m) ? m.toString() : m.toFixed(1).replace('.', ',');
    return `${sign}${text}tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${sign}${abs} ₫`;
}

/** Chuẩn hóa chuỗi người dùng gõ thành số nguyên VNĐ: "150.000", "35k", "1tr2" -> integer */
export function parseVndInput(raw: string): number {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (!normalized) return 0;

  // Hỗ trợ dạng "1tr2", "1.5tr", "2 triệu"
  const trMatch = normalized.match(/^(\d+(?:[.,]\d+)?)(?:tr|trieu|triệu)(\d+)?$/);
  if (trMatch) {
    const main = parseFloat((trMatch[1] ?? '0').replace(',', '.'));
    const tail = trMatch[2] ? parseInt(trMatch[2], 10) : 0;
    const tailFactor = trMatch[2] ? Math.pow(10, 6 - trMatch[2].length) : 0;
    return Math.round(main * 1_000_000 + tail * tailFactor);
  }

  // Hỗ trợ dạng "35k", "120k"
  const kMatch = normalized.match(/^(\d+(?:[.,]\d+)?)k$/);
  if (kMatch) {
    const val = parseFloat((kMatch[1] ?? '0').replace(',', '.'));
    return Math.round(val * 1_000);
  }

  // Chuỗi số thường (loại bỏ dấu chấm, phẩy, ký tự ₫)
  const digitsOnly = normalized.replace(/[^0-9]/g, '');
  if (!digitsOnly) return 0;
  const parsed = Number.parseInt(digitsOnly, 10);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

/** Tính phần chia đều 50/50 theo quy tắc nhất quán */
export function computeSplitShareVnd(amountVnd: number): number {
  return Math.round(amountVnd / 2);
}

/** Áp dụng phím "+000" an toàn chống tràn số */
export function appendTripleZeroVnd(currentVnd: number, maxVnd = 999_999_999_000): number {
  if (currentVnd <= 0) return 0;
  const next = currentVnd * 1000;
  return next <= maxVnd ? next : currentVnd;
}
```

```typescript
// src/utils/date.ts

export function toPeriodKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getMonthRange(periodKey: string): { startIso: string; endIso: string } {
  const parts = periodKey.split('-');
  const year = Number.parseInt(parts[0] ?? '2026', 10);
  const month = Number.parseInt(parts[1] ?? '1', 10);
  const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const end = new Date(year, month, 0, 23, 59, 59, 999);
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

/** Lấy khung tuần Thứ 2 00:00 -> Chủ nhật 23:59:59 theo giờ địa phương */
export function getWeekRange(anchorDate: Date): { startIso: string; endIso: string; label: string } {
  const d = new Date(anchorDate);
  const day = d.getDay(); // 0=CN, 1=T2...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMonday, 0, 0, 0, 0);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6, 23, 59, 59, 999);

  const fmt = (dt: Date) =>
    `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;

  return {
    startIso: monday.toISOString(),
    endIso: sunday.toISOString(),
    label: `${fmt(monday)} – ${fmt(sunday)}/${sunday.getFullYear()}`,
  };
}

export function formatVnDateTime(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} · ${hh}:${min}`;
}

export function shiftPeriodKey(periodKey: string, deltaMonths: number): string {
  const [yStr, mStr] = periodKey.split('-');
  const date = new Date(Number(yStr), Number(mStr) - 1 + deltaMonths, 1);
  return toPeriodKey(date);
}
```

---

## 4. KẾT NỐI & SCHEMA SQLITE (`src/db/client.ts`, `src/db/schema.ts`)

```typescript
// src/db/schema.ts

export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    member_a_name TEXT NOT NULL DEFAULT 'Người A' CHECK (length(trim(member_a_name)) > 0),
    member_b_name TEXT NOT NULL DEFAULT 'Người B' CHECK (length(trim(member_b_name)) > 0),
    low_balance_threshold_vnd INTEGER NOT NULL DEFAULT 500000 CHECK (low_balance_threshold_vnd >= 0),
    theme_mode TEXT NOT NULL DEFAULT 'system' CHECK (theme_mode IN ('system', 'light', 'dark')),
    ai_model TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    icon TEXT NOT NULL,
    color_hex TEXT NOT NULL CHECK (color_hex GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'),
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_active_name
    ON categories(lower(trim(name)))
    WHERE is_archived = 0;

CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    tx_type TEXT NOT NULL CHECK (tx_type IN ('deposit', 'fund_expense', 'advance')),
    advance_mode TEXT NULL CHECK (advance_mode IS NULL OR advance_mode IN ('reimburse_from_fund', 'split_direct')),
    settlement_status TEXT NULL CHECK (settlement_status IS NULL OR settlement_status IN ('pending', 'reimbursed', 'settled')),
    actor TEXT NOT NULL CHECK (actor IN ('A', 'B')),
    amount_vnd INTEGER NOT NULL CHECK (amount_vnd > 0),
    split_share_vnd INTEGER NULL CHECK (split_share_vnd IS NULL OR split_share_vnd >= 0),
    category_id TEXT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    note TEXT NOT NULL DEFAULT '',
    receipt_uri TEXT NULL,
    occurred_at TEXT NOT NULL,
    settled_at TEXT NULL,
    source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ai_chat')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (
        (tx_type = 'deposit'
            AND advance_mode IS NULL
            AND settlement_status IS NULL
            AND split_share_vnd IS NULL
            AND settled_at IS NULL)
        OR
        (tx_type = 'fund_expense'
            AND advance_mode IS NULL
            AND settlement_status IS NULL
            AND split_share_vnd IS NULL
            AND settled_at IS NULL
            AND category_id IS NOT NULL)
        OR
        (tx_type = 'advance'
            AND advance_mode = 'reimburse_from_fund'
            AND settlement_status IN ('pending', 'reimbursed')
            AND split_share_vnd IS NULL
            AND category_id IS NOT NULL
            AND ((settlement_status = 'pending' AND settled_at IS NULL)
                 OR (settlement_status = 'reimbursed' AND settled_at IS NOT NULL)))
        OR
        (tx_type = 'advance'
            AND advance_mode = 'split_direct'
            AND settlement_status IN ('pending', 'settled')
            AND split_share_vnd IS NOT NULL
            AND category_id IS NOT NULL
            AND ((settlement_status = 'pending' AND settled_at IS NULL)
                 OR (settlement_status = 'settled' AND settled_at IS NOT NULL)))
    )
);

CREATE INDEX IF NOT EXISTS idx_tx_occurred_at ON transactions(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_tx_type_status ON transactions(tx_type, advance_mode, settlement_status);
CREATE INDEX IF NOT EXISTS idx_tx_settled_at ON transactions(settled_at) WHERE settled_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tx_category ON transactions(category_id) WHERE category_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    transaction_id TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'reimburse', 'settle')),
    before_json TEXT NULL,
    after_json TEXT NULL,
    summary_text TEXT NOT NULL,
    performed_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_performed_at ON audit_logs(performed_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_tx_id ON audit_logs(transaction_id);

CREATE TABLE IF NOT EXISTS monthly_closings (
    id TEXT PRIMARY KEY,
    period_key TEXT NOT NULL UNIQUE CHECK (period_key GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
    period_start TEXT NOT NULL,
    period_end TEXT NOT NULL,
    opening_balance_vnd INTEGER NOT NULL,
    total_deposit_vnd INTEGER NOT NULL,
    deposit_a_vnd INTEGER NOT NULL,
    deposit_b_vnd INTEGER NOT NULL,
    total_fund_expense_vnd INTEGER NOT NULL,
    total_reimbursed_vnd INTEGER NOT NULL,
    closing_balance_vnd INTEGER NOT NULL,
    pending_fund_debt_a_vnd INTEGER NOT NULL,
    pending_fund_debt_b_vnd INTEGER NOT NULL,
    net_a_owes_b_vnd INTEGER NOT NULL,
    snapshot_json TEXT NOT NULL,
    closed_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_closings_period ON monthly_closings(period_key DESC);
`;

export const DEFAULT_CATEGORIES = [
  { id: 'cat_food', name: 'Ăn uống', icon: 'utensils', colorHex: '#F97316', sortOrder: 1 },
  { id: 'cat_grocery', name: 'Đi chợ / Siêu thị', icon: 'shopping-cart', colorHex: '#10B981', sortOrder: 2 },
  { id: 'cat_rent', name: 'Tiền phòng', icon: 'home', colorHex: '#3B82F6', sortOrder: 3 },
  { id: 'cat_utilities', name: 'Điện nước', icon: 'zap', colorHex: '#EAB308', sortOrder: 4 },
  { id: 'cat_household', name: 'Đồ dùng gia đình', icon: 'package', colorHex: '#8B5CF6', sortOrder: 5 },
  { id: 'cat_other', name: 'Khác', icon: 'tag', colorHex: '#64748B', sortOrder: 6 },
] as const;
```

```typescript
// src/db/client.ts
import * as SQLite from 'expo-sqlite';
import { DEFAULT_CATEGORIES, SCHEMA_SQL } from './schema';

let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;

  const db = await SQLite.openDatabaseAsync('fund_app.db');
  await db.execAsync(SCHEMA_SQL);

  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT OR IGNORE INTO app_settings
      (id, member_a_name, member_b_name, low_balance_threshold_vnd, theme_mode, ai_model, updated_at)
     VALUES (1, 'Người A', 'Người B', 500000, 'system', 'gemini-2.5-flash', ?)`,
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

  await db.execAsync('PRAGMA user_version = 1;');
  dbInstance = db;
  return db;
}
```

---

## 5. ĐỘNG CƠ KẾ TOÁN THUẦN TÚY (`src/services/accountingEngine.ts`)

Module này không phụ thuộc SQLite hay React Native để có thể chạy unit test bằng Vitest với tốc độ tức thì.

```typescript
// src/services/accountingEngine.ts
import {
  Category,
  CategoryBreakdownItem,
  LedgerSummary,
  MonthlyClosingRecord,
  PeriodFilterMode,
  PeriodStats,
  Transaction,
  TrendBucket,
} from '@/types/domain';
import { formatVnd } from '@/utils/currency';

/** Tính tổng quan số dư quỹ hiện tại, công nợ chờ hoàn và bù trừ ròng 2 người */
export function computeLedgerSummary(
  transactions: readonly Transaction[],
  lowBalanceThresholdVnd: number
): LedgerSummary {
  let totalDeposits = 0;
  let totalFundExpenses = 0;
  let totalReimbursed = 0;
  let pendingFundDebtAVnd = 0;
  let pendingFundDebtBVnd = 0;
  let aOwesBGross = 0;
  let bOwesAGross = 0;

  const pendingReimburseList: Transaction[] = [];
  const pendingSplitList: Transaction[] = [];

  for (const tx of transactions) {
    if (tx.txType === 'deposit') {
      totalDeposits += tx.amountVnd;
    } else if (tx.txType === 'fund_expense') {
      totalFundExpenses += tx.amountVnd;
    } else if (tx.txType === 'advance') {
      if (tx.advanceMode === 'reimburse_from_fund') {
        if (tx.settlementStatus === 'reimbursed') {
          totalReimbursed += tx.amountVnd;
        } else if (tx.settlementStatus === 'pending') {
          pendingReimburseList.push(tx);
          if (tx.actor === 'A') pendingFundDebtAVnd += tx.amountVnd;
          else pendingFundDebtBVnd += tx.amountVnd;
        }
      } else if (tx.advanceMode === 'split_direct') {
        if (tx.settlementStatus === 'pending') {
          pendingSplitList.push(tx);
          const share = tx.splitShareVnd ?? Math.round(tx.amountVnd / 2);
          if (tx.actor === 'B') aOwesBGross += share;
          else bOwesAGross += share;
        }
      }
    }
  }

  const fundBalanceVnd = totalDeposits - totalFundExpenses - totalReimbursed;
  const effectiveFundBalanceVnd = fundBalanceVnd - pendingFundDebtAVnd - pendingFundDebtBVnd;

  return {
    fundBalanceVnd,
    effectiveFundBalanceVnd,
    isLowBalance: fundBalanceVnd < lowBalanceThresholdVnd,
    pendingFundDebtAVnd,
    pendingFundDebtBVnd,
    netAOwesBVnd: aOwesBGross - bOwesAGross,
    pendingReimburseList,
    pendingSplitList,
  };
}

/** Tạo câu mô tả chuẩn theo đặc tả nghiệp vụ cho trạng thái bù trừ */
export function formatNetSettlementLabel(
  netAOwesBVnd: number,
  memberAName: string,
  memberBName: string
): string {
  if (netAOwesBVnd > 0) {
    return `${memberAName} cần trả ${memberBName} ${formatVnd(netAOwesBVnd)}`;
  }
  if (netAOwesBVnd < 0) {
    return `${memberBName} cần trả ${memberAName} ${formatVnd(Math.abs(netAOwesBVnd))}`;
  }
  return 'Hai người đã cân bằng (0 ₫)';
}

/** Tính số dư quỹ tại mốc thời điểm đầu kỳ (trước periodStart), tận dụng bản chốt gần nhất nếu có */
export function computeOpeningBalanceBefore(
  transactions: readonly Transaction[],
  closings: readonly MonthlyClosingRecord[],
  periodStartIso: string
): number {
  const startMs = Date.parse(periodStartIso);

  // Tìm bản chốt gần nhất kết thúc trước hoặc đúng lúc periodStart
  const priorClosing = [...closings]
    .filter((c) => Date.parse(c.periodEnd) < startMs)
    .sort((a, b) => Date.parse(b.periodEnd) - Date.parse(a.periodEnd))[0];

  const baseBalance = priorClosing ? priorClosing.closingBalanceVnd : 0;
  const afterMs = priorClosing ? Date.parse(priorClosing.periodEnd) : Number.NEGATIVE_INFINITY;

  let delta = 0;
  for (const tx of transactions) {
    if (tx.txType === 'deposit') {
      const t = Date.parse(tx.occurredAt);
      if (t > afterMs && t < startMs) delta += tx.amountVnd;
    } else if (tx.txType === 'fund_expense') {
      const t = Date.parse(tx.occurredAt);
      if (t > afterMs && t < startMs) delta -= tx.amountVnd;
    } else if (
      tx.txType === 'advance' &&
      tx.advanceMode === 'reimburse_from_fund' &&
      tx.settlementStatus === 'reimbursed' &&
      tx.settledAt
    ) {
      const t = Date.parse(tx.settledAt);
      if (t > afterMs && t < startMs) delta -= tx.amountVnd;
    }
  }
  return baseBalance + delta;
}

/** Thống kê đầy đủ cho 1 kỳ (Tuần hoặc Tháng) phục vụ biểu đồ & Chốt sổ */
export function computePeriodStats(
  transactions: readonly Transaction[],
  categories: readonly Category[],
  closings: readonly MonthlyClosingRecord[],
  periodStartIso: string,
  periodEndIso: string,
  mode: PeriodFilterMode
): PeriodStats {
  const startMs = Date.parse(periodStartIso);
  const endMs = Date.parse(periodEndIso);
  const openingBalanceVnd = computeOpeningBalanceBefore(transactions, closings, periodStartIso);

  let totalDepositVnd = 0;
  let depositAVnd = 0;
  let depositBVnd = 0;
  let totalLivingExpenseVnd = 0;
  let totalFundExpenseOnlyVnd = 0;
  let totalReimbursedInPeriodVnd = 0;

  const categoryTotals = new Map<string, { totalVnd: number; txCount: number }>();

  for (const tx of transactions) {
    const occMs = Date.parse(tx.occurredAt);
    const inPeriodOcc = occMs >= startMs && occMs <= endMs;

    if (tx.txType === 'deposit' && inPeriodOcc) {
      totalDepositVnd += tx.amountVnd;
      if (tx.actor === 'A') depositAVnd += tx.amountVnd;
      else depositBVnd += tx.amountVnd;
    }

    if ((tx.txType === 'fund_expense' || tx.txType === 'advance') && inPeriodOcc) {
      totalLivingExpenseVnd += tx.amountVnd;
      if (tx.txType === 'fund_expense') {
        totalFundExpenseOnlyVnd += tx.amountVnd;
      }
      const catKey = tx.categoryId ?? 'cat_other';
      const prev = categoryTotals.get(catKey) ?? { totalVnd: 0, txCount: 0 };
      categoryTotals.set(catKey, {
        totalVnd: prev.totalVnd + tx.amountVnd,
        txCount: prev.txCount + 1,
      });
    }

    if (
      tx.txType === 'advance' &&
      tx.advanceMode === 'reimburse_from_fund' &&
      tx.settlementStatus === 'reimbursed' &&
      tx.settledAt
    ) {
      const setMs = Date.parse(tx.settledAt);
      if (setMs >= startMs && setMs <= endMs) {
        totalReimbursedInPeriodVnd += tx.amountVnd;
      }
    }
  }

  const totalFundOutflowVnd = totalFundExpenseOnlyVnd + totalReimbursedInPeriodVnd;
  const closingBalanceVnd = openingBalanceVnd + totalDepositVnd - totalFundOutflowVnd;

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(categoryTotals.entries())
    .map(([categoryId, data]) => {
      const cat = catMap.get(categoryId);
      const pct =
        totalLivingExpenseVnd > 0
          ? Math.round((data.totalVnd / totalLivingExpenseVnd) * 1000) / 10
          : 0;
      return {
        categoryId,
        categoryName: cat?.name ?? 'Khác',
        colorHex: cat?.colorHex ?? '#64748B',
        icon: cat?.icon ?? 'tag',
        totalVnd: data.totalVnd,
        percentage: pct,
        txCount: data.txCount,
      };
    })
    .sort((a, b) => b.totalVnd - a.totalVnd);

  const trendBuckets = buildTrendBuckets(transactions, startMs, endMs, mode);

  return {
    periodStart: periodStartIso,
    periodEnd: periodEndIso,
    openingBalanceVnd,
    totalDepositVnd,
    depositAVnd,
    depositBVnd,
    totalLivingExpenseVnd,
    totalFundOutflowVnd,
    closingBalanceVnd,
    categoryBreakdown,
    trendBuckets,
  };
}

function buildTrendBuckets(
  transactions: readonly Transaction[],
  startMs: number,
  endMs: number,
  mode: PeriodFilterMode
): TrendBucket[] {
  const buckets: TrendBucket[] = [];
  const startDate = new Date(startMs);

  if (mode === 'week') {
    const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    for (let i = 0; i < 7; i++) {
      const bStart = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i, 0, 0, 0, 0);
      const bEnd = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i, 23, 59, 59, 999);
      buckets.push({
        label: labels[i] ?? `D${i + 1}`,
        startIso: bStart.toISOString(),
        endIso: bEnd.toISOString(),
        expenseVnd: 0,
        depositVnd: 0,
      });
    }
  } else {
    // Chia tháng thành các tuần (1-7, 8-14, 15-21, 22-hết tháng)
    const year = startDate.getFullYear();
    const month = startDate.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    const ranges: Array<[number, number, string]> = [
      [1, 7, 'T1'],
      [8, 14, 'T2'],
      [15, 21, 'T3'],
      [22, lastDay, 'T4'],
    ];
    for (const [d1, d2, label] of ranges) {
      const bStart = new Date(year, month, d1, 0, 0, 0, 0);
      const bEnd = new Date(year, month, d2, 23, 59, 59, 999);
      buckets.push({
        label,
        startIso: bStart.toISOString(),
        endIso: bEnd.toISOString(),
        expenseVnd: 0,
        depositVnd: 0,
      });
    }
  }

  for (const tx of transactions) {
    const t = Date.parse(tx.occurredAt);
    if (t < startMs || t > endMs) continue;
    for (const b of buckets) {
      if (t >= Date.parse(b.startIso) && t <= Date.parse(b.endIso)) {
        if (tx.txType === 'deposit') b.depositVnd += tx.amountVnd;
        else b.expenseVnd += tx.amountVnd;
        break;
      }
    }
  }
  return buckets;
}
```

---

## 6. REPOSITORY SQLITE & AUDIT LOG (`src/services/transactionRepository.ts`)

```typescript
// src/services/transactionRepository.ts
import * as Crypto from 'expo-crypto';
import { getDb } from '@/db/client';
import {
  AdvanceMode,
  AppSettings,
  AuditAction,
  AuditLogEntry,
  Category,
  MemberId,
  MonthlyClosingRecord,
  SettlementStatus,
  Transaction,
  TransactionSnapshot,
  TransactionSource,
  TransactionType,
} from '@/types/domain';
import { computePeriodStats } from '@/services/accountingEngine';
import { computeSplitShareVnd, formatVnd } from '@/utils/currency';
import { getMonthRange } from '@/utils/date';

export interface CreateTransactionInput {
  txType: TransactionType;
  advanceMode: AdvanceMode | null;
  actor: MemberId;
  amountVnd: number;
  categoryId: string | null;
  note: string;
  receiptUri: string | null;
  occurredAt: string;
  source: TransactionSource;
}

export interface UpdateTransactionInput extends Omit<CreateTransactionInput, 'source'> {
  id: string;
}

function generateId(): string {
  return Crypto.randomUUID();
}

function mapRowToTransaction(row: Record<string, unknown>): Transaction {
  return {
    id: String(row.id),
    txType: row.tx_type as TransactionType,
    advanceMode: (row.advance_mode as AdvanceMode | null) ?? null,
    settlementStatus: (row.settlement_status as SettlementStatus | null) ?? null,
    actor: row.actor as MemberId,
    amountVnd: Number(row.amount_vnd),
    splitShareVnd: row.split_share_vnd !== null ? Number(row.split_share_vnd) : null,
    categoryId: (row.category_id as string | null) ?? null,
    note: String(row.note ?? ''),
    receiptUri: (row.receipt_uri as string | null) ?? null,
    occurredAt: String(row.occurred_at),
    settledAt: (row.settled_at as string | null) ?? null,
    source: (row.source as TransactionSource) ?? 'manual',
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function normalizeTransactionFields(input: CreateTransactionInput, existing?: Transaction): {
  advanceMode: AdvanceMode | null;
  settlementStatus: SettlementStatus | null;
  splitShareVnd: number | null;
  settledAt: string | null;
  categoryId: string | null;
} {
  if (!Number.isInteger(input.amountVnd) || input.amountVnd <= 0) {
    throw new Error('Số tiền phải là số nguyên dương lớn hơn 0.');
  }

  if (input.txType === 'deposit') {
    return {
      advanceMode: null,
      settlementStatus: null,
      splitShareVnd: null,
      settledAt: null,
      categoryId: input.categoryId,
    };
  }

  if (!input.categoryId) {
    throw new Error('Khoản chi tiêu bắt buộc phải có danh mục.');
  }

  if (input.txType === 'fund_expense') {
    return {
      advanceMode: null,
      settlementStatus: null,
      splitShareVnd: null,
      settledAt: null,
      categoryId: input.categoryId,
    };
  }

  if (!input.advanceMode) {
    throw new Error('Khoản ứng trước cần chọn hình thức xử lý.');
  }

  if (input.advanceMode === 'reimburse_from_fund') {
    const keepReimbursed =
      existing?.txType === 'advance' &&
      existing.advanceMode === 'reimburse_from_fund' &&
      existing.settlementStatus === 'reimbursed';
    return {
      advanceMode: 'reimburse_from_fund',
      settlementStatus: keepReimbursed ? 'reimbursed' : 'pending',
      splitShareVnd: null,
      settledAt: keepReimbursed ? existing.settledAt : null,
      categoryId: input.categoryId,
    };
  }

  const keepSettled =
    existing?.txType === 'advance' &&
    existing.advanceMode === 'split_direct' &&
    existing.settlementStatus === 'settled';
  return {
    advanceMode: 'split_direct',
    settlementStatus: keepSettled ? 'settled' : 'pending',
    splitShareVnd: computeSplitShareVnd(input.amountVnd),
    settledAt: keepSettled ? existing.settledAt : null,
    categoryId: input.categoryId,
  };
}

async function buildSnapshot(tx: Transaction, settings: AppSettings): Promise<TransactionSnapshot> {
  const db = await getDb();
  let categoryName: string | null = null;
  if (tx.categoryId) {
    const row = await db.getFirstAsync<{ name: string }>(
      'SELECT name FROM categories WHERE id = ?',
      [tx.categoryId]
    );
    categoryName = row?.name ?? null;
  }
  return {
    ...tx,
    categoryName,
    actorDisplayName: tx.actor === 'A' ? settings.memberAName : settings.memberBName,
  };
}

async function assertNotInClosedPeriod(occurredAt: string): Promise<void> {
  const db = await getDb();
  const latest = await db.getFirstAsync<{ period_key: string; period_end: string }>(
    'SELECT period_key, period_end FROM monthly_closings ORDER BY period_end DESC LIMIT 1'
  );
  if (latest && Date.parse(occurredAt) <= Date.parse(latest.period_end)) {
    throw new Error(`Không thể sửa hoặc xóa giao dịch thuộc kỳ đã chốt sổ (${latest.period_key}).`);
  }
}

async function loadSettings(): Promise<AppSettings> {
  const db = await getDb();
  const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM app_settings WHERE id = 1');
  if (!row) throw new Error('Thiếu cấu hình ứng dụng.');
  return {
    id: 1,
    memberAName: String(row.member_a_name),
    memberBName: String(row.member_b_name),
    lowBalanceThresholdVnd: Number(row.low_balance_threshold_vnd),
    themeMode: row.theme_mode as AppSettings['themeMode'],
    aiModel: String(row.ai_model),
    updatedAt: String(row.updated_at),
  };
}

export async function listAllTransactions(): Promise<Transaction[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM transactions ORDER BY occurred_at DESC, created_at DESC'
  );
  return rows.map(mapRowToTransaction);
}

export async function createTransaction(input: CreateTransactionInput): Promise<Transaction> {
  await assertNotInClosedPeriod(input.occurredAt);
  const db = await getDb();
  const settings = await loadSettings();
  const now = new Date().toISOString();
  const norm = normalizeTransactionFields(input);

  const tx: Transaction = {
    id: generateId(),
    txType: input.txType,
    advanceMode: norm.advanceMode,
    settlementStatus: norm.settlementStatus,
    actor: input.actor,
    amountVnd: input.amountVnd,
    splitShareVnd: norm.splitShareVnd,
    categoryId: norm.categoryId,
    note: input.note.trim(),
    receiptUri: input.receiptUri,
    occurredAt: input.occurredAt,
    settledAt: norm.settledAt,
    source: input.source,
    createdAt: now,
    updatedAt: now,
  };

  const afterSnap = await buildSnapshot(tx, settings);

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO transactions
        (id, tx_type, advance_mode, settlement_status, actor, amount_vnd, split_share_vnd,
         category_id, note, receipt_uri, occurred_at, settled_at, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tx.id, tx.txType, tx.advanceMode, tx.settlementStatus, tx.actor, tx.amountVnd,
        tx.splitShareVnd, tx.categoryId, tx.note, tx.receiptUri, tx.occurredAt,
        tx.settledAt, tx.source, tx.createdAt, tx.updatedAt,
      ]
    );

    await db.runAsync(
      `INSERT INTO audit_logs (id, transaction_id, action, before_json, after_json, summary_text, performed_at)
       VALUES (?, ?, 'create', NULL, ?, ?, ?)`,
      [
        generateId(),
        tx.id,
        JSON.stringify(afterSnap),
        `${afterSnap.actorDisplayName} tạo giao dịch ${formatVnd(tx.amountVnd)}`,
        now,
      ]
    );
  });

  return tx;
}

export async function updateTransaction(input: UpdateTransactionInput): Promise<Transaction> {
  const db = await getDb();
  const row = await db.getFirstAsync<Record<string, unknown>>(
    'SELECT * FROM transactions WHERE id = ?',
    [input.id]
  );
  if (!row) throw new Error('Không tìm thấy giao dịch để cập nhật.');

  const existing = mapRowToTransaction(row);
  await assertNotInClosedPeriod(existing.occurredAt);
  await assertNotInClosedPeriod(input.occurredAt);

  const settings = await loadSettings();
  const beforeSnap = await buildSnapshot(existing, settings);
  const now = new Date().toISOString();
  const norm = normalizeTransactionFields({ ...input, source: existing.source }, existing);

  const updated: Transaction = {
    ...existing,
    txType: input.txType,
    advanceMode: norm.advanceMode,
    settlementStatus: norm.settlementStatus,
    actor: input.actor,
    amountVnd: input.amountVnd,
    splitShareVnd: norm.splitShareVnd,
    categoryId: norm.categoryId,
    note: input.note.trim(),
    receiptUri: input.receiptUri,
    occurredAt: input.occurredAt,
    settledAt: norm.settledAt,
    updatedAt: now,
  };

  const afterSnap = await buildSnapshot(updated, settings);

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE transactions SET
        tx_type = ?, advance_mode = ?, settlement_status = ?, actor = ?,
        amount_vnd = ?, split_share_vnd = ?, category_id = ?, note = ?,
        receipt_uri = ?, occurred_at = ?, settled_at = ?, updated_at = ?
       WHERE id = ?`,
      [
        updated.txType, updated.advanceMode, updated.settlementStatus, updated.actor,
        updated.amountVnd, updated.splitShareVnd, updated.categoryId, updated.note,
        updated.receiptUri, updated.occurredAt, updated.settledAt, updated.updatedAt,
        updated.id,
      ]
    );

    await db.runAsync(
      `INSERT INTO audit_logs (id, transaction_id, action, before_json, after_json, summary_text, performed_at)
       VALUES (?, ?, 'update', ?, ?, ?, ?)`,
      [
        generateId(),
        updated.id,
        JSON.stringify(beforeSnap),
        JSON.stringify(afterSnap),
        `Sửa giao dịch: ${formatVnd(beforeSnap.amountVnd)} -> ${formatVnd(afterSnap.amountVnd)}`,
        now,
      ]
    );
  });

  return updated;
}

export async function deleteTransaction(id: string): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<Record<string, unknown>>(
    'SELECT * FROM transactions WHERE id = ?',
    [id]
  );
  if (!row) throw new Error('Không tìm thấy giao dịch để xóa.');

  const existing = mapRowToTransaction(row);
  await assertNotInClosedPeriod(existing.occurredAt);

  const settings = await loadSettings();
  const beforeSnap = await buildSnapshot(existing, settings);
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM transactions WHERE id = ?', [id]);
    await db.runAsync(
      `INSERT INTO audit_logs (id, transaction_id, action, before_json, after_json, summary_text, performed_at)
       VALUES (?, ?, 'delete', ?, NULL, ?, ?)`,
      [
        generateId(),
        id,
        JSON.stringify(beforeSnap),
        `Xóa giao dịch ${formatVnd(beforeSnap.amountVnd)} (${beforeSnap.note || beforeSnap.categoryName || 'Không ghi chú'})`,
        now,
      ]
    );
  });
}

/** Đánh dấu "Đã hoàn" cho khoản ứng hoàn từ quỹ, hoặc "Đã thanh toán" cho khoản chia riêng */
export async function markAdvanceCompleted(id: string): Promise<Transaction> {
  const db = await getDb();
  const row = await db.getFirstAsync<Record<string, unknown>>(
    'SELECT * FROM transactions WHERE id = ?',
    [id]
  );
  if (!row) throw new Error('Không tìm thấy khoản ứng trước.');
  const existing = mapRowToTransaction(row);

  if (existing.txType !== 'advance' || existing.settlementStatus !== 'pending') {
    throw new Error('Giao dịch này không ở trạng thái chờ hoàn/thanh toán.');
  }

  const nextStatus: SettlementStatus =
    existing.advanceMode === 'reimburse_from_fund' ? 'reimbursed' : 'settled';
  const action: AuditAction = nextStatus === 'reimbursed' ? 'reimburse' : 'settle';
  const now = new Date().toISOString();
  const settings = await loadSettings();
  const beforeSnap = await buildSnapshot(existing, settings);

  const updated: Transaction = {
    ...existing,
    settlementStatus: nextStatus,
    settledAt: now,
    updatedAt: now,
  };
  const afterSnap = await buildSnapshot(updated, settings);

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE transactions SET settlement_status = ?, settled_at = ?, updated_at = ? WHERE id = ?',
      [nextStatus, now, now, id]
    );

    const summaryText =
      nextStatus === 'reimbursed'
        ? `Đã hoàn từ quỹ ${formatVnd(updated.amountVnd)} cho ${afterSnap.actorDisplayName}`
        : `Đã thanh toán bù trừ khoản ${formatVnd(updated.amountVnd)} (${afterSnap.actorDisplayName} ứng)`;

    await db.runAsync(
      `INSERT INTO audit_logs (id, transaction_id, action, before_json, after_json, summary_text, performed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [generateId(), id, action, JSON.stringify(beforeSnap), JSON.stringify(afterSnap), summaryText, now]
    );
  });

  return updated;
}

/** Thanh toán toàn bộ nợ bù trừ ròng 50/50 trong một transaction */
export async function settleAllDirectSplits(): Promise<number> {
  const db = await getDb();
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT * FROM transactions
     WHERE tx_type = 'advance' AND advance_mode = 'split_direct' AND settlement_status = 'pending'`
  );
  if (rows.length === 0) return 0;

  const settings = await loadSettings();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const row of rows) {
      const existing = mapRowToTransaction(row);
      const beforeSnap = await buildSnapshot(existing, settings);
      const updated: Transaction = {
        ...existing,
        settlementStatus: 'settled',
        settledAt: now,
        updatedAt: now,
      };
      const afterSnap = await buildSnapshot(updated, settings);

      await db.runAsync(
        `UPDATE transactions SET settlement_status = 'settled', settled_at = ?, updated_at = ? WHERE id = ?`,
        [now, now, existing.id]
      );
      await db.runAsync(
        `INSERT INTO audit_logs (id, transaction_id, action, before_json, after_json, summary_text, performed_at)
         VALUES (?, ?, 'settle', ?, ?, ?, ?)`,
        [
          generateId(),
          existing.id,
          JSON.stringify(beforeSnap),
          JSON.stringify(afterSnap),
          `Thanh toán bù trừ ròng: hoàn tất khoản ${formatVnd(existing.amountVnd)}`,
          now,
        ]
      );
    }
  });

  return rows.length;
}

/** Chốt sổ cuối tháng và lưu snapshot bất biến */
export async function closeMonthPeriod(periodKey: string): Promise<MonthlyClosingRecord> {
  const db = await getDb();
  const existing = await db.getFirstAsync<Record<string, unknown>>(
    'SELECT * FROM monthly_closings WHERE period_key = ?',
    [periodKey]
  );
  if (existing) {
    throw new Error(`Tháng ${periodKey} đã được chốt sổ trước đó.`);
  }

  const { startIso, endIso } = getMonthRange(periodKey);
  const allTx = await listAllTransactions();
  const catRows = await db.getAllAsync<Record<string, unknown>>('SELECT * FROM categories ORDER BY sort_order ASC');
  const categories: Category[] = catRows.map((c) => ({
    id: String(c.id),
    name: String(c.name),
    icon: String(c.icon),
    colorHex: String(c.color_hex),
    sortOrder: Number(c.sort_order),
    isDefault: Number(c.is_default) === 1,
    isArchived: Number(c.is_archived) === 1,
    createdAt: String(c.created_at),
    updatedAt: String(c.updated_at),
  }));

  const closingRows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM monthly_closings ORDER BY period_end ASC'
  );
  const closings: MonthlyClosingRecord[] = closingRows.map((r) => ({
    id: String(r.id),
    periodKey: String(r.period_key),
    periodStart: String(r.period_start),
    periodEnd: String(r.period_end),
    openingBalanceVnd: Number(r.opening_balance_vnd),
    totalDepositVnd: Number(r.total_deposit_vnd),
    depositAVnd: Number(r.deposit_a_vnd),
    depositBVnd: Number(r.deposit_b_vnd),
    totalFundExpenseVnd: Number(r.total_fund_expense_vnd),
    totalReimbursedVnd: Number(r.total_reimbursed_vnd),
    closingBalanceVnd: Number(r.closing_balance_vnd),
    pendingFundDebtAVnd: Number(r.pending_fund_debt_a_vnd),
    pendingFundDebtBVnd: Number(r.pending_fund_debt_b_vnd),
    netAOwesBVnd: Number(r.net_a_owes_b_vnd),
    snapshotJson: String(r.snapshot_json),
    closedAt: String(r.closed_at),
  }));

  const stats = computePeriodStats(allTx, categories, closings, startIso, endIso, 'month');
  const endMs = Date.parse(endIso);

  let totalFundExpenseOnly = 0;
  let totalReimbursedOnly = 0;
  let pendingDebtA = 0;
  let pendingDebtB = 0;
  let aOwesB = 0;
  let bOwesA = 0;

  for (const tx of allTx) {
    const occMs = Date.parse(tx.occurredAt);
    if (tx.txType === 'fund_expense' && occMs >= Date.parse(startIso) && occMs <= endMs) {
      totalFundExpenseOnly += tx.amountVnd;
    }
    if (
      tx.txType === 'advance' &&
      tx.advanceMode === 'reimburse_from_fund' &&
      tx.settlementStatus === 'reimbursed' &&
      tx.settledAt &&
      Date.parse(tx.settledAt) >= Date.parse(startIso) &&
      Date.parse(tx.settledAt) <= endMs
    ) {
      totalReimbursedOnly += tx.amountVnd;
    }
    if (tx.txType === 'advance' && tx.settlementStatus === 'pending' && occMs <= endMs) {
      if (tx.advanceMode === 'reimburse_from_fund') {
        if (tx.actor === 'A') pendingDebtA += tx.amountVnd;
        else pendingDebtB += tx.amountVnd;
      } else if (tx.advanceMode === 'split_direct') {
        const share = tx.splitShareVnd ?? Math.round(tx.amountVnd / 2);
        if (tx.actor === 'B') aOwesB += share;
        else bOwesA += share;
      }
    }
  }

  const settings = await loadSettings();
  const now = new Date().toISOString();
  const record: MonthlyClosingRecord = {
    id: generateId(),
    periodKey,
    periodStart: startIso,
    periodEnd: endIso,
    openingBalanceVnd: stats.openingBalanceVnd,
    totalDepositVnd: stats.totalDepositVnd,
    depositAVnd: stats.depositAVnd,
    depositBVnd: stats.depositBVnd,
    totalFundExpenseVnd: totalFundExpenseOnly,
    totalReimbursedVnd: totalReimbursedOnly,
    closingBalanceVnd: stats.closingBalanceVnd,
    pendingFundDebtAVnd: pendingDebtA,
    pendingFundDebtBVnd: pendingDebtB,
    netAOwesBVnd: aOwesB - bOwesA,
    snapshotJson: JSON.stringify({
      memberAName: settings.memberAName,
      memberBName: settings.memberBName,
      totalLivingExpenseVnd: stats.totalLivingExpenseVnd,
      categoryBreakdown: stats.categoryBreakdown,
    }),
    closedAt: now,
  };

  await db.runAsync(
    `INSERT INTO monthly_closings
      (id, period_key, period_start, period_end, opening_balance_vnd, total_deposit_vnd,
       deposit_a_vnd, deposit_b_vnd, total_fund_expense_vnd, total_reimbursed_vnd,
       closing_balance_vnd, pending_fund_debt_a_vnd, pending_fund_debt_b_vnd,
       net_a_owes_b_vnd, snapshot_json, closed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.id, record.periodKey, record.periodStart, record.periodEnd,
      record.openingBalanceVnd, record.totalDepositVnd, record.depositAVnd,
      record.depositBVnd, record.totalFundExpenseVnd, record.totalReimbursedVnd,
      record.closingBalanceVnd, record.pendingFundDebtAVnd, record.pendingFundDebtBVnd,
      record.netAOwesBVnd, record.snapshotJson, record.closedAt,
    ]
  );

  return record;
}

export async function listAuditLogs(limit = 200): Promise<AuditLogEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM audit_logs ORDER BY performed_at DESC LIMIT ?',
    [limit]
  );
  return rows.map((r) => ({
    id: String(r.id),
    transactionId: String(r.transaction_id),
    action: r.action as AuditAction,
    beforeJson: (r.before_json as string | null) ?? null,
    afterJson: (r.after_json as string | null) ?? null,
    summaryText: String(r.summary_text),
    performedAt: String(r.performed_at),
  }));
}
```

---

## 7. DỊCH VỤ CHAT AI GEMINI (`src/services/geminiParser.ts`)

```typescript
// src/services/geminiParser.ts
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import {
  AIPreviewDraft,
  AdvanceMode,
  Category,
  MemberId,
  TransactionType,
} from '@/types/domain';

const API_KEY_STORAGE_KEY = 'gemini_api_key';

export async function getStoredGeminiApiKey(): Promise<string | null> {
  const key = await SecureStore.getItemAsync(API_KEY_STORAGE_KEY);
  return key && key.trim().length > 0 ? key.trim() : null;
}

export async function saveGeminiApiKey(apiKey: string): Promise<void> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    await SecureStore.deleteItemAsync(API_KEY_STORAGE_KEY);
    return;
  }
  await SecureStore.setItemAsync(API_KEY_STORAGE_KEY, cleaned, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED,
  });
}

interface GeminiRawItem {
  tx_type?: string;
  advance_mode?: string | null;
  actor?: string;
  amount_vnd?: number;
  category_name?: string | null;
  note?: string;
  day_offset?: number;
  confidence?: number;
}

export interface GeminiParseResult {
  items: AIPreviewDraft[];
  assistantReply: string;
}

export function buildGeminiSystemInstruction(
  memberAName: string,
  memberBName: string,
  categories: readonly Category[]
): string {
  const activeCatNames = categories.filter((c) => !c.isArchived).map((c) => c.name);
  return [
    'Bạn là trợ lý phân tích giao dịch tài chính tiếng Việt cho ứng dụng quản lý quỹ 2 người.',
    `Thành viên A tên "${memberAName}" (actor="A"). Thành viên B tên "${memberBName}" (actor="B").`,
    `Danh mục hiện có: ${activeCatNames.join(', ')}.`,
    'Quy tắc bóc tách từng khoản trong tin nhắn thành mảng JSON `items`:',
    '1. `tx_type`: "deposit" (nạp quỹ), "fund_expense" (chi trực tiếp từ quỹ chung), hoặc "advance" (ứng tiền túi). Nếu người dùng chỉ nói tên món + giá mà không nói ứng/nạp thì mặc định "fund_expense".',
    '2. `advance_mode`: chỉ đặt "reimburse_from_fund" (hoàn từ quỹ) hoặc "split_direct" (chia riêng/chia đôi 50-50) khi `tx_type`="advance"; ngược lại null. Nếu nói "ứng trước" mà không nói rõ cách trả thì mặc định "reimburse_from_fund".',
    '3. `actor`: "A" hoặc "B" dựa trên tên hoặc ký hiệu A/B trong câu; mặc định "A" nếu không nêu.',
    '4. `amount_vnd`: số nguyên VNĐ dương (ví dụ: 35k -> 35000, 1 triệu / 1tr -> 1000000, 1tr2 -> 1200000).',
    '5. `category_name`: chọn tên khớp nhất từ danh mục hiện có (hoặc null nếu là deposit).',
    '6. `note`: mô tả ngắn gọn tự nhiên (VD "Mua rau", "Ăn tối").',
    '7. `day_offset`: 0 là hôm nay, -1 là hôm qua, -2 là hôm kia.',
    '8. `confidence`: số thực 0..1.',
    'Luôn trả về JSON thuần đúng schema: {"assistant_reply": string, "items": [...]}.',
  ].join('\n');
}

export function normalizeGeminiPayload(
  rawJsonText: string,
  categories: readonly Category[],
  now = new Date()
): GeminiParseResult {
  const cleaned = rawJsonText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as {
    assistant_reply?: string;
    items?: GeminiRawItem[];
  };

  if (!Array.isArray(parsed.items)) {
    throw new Error('Phản hồi AI không chứa danh sách giao dịch hợp lệ.');
  }

  const activeCats = categories.filter((c) => !c.isArchived);
  const fallbackCat = activeCats.find((c) => c.id === 'cat_other') ?? activeCats[0] ?? null;

  const items: AIPreviewDraft[] = [];
  for (const raw of parsed.items) {
    const amount = Math.round(Number(raw.amount_vnd ?? 0));
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const txType: TransactionType =
      raw.tx_type === 'deposit' || raw.tx_type === 'advance' ? raw.tx_type : 'fund_expense';

    let advanceMode: AdvanceMode | null = null;
    if (txType === 'advance') {
      advanceMode = raw.advance_mode === 'split_direct' ? 'split_direct' : 'reimburse_from_fund';
    }

    const actor: MemberId = raw.actor === 'B' ? 'B' : 'A';
    const matchedCat =
      txType === 'deposit'
        ? null
        : activeCats.find(
            (c) => c.name.trim().toLowerCase() === String(raw.category_name ?? '').trim().toLowerCase()
          ) ?? fallbackCat;

    const offsetDays = Number.isInteger(raw.day_offset) ? Number(raw.day_offset) : 0;
    const occurredDate = new Date(now);
    occurredDate.setDate(occurredDate.getDate() + offsetDays);

    items.push({
      draftId: Crypto.randomUUID(),
      txType,
      advanceMode,
      actor,
      amountVnd: amount,
      categoryId: matchedCat?.id ?? null,
      suggestedCategoryName: matchedCat?.name ?? null,
      note: String(raw.note ?? '').trim(),
      occurredAt: occurredDate.toISOString(),
      confidence: Math.min(1, Math.max(0, Number(raw.confidence ?? 0.9))),
      savedTransactionId: null,
      discarded: false,
    });
  }

  return {
    assistantReply:
      typeof parsed.assistant_reply === 'string' && parsed.assistant_reply.trim()
        ? parsed.assistant_reply.trim()
        : `Đã nhận diện ${items.length} giao dịch. Kiểm tra và bấm Xác nhận lưu.`,
    items,
  };
}

export async function parseMessageWithGemini(params: {
  message: string;
  memberAName: string;
  memberBName: string;
  categories: readonly Category[];
  model?: string;
}): Promise<GeminiParseResult> {
  const apiKey = await getStoredGeminiApiKey();
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }

  const model = params.model || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: buildGeminiSystemInstruction(
              params.memberAName,
              params.memberBName,
              params.categories
            ),
          },
        ],
      },
      contents: [{ role: 'user', parts: [{ text: params.message }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new Error('INVALID_API_KEY');
    }
    if (response.status === 429) {
      throw new Error('RATE_LIMITED');
    }
    throw new Error(`GEMINI_HTTP_${response.status}`);
  }

  const json = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('EMPTY_AI_RESPONSE');
  }

  return normalizeGeminiPayload(text, params.categories);
}
```

---

## 8. XUẤT DỮ LIỆU CSV/EXCEL & TÓM TẮT ZALO (`src/services/exportService.ts`)

```typescript
// src/services/exportService.ts
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  AppSettings,
  Category,
  LedgerSummary,
  PeriodStats,
  Transaction,
} from '@/types/domain';
import { formatNetSettlementLabel } from '@/services/accountingEngine';
import { formatVnd } from '@/utils/currency';
import { formatVnDateTime } from '@/utils/date';

/** Chống CSV injection và bọc dấu nháy kép chuẩn RFC 4180 */
export function escapeCsvField(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

function getTxTypeLabel(tx: Transaction): string {
  if (tx.txType === 'deposit') return 'Nạp quỹ';
  if (tx.txType === 'fund_expense') return 'Chi quỹ';
  return tx.advanceMode === 'reimburse_from_fund'
    ? 'Ứng trước (Hoàn từ quỹ)'
    : 'Ứng trước (Chia riêng 50/50)';
}

function getStatusLabel(tx: Transaction): string {
  if (tx.txType !== 'advance') return 'Hoàn tất';
  if (tx.settlementStatus === 'reimbursed') return 'Đã hoàn từ quỹ';
  if (tx.settlementStatus === 'settled') return 'Đã thanh toán';
  return tx.advanceMode === 'reimburse_from_fund' ? 'Quỹ đang nợ' : 'Chờ thanh toán 50/50';
}

/** Tạo nội dung CSV có UTF-8 BOM để mở đúng tiếng Việt trong Excel trên iPhone/Windows */
export function buildTransactionsCsv(
  transactions: readonly Transaction[],
  categories: readonly Category[],
  settings: AppSettings
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const headers = [
    'Mã GD',
    'Thời gian',
    'Loại giao dịch',
    'Người thực hiện',
    'Danh mục',
    'Số tiền (VNĐ)',
    'Phần chia 50% (VNĐ)',
    'Trạng thái',
    'Ngày hoàn/thanh toán',
    'Ghi chú',
    'Nguồn nhập',
  ];

  const rows = transactions.map((tx) => {
    const actorName = tx.actor === 'A' ? settings.memberAName : settings.memberBName;
    const catName = tx.categoryId ? catMap.get(tx.categoryId) ?? 'Khác' : '';
    return [
      escapeCsvField(tx.id),
      escapeCsvField(formatVnDateTime(tx.occurredAt)),
      escapeCsvField(getTxTypeLabel(tx)),
      escapeCsvField(actorName),
      escapeCsvField(catName),
      escapeCsvField(tx.amountVnd),
      escapeCsvField(tx.splitShareVnd ?? ''),
      escapeCsvField(getStatusLabel(tx)),
      escapeCsvField(tx.settledAt ? formatVnDateTime(tx.settledAt) : ''),
      escapeCsvField(tx.note),
      escapeCsvField(tx.source === 'ai_chat' ? 'Chat AI' : 'Thủ công'),
    ].join(',');
  });

  return '\uFEFF' + [headers.map(escapeCsvField).join(','), ...rows].join('\r\n');
}

export async function shareTransactionsCsv(
  periodLabel: string,
  transactions: readonly Transaction[],
  categories: readonly Category[],
  settings: AppSettings
): Promise<string> {
  const csv = buildTransactionsCsv(transactions, categories, settings);
  const safeName = periodLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileUri = `${FileSystem.cacheDirectory}quy_chung_${safeName}.csv`;

  await FileSystem.writeAsStringAsync(fileUri, csv, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'text/csv',
      dialogTitle: `Xuất sổ quỹ ${periodLabel}`,
      UTI: 'public.comma-separated-values-text',
    });
  }
  return fileUri;
}

/** Tạo bản tóm tắt văn bản gọn gàng gửi qua Zalo / Messenger */
export function buildTextSummaryReport(
  periodLabel: string,
  stats: PeriodStats,
  ledger: LedgerSummary,
  settings: AppSettings
): string {
  const lines: string[] = [
    `📊 BÁO CÁO QUỸ CHUNG — ${periodLabel.toUpperCase()}`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `• Số dư đầu kỳ: ${formatVnd(stats.openingBalanceVnd)}`,
    `• Tổng nạp vào quỹ: ${formatVnd(stats.totalDepositVnd)}`,
    `  - ${settings.memberAName}: ${formatVnd(stats.depositAVnd)}`,
    `  - ${settings.memberBName}: ${formatVnd(stats.depositBVnd)}`,
    `• Tổng chi sinh hoạt: ${formatVnd(stats.totalLivingExpenseVnd)}`,
    `• Tiền đã xuất từ quỹ: ${formatVnd(stats.totalFundOutflowVnd)}`,
    `• Số dư quỹ hiện tại: ${formatVnd(ledger.fundBalanceVnd)}`,
    ``,
    `📂 CHI TIẾT THEO DANH MỤC:`,
  ];

  if (stats.categoryBreakdown.length === 0) {
    lines.push('  (Chưa phát sinh chi tiêu trong kỳ)');
  } else {
    for (const item of stats.categoryBreakdown) {
      lines.push(`  • ${item.categoryName}: ${formatVnd(item.totalVnd)} (${item.percentage}%)`);
    }
  }

  lines.push(``);
  lines.push(`⚖️ CÔNG NỢ & BÙ TRỪ HIỆN TẠI:`);
  if (ledger.pendingFundDebtAVnd > 0) {
    lines.push(`  • Quỹ đang nợ ${settings.memberAName}: ${formatVnd(ledger.pendingFundDebtAVnd)}`);
  }
  if (ledger.pendingFundDebtBVnd > 0) {
    lines.push(`  • Quỹ đang nợ ${settings.memberBName}: ${formatVnd(ledger.pendingFundDebtBVnd)}`);
  }
  lines.push(`  • Bù trừ 50/50: ${formatNetSettlementLabel(ledger.netAOwesBVnd, settings.memberAName, settings.memberBName)}`);

  return lines.join('\n');
}

export async function copySummaryToClipboard(text: string): Promise<void> {
  await Clipboard.setStringAsync(text);
}
```

---

## 9. HỆ THỐNG MÀU LIGHT/DARK & COMPONENT UI TRỌNG TÂM

### `src/theme/tokens.ts`
```typescript
// src/theme/tokens.ts
export interface AppThemeTokens {
  isDark: boolean;
  bgCanvas: string;
  bgSurface: string;
  bgElevated: string;
  bgSubtle: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  brandPrimary: string;
  positive: string;
  positiveBg: string;
  expense: string;
  expenseBg: string;
  amber: string;
  amberBg: string;
  heroGradientStart: string;
  heroGradientEnd: string;
}

export const LIGHT_THEME: AppThemeTokens = {
  isDark: false,
  bgCanvas: '#F5F7FA',
  bgSurface: '#FFFFFF',
  bgElevated: '#FFFFFF',
  bgSubtle: '#EDF1F7',
  borderSubtle: '#E2E8F0',
  textPrimary: '#0F172A',
  textSecondary: '#64748B',
  textMuted: '#94A3B8',
  brandPrimary: '#1D4ED8',
  positive: '#16A34A',
  positiveBg: '#DCFCE7',
  expense: '#E11D48',
  expenseBg: '#FFE4E6',
  amber: '#D97706',
  amberBg: '#FEF3C7',
  heroGradientStart: '#0F172A',
  heroGradientEnd: '#1E3A8A',
};

export const DARK_THEME: AppThemeTokens = {
  isDark: true,
  bgCanvas: '#0B0F17',
  bgSurface: '#151B26',
  bgElevated: '#1C2433',
  bgSubtle: '#222B3C',
  borderSubtle: '#283347',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  brandPrimary: '#3B82F6',
  positive: '#22C55E',
  positiveBg: '#052E16',
  expense: '#FB7185',
  expenseBg: '#4C0519',
  amber: '#FBBF24',
  amberBg: '#451A03',
  heroGradientStart: '#172554',
  heroGradientEnd: '#1E293B',
};
```

### `src/components/QuickAddSheet.tsx`
```tsx
// src/components/QuickAddSheet.tsx
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Calendar, Camera, Image as ImageIcon, X } from 'lucide-react-native';
import {
  AdvanceMode,
  AppSettings,
  Category,
  MemberId,
  Transaction,
  TransactionType,
} from '@/types/domain';
import { AppThemeTokens } from '@/theme/tokens';
import { appendTripleZeroVnd, formatVnd, parseVndInput } from '@/utils/currency';
import { formatVnDateTime } from '@/utils/date';
import { CreateTransactionInput } from '@/services/transactionRepository';

const QUICK_CHIPS = [
  { label: '20k', value: 20_000 },
  { label: '50k', value: 50_000 },
  { label: '100k', value: 100_000 },
  { label: '200k', value: 200_000 },
  { label: '500k', value: 500_000 },
];

interface QuickAddSheetProps {
  theme: AppThemeTokens;
  settings: AppSettings;
  categories: readonly Category[];
  initialType?: TransactionType;
  editingTransaction?: Transaction | null;
  onSubmit: (input: CreateTransactionInput, editId?: string) => Promise<void>;
  onClose: () => void;
}

export function QuickAddSheet({
  theme,
  settings,
  categories,
  initialType = 'fund_expense',
  editingTransaction = null,
  onSubmit,
  onClose,
}: QuickAddSheetProps) {
  const activeCategories = useMemo(
    () => categories.filter((c) => !c.isArchived || c.id === editingTransaction?.categoryId),
    [categories, editingTransaction?.categoryId]
  );

  const [txType, setTxType] = useState<TransactionType>(
    editingTransaction?.txType ?? initialType
  );
  const [advanceMode, setAdvanceMode] = useState<AdvanceMode>(
    editingTransaction?.advanceMode ?? 'reimburse_from_fund'
  );
  const [actor, setActor] = useState<MemberId>(editingTransaction?.actor ?? 'A');
  const [amountVnd, setAmountVnd] = useState<number>(editingTransaction?.amountVnd ?? 0);
  const [categoryId, setCategoryId] = useState<string | null>(
    editingTransaction?.categoryId ?? activeCategories[0]?.id ?? null
  );
  const [note, setNote] = useState(editingTransaction?.note ?? '');
  const [occurredAt, setOccurredAt] = useState<string>(
    editingTransaction?.occurredAt ?? new Date().toISOString()
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [receiptUri, setReceiptUri] = useState<string | null>(
    editingTransaction?.receiptUri ?? null
  );
  const [submitting, setSubmitting] = useState(false);

  const amountColor =
    txType === 'deposit'
      ? theme.positive
      : txType === 'fund_expense'
      ? theme.expense
      : theme.amber;

  async function compressAndStoreReceipt(sourceUri: string): Promise<string> {
    const dir = `${FileSystem.documentDirectory}receipts/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    const result = await ImageManipulator.manipulateAsync(
      sourceUri,
      [{ resize: { width: 1280 } }],
      { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG }
    );
    const filename = `receipt_${Date.now()}.jpg`;
    const dest = `${dir}${filename}`;
    await FileSystem.copyAsync({ from: result.uri, to: dest });
    return dest;
  }

  async function handlePickReceipt(fromCamera: boolean) {
    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('Thiếu quyền truy cập', 'Vui lòng cấp quyền ảnh/camera trong Cài đặt iPhone.');
      return;
    }

    const res = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.85 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.85 });

    if (!res.canceled && res.assets[0]) {
      const saved = await compressAndStoreReceipt(res.assets[0].uri);
      setReceiptUri(saved);
    }
  }

  async function handleSave() {
    if (amountVnd <= 0) {
      Alert.alert('Chưa nhập số tiền', 'Vui lòng nhập số tiền lớn hơn 0 ₫.');
      return;
    }
    if (txType !== 'deposit' && !categoryId) {
      Alert.alert('Thiếu danh mục', 'Vui lòng chọn danh mục chi tiêu.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          txType,
          advanceMode: txType === 'advance' ? advanceMode : null,
          actor,
          amountVnd,
          categoryId: txType === 'deposit' ? null : categoryId,
          note,
          receiptUri,
          occurredAt,
          source: editingTransaction?.source ?? 'manual',
        },
        editingTransaction?.id
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } catch (err) {
      Alert.alert('Không thể lưu', err instanceof Error ? err.message : 'Lỗi không xác định.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bgElevated }]}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={12}>
          <Text style={[styles.headerAction, { color: theme.textSecondary }]}>Đóng</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
          {editingTransaction ? 'Chỉnh sửa giao dịch' : 'Thêm giao dịch'}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
        {/* Chọn loại giao dịch */}
        <View style={[styles.segmentRow, { backgroundColor: theme.bgSubtle }]}>
          {(
            [
              ['fund_expense', 'Chi quỹ'],
              ['deposit', 'Nạp quỹ'],
              ['advance', 'Ứng trước'],
            ] as const
          ).map(([key, label]) => {
            const active = txType === key;
            return (
              <Pressable
                key={key}
                onPress={() => {
                  Haptics.selectionAsync();
                  setTxType(key);
                }}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: theme.bgSurface },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? theme.textPrimary : theme.textSecondary },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Chọn hình thức ứng trước */}
        {txType === 'advance' && (
          <View style={styles.advanceBox}>
            {(
              [
                ['reimburse_from_fund', 'Hoàn lại từ quỹ', 'Quỹ sẽ nợ người ứng'],
                ['split_direct', 'Chia riêng 50/50', 'Không trừ vào quỹ chung'],
              ] as const
            ).map(([modeKey, title, subtitle]) => {
              const selected = advanceMode === modeKey;
              return (
                <Pressable
                  key={modeKey}
                  onPress={() => setAdvanceMode(modeKey)}
                  style={[
                    styles.advanceOption,
                    {
                      backgroundColor: selected ? theme.amberBg : theme.bgSurface,
                      borderColor: selected ? theme.amber : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text style={[styles.advanceTitle, { color: theme.textPrimary }]}>{title}</Text>
                  <Text style={[styles.advanceSub, { color: theme.textSecondary }]}>{subtitle}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Ô nhập tiền VNĐ & Chip mệnh giá */}
        <View style={[styles.amountCard, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <TextInput
            keyboardType="number-pad"
            value={amountVnd > 0 ? formatVnd(amountVnd).replace(' ₫', '') : ''}
            onChangeText={(txt) => setAmountVnd(parseVndInput(txt))}
            placeholder="0"
            placeholderTextColor={theme.textMuted}
            style={[styles.amountInput, { color: amountColor }]}
          />
          <Text style={[styles.currencySuffix, { color: amountColor }]}>₫</Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {QUICK_CHIPS.map((chip) => (
            <Pressable
              key={chip.label}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setAmountVnd(chip.value);
              }}
              style={[styles.chip, { backgroundColor: theme.bgSubtle }]}
            >
              <Text style={[styles.chipText, { color: theme.textPrimary }]}>{chip.label}</Text>
            </Pressable>
          ))}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setAmountVnd((prev) => appendTripleZeroVnd(prev));
            }}
            style={[styles.chip, { backgroundColor: theme.brandPrimary }]}
          >
            <Text style={[styles.chipText, { color: '#FFFFFF' }]}>+000</Text>
          </Pressable>
        </ScrollView>

        {/* Người thực hiện */}
        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Người thực hiện</Text>
        <View style={styles.actorRow}>
          {(['A', 'B'] as const).map((m) => {
            const active = actor === m;
            const label = m === 'A' ? settings.memberAName : settings.memberBName;
            return (
              <Pressable
                key={m}
                onPress={() => setActor(m)}
                style={[
                  styles.actorPill,
                  {
                    backgroundColor: active ? theme.brandPrimary : theme.bgSubtle,
                  },
                ]}
              >
                <Text style={{ color: active ? '#FFFFFF' : theme.textPrimary, fontWeight: '600' }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Danh mục (chỉ hiện khi Chi quỹ / Ứng trước) */}
        {txType !== 'deposit' && (
          <>
            <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Danh mục</Text>
            <View style={styles.categoryWrap}>
              {activeCategories.map((cat) => {
                const selected = categoryId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCategoryId(cat.id)}
                    style={[
                      styles.catChip,
                      {
                        backgroundColor: selected ? cat.colorHex : theme.bgSubtle,
                      },
                    ]}
                  >
                    <Text style={{ color: selected ? '#FFFFFF' : theme.textPrimary, fontSize: 13, fontWeight: '500' }}>
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {/* Ngày giờ & Ghi chú & Hóa đơn */}
        <Pressable
          onPress={() => setShowDatePicker((prev) => !prev)}
          style={[
            styles.dateRow,
            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
          ]}
        >
          <Calendar size={16} color={theme.textSecondary} />
          <Text style={{ color: theme.textPrimary, fontSize: 14, marginLeft: 8, fontWeight: '500' }}>
            {formatVnDateTime(occurredAt)}
          </Text>
        </Pressable>

        {showDatePicker && (
          <DateTimePicker
            value={new Date(occurredAt)}
            mode="datetime"
            display="spinner"
            onChange={(_, selected) => {
              if (selected) setOccurredAt(selected.toISOString());
            }}
          />
        )}

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Ghi chú (VD: Mua rau, ăn tối...)"
          placeholderTextColor={theme.textMuted}
          style={[
            styles.noteInput,
            { backgroundColor: theme.bgSurface, color: theme.textPrimary, borderColor: theme.borderSubtle },
          ]}
        />

        <View style={styles.receiptRow}>
          <Pressable
            onPress={() => handlePickReceipt(true)}
            style={[styles.receiptBtn, { backgroundColor: theme.bgSubtle }]}
          >
            <Camera size={18} color={theme.textPrimary} />
            <Text style={{ color: theme.textPrimary, marginLeft: 6, fontWeight: '500' }}>Chụp hóa đơn</Text>
          </Pressable>
          <Pressable
            onPress={() => handlePickReceipt(false)}
            style={[styles.receiptBtn, { backgroundColor: theme.bgSubtle }]}
          >
            <ImageIcon size={18} color={theme.textPrimary} />
            <Text style={{ color: theme.textPrimary, marginLeft: 6, fontWeight: '500' }}>Thư viện ảnh</Text>
          </Pressable>
        </View>

        {receiptUri && (
          <View style={styles.receiptPreviewWrap}>
            <Image source={{ uri: receiptUri }} style={styles.receiptThumb} />
            <Pressable onPress={() => setReceiptUri(null)} style={styles.removeReceiptBtn}>
              <X size={16} color="#FFFFFF" />
            </Pressable>
          </View>
        )}
      </ScrollView>

      <Pressable
        disabled={submitting}
        onPress={handleSave}
        style={[styles.submitBtn, { backgroundColor: theme.brandPrimary, opacity: submitting ? 0.6 : 1 }]}
      >
        <Text style={styles.submitText}>{submitting ? 'Đang lưu...' : 'Xác nhận lưu'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  headerAction: { fontSize: 15, fontWeight: '600' },
  scrollBody: { paddingBottom: 20, gap: 12 },
  segmentRow: { flexDirection: 'row', borderRadius: 14, padding: 4 },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  segmentText: { fontSize: 14, fontWeight: '600' },
  advanceBox: { flexDirection: 'row', gap: 10 },
  advanceOption: { flex: 1, padding: 12, borderRadius: 14, borderWidth: 1.5 },
  advanceTitle: { fontSize: 13, fontWeight: '700' },
  advanceSub: { fontSize: 11, marginTop: 3 },
  amountCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: 18, borderWidth: 1, paddingVertical: 14, paddingHorizontal: 16,
  },
  amountInput: { fontSize: 34, fontWeight: '700', textAlign: 'right', minWidth: 120, fontVariant: ['tabular-nums'] },
  currencySuffix: { fontSize: 28, fontWeight: '700', marginLeft: 6 },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  chipText: { fontSize: 14, fontWeight: '600' },
  sectionLabel: { fontSize: 13, fontWeight: '600', marginTop: 4 },
  actorRow: { flexDirection: 'row', gap: 10 },
  actorPill: { flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center' },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  dateRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11 },
  noteInput: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  receiptRow: { flexDirection: 'row', gap: 10 },
  receiptBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 14 },
  receiptPreviewWrap: { position: 'relative', alignSelf: 'flex-start' },
  receiptThumb: { width: 96, height: 96, borderRadius: 12 },
  removeReceiptBtn: { position: 'absolute', top: -6, right: -6, backgroundColor: '#E11D48', borderRadius: 999, padding: 4 },
  submitBtn: { paddingVertical: 16, borderRadius: 16, alignItems: 'center', marginTop: 8 },
  submitText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
```

### `src/components/AIPreviewCard.tsx`
```tsx
// src/components/AIPreviewCard.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, Trash2 } from 'lucide-react-native';
import { AIPreviewDraft, AppSettings, Category } from '@/types/domain';
import { AppThemeTokens } from '@/theme/tokens';
import { formatVnd, parseVndInput } from '@/utils/currency';

interface AIPreviewCardProps {
  draft: AIPreviewDraft;
  theme: AppThemeTokens;
  settings: AppSettings;
  categories: readonly Category[];
  onChange: (updated: AIPreviewDraft) => void;
  onConfirmSave: (draft: AIPreviewDraft) => Promise<void>;
  onDiscard: (draftId: string) => void;
}

export function AIPreviewCard({
  draft,
  theme,
  settings,
  categories,
  onChange,
  onConfirmSave,
  onDiscard,
}: AIPreviewCardProps) {
  if (draft.discarded) return null;

  const isSaved = draft.savedTransactionId !== null;
  const activeCats = categories.filter((c) => !c.isArchived);

  const cycleType = () => {
    if (isSaved) return;
    if (draft.txType === 'fund_expense') {
      onChange({ ...draft, txType: 'advance', advanceMode: 'reimburse_from_fund' });
    } else if (draft.txType === 'advance' && draft.advanceMode === 'reimburse_from_fund') {
      onChange({ ...draft, txType: 'advance', advanceMode: 'split_direct' });
    } else if (draft.txType === 'advance') {
      onChange({ ...draft, txType: 'deposit', advanceMode: null, categoryId: null });
    } else {
      onChange({
        ...draft,
        txType: 'fund_expense',
        advanceMode: null,
        categoryId: activeCats[0]?.id ?? null,
      });
    }
  };

  const typeLabel =
    draft.txType === 'deposit'
      ? 'Nạp quỹ'
      : draft.txType === 'fund_expense'
      ? 'Chi quỹ'
      : draft.advanceMode === 'reimburse_from_fund'
      ? 'Ứng · Hoàn từ quỹ'
      : 'Ứng · Chia riêng 50/50';

  const typeColor =
    draft.txType === 'deposit'
      ? theme.positive
      : draft.txType === 'fund_expense'
      ? theme.expense
      : theme.amber;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.bgSurface,
          borderColor: isSaved ? theme.positive : theme.borderSubtle,
        },
      ]}
    >
      <View style={styles.topRow}>
        <Pressable
          onPress={cycleType}
          style={[styles.typeBadge, { backgroundColor: theme.bgSubtle }]}
        >
          <Text style={{ color: typeColor, fontSize: 12, fontWeight: '700' }}>{typeLabel}</Text>
        </Pressable>

        <Pressable
          disabled={isSaved}
          onPress={() => onChange({ ...draft, actor: draft.actor === 'A' ? 'B' : 'A' })}
          style={[styles.actorBadge, { backgroundColor: theme.bgSubtle }]}
        >
          <Text style={{ color: theme.textPrimary, fontSize: 12, fontWeight: '600' }}>
            {draft.actor === 'A' ? settings.memberAName : settings.memberBName}
          </Text>
        </Pressable>
      </View>

      <TextInput
        editable={!isSaved}
        keyboardType="number-pad"
        value={formatVnd(draft.amountVnd).replace(' ₫', '')}
        onChangeText={(t) => onChange({ ...draft, amountVnd: parseVndInput(t) })}
        style={[styles.amountInput, { color: typeColor }]}
      />

      {draft.txType !== 'deposit' && (
        <View style={styles.catRow}>
          {activeCats.map((cat) => {
            const active = draft.categoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                disabled={isSaved}
                onPress={() => onChange({ ...draft, categoryId: cat.id })}
                style={[
                  styles.catPill,
                  { backgroundColor: active ? cat.colorHex : theme.bgSubtle },
                ]}
              >
                <Text style={{ color: active ? '#FFFFFF' : theme.textSecondary, fontSize: 11, fontWeight: '600' }}>
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <TextInput
        editable={!isSaved}
        value={draft.note}
        onChangeText={(note) => onChange({ ...draft, note })}
        placeholder="Ghi chú..."
        placeholderTextColor={theme.textMuted}
        style={[styles.noteInput, { color: theme.textPrimary, borderColor: theme.borderSubtle }]}
      />

      <View style={styles.actions}>
        {!isSaved ? (
          <>
            <Pressable
              onPress={() => onDiscard(draft.draftId)}
              style={[styles.discardBtn, { backgroundColor: theme.bgSubtle }]}
            >
              <Trash2 size={15} color={theme.textSecondary} />
            </Pressable>
            <Pressable
              onPress={() => onConfirmSave(draft)}
              style={[styles.confirmBtn, { backgroundColor: theme.brandPrimary }]}
            >
              <Check size={16} color="#FFFFFF" />
              <Text style={styles.confirmText}>Xác nhận lưu</Text>
            </Pressable>
          </>
        ) : (
          <View style={[styles.savedBadge, { backgroundColor: theme.positiveBg }]}>
            <Check size={15} color={theme.positive} />
            <Text style={{ color: theme.positive, fontWeight: '700', marginLeft: 6 }}>Đã lưu vào sổ</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  typeBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  actorBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  amountInput: { fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  noteInput: { borderBottomWidth: 1, paddingVertical: 6, fontSize: 14 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  discardBtn: { padding: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  confirmBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, borderRadius: 12, gap: 6,
  },
  confirmText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  savedBadge: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 9, borderRadius: 12,
  },
});
```
