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
  netAOwesBVnd: number;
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
  totalLivingExpenseVnd: number;
  totalFundOutflowVnd: number;
  closingBalanceVnd: number;
  categoryBreakdown: CategoryBreakdownItem[];
  trendBuckets: TrendBucket[];
}

export interface MonthlyClosingRecord {
  id: string;
  periodKey: string;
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

export interface MonthlyClosingSnapshotPayload {
  memberAName: string;
  memberBName: string;
  totalLivingExpenseVnd: number;
  categoryBreakdown: CategoryBreakdownItem[];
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
