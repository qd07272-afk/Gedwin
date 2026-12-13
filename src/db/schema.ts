export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    member_a_name TEXT NOT NULL DEFAULT 'Người A' CHECK (length(trim(member_a_name)) > 0),
    member_b_name TEXT NOT NULL DEFAULT 'Người B' CHECK (length(trim(member_b_name)) > 0),
    low_balance_threshold_vnd INTEGER NOT NULL DEFAULT 500000 CHECK (low_balance_threshold_vnd >= 0),
    theme_mode TEXT NOT NULL DEFAULT 'system' CHECK (theme_mode IN ('system', 'light', 'dark')),
    ai_model TEXT NOT NULL DEFAULT 'gemini-flash-latest',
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
