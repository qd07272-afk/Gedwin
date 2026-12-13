import { create } from 'zustand';
import {
  AppSettings,
  AuditLogEntry,
  Category,
  LedgerSummary,
  MonthlyClosingRecord,
  Transaction,
} from '@/types/domain';
import { getDb } from '@/db/client';
import { computeLedgerSummary } from '@/services/accountingEngine';
import { listCategories } from '@/services/categoryRepository';
import { getAppSettings, updateAppSettings } from '@/services/settingsRepository';
import { listAllTransactions, listAuditLogs } from '@/services/transactionRepository';

interface AppState {
  initialized: boolean;
  initError: string | null;
  settings: AppSettings;
  categories: Category[];
  transactions: Transaction[];
  auditLogs: AuditLogEntry[];
  closings: MonthlyClosingRecord[];
  ledgerSummary: LedgerSummary;
  dataRevision: number;
  bootstrap: () => Promise<void>;
  refreshAll: () => Promise<void>;
  saveSettings: (patch: Parameters<typeof updateAppSettings>[0]) => Promise<void>;
}

const DEFAULT_SETTINGS: AppSettings = {
  id: 1,
  memberAName: 'Người A',
  memberBName: 'Người B',
  lowBalanceThresholdVnd: 500_000,
  themeMode: 'system',
  aiModel: 'gemini-flash-latest',
  updatedAt: new Date().toISOString(),
};

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
  initError: null,
  settings: DEFAULT_SETTINGS,
  categories: [],
  transactions: [],
  auditLogs: [],
  closings: [],
  ledgerSummary: {
    fundBalanceVnd: 0,
    effectiveFundBalanceVnd: 0,
    isLowBalance: true,
    pendingFundDebtAVnd: 0,
    pendingFundDebtBVnd: 0,
    netAOwesBVnd: 0,
    pendingReimburseList: [],
    pendingSplitList: [],
  },
  dataRevision: 0,

  bootstrap: async () => {
    try {
      await getDb();
      await get().refreshAll();
      set({ initialized: true, initError: null });
    } catch (err) {
      set({
        initialized: false,
        initError: err instanceof Error ? err.message : 'Lỗi khởi tạo cơ sở dữ liệu.',
      });
    }
  },

  refreshAll: async () => {
    const db = await getDb();
    const [settings, categories, transactions, auditLogs, closingRows] = await Promise.all([
      getAppSettings(),
      listCategories(true),
      listAllTransactions(),
      listAuditLogs(200),
      db.getAllAsync<Record<string, unknown>>(
        'SELECT * FROM monthly_closings ORDER BY period_key DESC'
      ),
    ]);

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

    const ledgerSummary = computeLedgerSummary(transactions, settings.lowBalanceThresholdVnd);

    set((state) => ({
      settings,
      categories,
      transactions,
      auditLogs,
      closings,
      ledgerSummary,
      dataRevision: state.dataRevision + 1,
    }));
  },

  saveSettings: async (patch) => {
    const next = await updateAppSettings(patch);
    const ledgerSummary = computeLedgerSummary(get().transactions, next.lowBalanceThresholdVnd);
    set((state) => ({
      settings: next,
      ledgerSummary,
      dataRevision: state.dataRevision + 1,
    }));
  },
}));
