import { describe, expect, it, vi } from 'vitest';
import {
  computeLedgerSummary,
  computeOpeningBalanceBefore,
  computePeriodStats,
  formatNetSettlementLabel,
} from '@/services/accountingEngine';
import {
  appendTripleZeroVnd,
  computeSplitShareVnd,
  formatCompactVnd,
  formatVnd,
  parseVndInput,
} from '@/utils/currency';
import {
  buildTextSummaryReport,
  buildTransactionsCsv,
  escapeCsvField,
} from '@/services/exportService';
import {
  normalizeGeminiPayload,
  pickBestFlashModel,
  testGeminiConnection,
} from '@/services/geminiParser';
import { resolveReceiptUri } from '@/services/receiptStorage';
import {
  AppSettings,
  Category,
  MonthlyClosingRecord,
  Transaction,
} from '@/types/domain';

const SETTINGS: AppSettings = {
  id: 1,
  memberAName: 'An',
  memberBName: 'Bình',
  lowBalanceThresholdVnd: 500_000,
  themeMode: 'light',
  aiModel: 'gemini-2.5-flash',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const CATEGORIES: Category[] = [
  {
    id: 'cat_food',
    name: 'Ăn uống',
    icon: 'utensils',
    colorHex: '#F97316',
    sortOrder: 1,
    isDefault: true,
    isArchived: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'cat_grocery',
    name: 'Đi chợ / Siêu thị',
    icon: 'shopping-cart',
    colorHex: '#10B981',
    sortOrder: 2,
    isDefault: true,
    isArchived: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'cat_other',
    name: 'Khác',
    icon: 'tag',
    colorHex: '#64748B',
    sortOrder: 6,
    isDefault: true,
    isArchived: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

describe('Accounting Engine & Combined Fund Model', () => {
  it('computes deposit, fund expense, pending reimburse, and split direct net debt accurately', () => {
    const txs: Transaction[] = [
      {
        id: '1',
        txType: 'deposit',
        advanceMode: null,
        settlementStatus: null,
        actor: 'A',
        amountVnd: 2_000_000,
        splitShareVnd: null,
        categoryId: null,
        note: 'Nạp đầu tháng',
        receiptUri: null,
        occurredAt: '2026-12-01T08:00:00.000Z',
        settledAt: null,
        source: 'manual',
        createdAt: '2026-12-01T08:00:00.000Z',
        updatedAt: '2026-12-01T08:00:00.000Z',
      },
      {
        id: '2',
        txType: 'deposit',
        advanceMode: null,
        settlementStatus: null,
        actor: 'B',
        amountVnd: 1_500_000,
        splitShareVnd: null,
        categoryId: null,
        note: 'Nạp đầu tháng',
        receiptUri: null,
        occurredAt: '2026-12-01T09:00:00.000Z',
        settledAt: null,
        source: 'manual',
        createdAt: '2026-12-01T09:00:00.000Z',
        updatedAt: '2026-12-01T09:00:00.000Z',
      },
      {
        id: '3',
        txType: 'fund_expense',
        advanceMode: null,
        settlementStatus: null,
        actor: 'A',
        amountVnd: 400_000,
        splitShareVnd: null,
        categoryId: 'cat_food',
        note: 'Ăn tối',
        receiptUri: null,
        occurredAt: '2026-12-02T19:00:00.000Z',
        settledAt: null,
        source: 'manual',
        createdAt: '2026-12-02T19:00:00.000Z',
        updatedAt: '2026-12-02T19:00:00.000Z',
      },
      {
        id: '4',
        txType: 'advance',
        advanceMode: 'reimburse_from_fund',
        settlementStatus: 'pending',
        actor: 'A',
        amountVnd: 300_000,
        splitShareVnd: null,
        categoryId: 'cat_food',
        note: 'Mua đồ ăn',
        receiptUri: null,
        occurredAt: '2026-12-03T10:00:00.000Z',
        settledAt: null,
        source: 'manual',
        createdAt: '2026-12-03T10:00:00.000Z',
        updatedAt: '2026-12-03T10:00:00.000Z',
      },
      {
        id: '5',
        txType: 'advance',
        advanceMode: 'reimburse_from_fund',
        settlementStatus: 'reimbursed',
        actor: 'B',
        amountVnd: 200_000,
        splitShareVnd: null,
        categoryId: 'cat_food',
        note: 'Mua nước',
        receiptUri: null,
        occurredAt: '2026-12-03T11:00:00.000Z',
        settledAt: '2026-12-03T15:00:00.000Z',
        source: 'manual',
        createdAt: '2026-12-03T11:00:00.000Z',
        updatedAt: '2026-12-03T15:00:00.000Z',
      },
      {
        id: '6',
        txType: 'advance',
        advanceMode: 'split_direct',
        settlementStatus: 'pending',
        actor: 'A',
        amountVnd: 500_000,
        splitShareVnd: 250_000,
        categoryId: 'cat_food',
        note: 'Lẩu cuối tuần',
        receiptUri: null,
        occurredAt: '2026-12-04T20:00:00.000Z',
        settledAt: null,
        source: 'manual',
        createdAt: '2026-12-04T20:00:00.000Z',
        updatedAt: '2026-12-04T20:00:00.000Z',
      },
      {
        id: '7',
        txType: 'advance',
        advanceMode: 'split_direct',
        settlementStatus: 'pending',
        actor: 'B',
        amountVnd: 120_000,
        splitShareVnd: 60_000,
        categoryId: 'cat_food',
        note: 'Cà phê',
        receiptUri: null,
        occurredAt: '2026-12-05T08:00:00.000Z',
        settledAt: null,
        source: 'manual',
        createdAt: '2026-12-05T08:00:00.000Z',
        updatedAt: '2026-12-05T08:00:00.000Z',
      },
    ];

    const summary = computeLedgerSummary(txs, 500_000);
    expect(summary.fundBalanceVnd).toBe(2_900_000);
    expect(summary.pendingFundDebtAVnd).toBe(300_000);
    expect(summary.pendingFundDebtBVnd).toBe(0);
    expect(summary.effectiveFundBalanceVnd).toBe(2_600_000);
    expect(summary.isLowBalance).toBe(false);
    expect(summary.netAOwesBVnd).toBe(-190_000);
    expect(formatNetSettlementLabel(summary.netAOwesBVnd, 'An', 'Bình')).toBe(
      'Bình cần trả An 190.000 ₫'
    );

    const stats = computePeriodStats(
      txs,
      CATEGORIES,
      [],
      '2026-12-01T00:00:00.000Z',
      '2026-12-31T23:59:59.999Z',
      'month'
    );
    expect(stats.totalDepositVnd).toBe(3_500_000);
    expect(stats.depositAVnd).toBe(2_000_000);
    expect(stats.depositBVnd).toBe(1_500_000);
    expect(stats.totalFundOutflowVnd).toBe(600_000);
    expect(stats.totalLivingExpenseVnd).toBe(1_520_000);
    expect(stats.closingBalanceVnd).toBe(2_900_000);
  });

  it('carries over closing balance and handles cross-month reimbursement accurately', () => {
    const novClosing: MonthlyClosingRecord = {
      id: 'c_nov',
      periodKey: '2026-11',
      periodStart: '2026-11-01T00:00:00.000Z',
      periodEnd: '2026-11-30T23:59:59.999Z',
      openingBalanceVnd: 0,
      totalDepositVnd: 2_000_000,
      depositAVnd: 1_000_000,
      depositBVnd: 1_000_000,
      totalFundExpenseVnd: 800_000,
      totalReimbursedVnd: 0,
      closingBalanceVnd: 1_200_000,
      pendingFundDebtAVnd: 250_000,
      pendingFundDebtBVnd: 0,
      netAOwesBVnd: 0,
      snapshotJson: '{}',
      closedAt: '2026-11-30T23:59:59.999Z',
    };

    // Khoản ứng ngày 28/11 nhưng bấm Đã hoàn vào ngày 02/12
    const txs: Transaction[] = [
      {
        id: 'nov_adv',
        txType: 'advance',
        advanceMode: 'reimburse_from_fund',
        settlementStatus: 'reimbursed',
        actor: 'A',
        amountVnd: 250_000,
        splitShareVnd: null,
        categoryId: 'cat_grocery',
        note: 'Đi chợ cuối tháng 11',
        receiptUri: null,
        occurredAt: '2026-11-28T10:00:00.000Z',
        settledAt: '2026-12-02T09:00:00.000Z',
        source: 'manual',
        createdAt: '2026-11-28T10:00:00.000Z',
        updatedAt: '2026-12-02T09:00:00.000Z',
      },
    ];

    const decOpening = computeOpeningBalanceBefore(
      txs,
      [novClosing],
      '2026-12-01T00:00:00.000Z'
    );
    expect(decOpening).toBe(1_200_000);

    const decStats = computePeriodStats(
      txs,
      CATEGORIES,
      [novClosing],
      '2026-12-01T00:00:00.000Z',
      '2026-12-31T23:59:59.999Z',
      'month'
    );
    expect(decStats.totalFundOutflowVnd).toBe(250_000);
    expect(decStats.closingBalanceVnd).toBe(950_000);
  });

  it('triggers low balance alert strictly below threshold', () => {
    const txs: Transaction[] = [
      {
        id: '1',
        txType: 'deposit',
        advanceMode: null,
        settlementStatus: null,
        actor: 'A',
        amountVnd: 499_000,
        splitShareVnd: null,
        categoryId: null,
        note: '',
        receiptUri: null,
        occurredAt: '2026-12-01T00:00:00.000Z',
        settledAt: null,
        source: 'manual',
        createdAt: '',
        updatedAt: '',
      },
    ];
    expect(computeLedgerSummary(txs, 500_000).isLowBalance).toBe(true);
    expect(computeLedgerSummary(txs, 499_000).isLowBalance).toBe(false);
  });
});

describe('Currency, Receipt Storage, AI Parser & Export Services', () => {
  it('parses Vietnamese shorthand inputs and formats VND correctly', () => {
    expect(parseVndInput('35k')).toBe(35_000);
    expect(parseVndInput('1tr2')).toBe(1_200_000);
    expect(parseVndInput('150.000 ₫')).toBe(150_000);
    expect(formatVnd(150_000)).toBe('150.000 ₫');
    expect(formatCompactVnd(1_500_000)).toBe('1,5tr');
    expect(appendTripleZeroVnd(150)).toBe(150_000);
    expect(computeSplitShareVnd(35_000)).toBe(17_500);
  });

  it('resolves relative receipt URIs safely against documentDirectory', () => {
    expect(resolveReceiptUri('receipts/receipt_123.jpg')).toBe(
      'file:///mock-documents/receipts/receipt_123.jpg'
    );
    expect(resolveReceiptUri(null)).toBeNull();
  });

  it('normalizes multi-item Gemini JSON response cleanly', () => {
    const raw = JSON.stringify({
      assistant_reply: 'Đã nhận diện 2 khoản',
      items: [
        {
          tx_type: 'advance',
          advance_mode: 'reimburse_from_fund',
          actor: 'A',
          amount_vnd: 35_000,
          category_name: 'Đi chợ / Siêu thị',
          note: 'Mua rau',
          day_offset: 0,
        },
        {
          tx_type: 'deposit',
          advance_mode: null,
          actor: 'B',
          amount_vnd: 1_000_000,
          category_name: null,
          note: 'Nạp quỹ',
          day_offset: 0,
        },
      ],
    });

    const parsed = normalizeGeminiPayload(raw, CATEGORIES, new Date('2026-12-03T10:00:00.000Z'));
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items[0]?.categoryId).toBe('cat_grocery');
    expect(parsed.items[0]?.advanceMode).toBe('reimburse_from_fund');
    expect(parsed.items[1]?.txType).toBe('deposit');
    expect(parsed.items[1]?.categoryId).toBeNull();
  });

  it('protects CSV output from formula injection, includes UTF-8 BOM, and formats Zalo text', () => {
    expect(escapeCsvField('=CMD()')).toBe('"\'=CMD()"');
    const csv = buildTransactionsCsv([], CATEGORIES, SETTINGS);
    expect(csv.startsWith('\uFEFF')).toBe(true);

    const summary = computeLedgerSummary([], 500_000);
    const stats = computePeriodStats(
      [],
      CATEGORIES,
      [],
      '2026-12-01T00:00:00.000Z',
      '2026-12-31T23:59:59.999Z',
      'month'
    );
    const report = buildTextSummaryReport('Tháng 12/2026', stats, summary, SETTINGS);
    expect(report).toContain('BÁO CÁO QUỸ CHUNG — THÁNG 12/2026');
    expect(report).toContain('Hai người đã cân bằng (0 ₫)');
  });

  it('auto-selects active Gemini Flash model when deprecated model is absent', () => {
    const models = [
      'gemini-2.5-flash-tts',
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
      'gemini-4.0-pro',
    ];
    expect(pickBestFlashModel(models, 'gemini-2.5-flash')).toBe('gemini-3.8-flash');
    expect(pickBestFlashModel([...models, 'gemini-flash-latest'], 'gemini-2.5-flash')).toBe(
      'gemini-flash-latest'
    );
  });

  it('fails over automatically when primary Gemini model returns HTTP 503', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/models?')) {
        return new Response(
          JSON.stringify({
            models: [
              { name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] },
              { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('gemini-flash-latest:generateContent')) {
        return new Response(JSON.stringify({ error: { message: 'Model overloaded' } }), {
          status: 503,
        });
      }
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }), {
        status: 200,
      });
    });

    vi.stubGlobal('fetch', fetchMock);
    try {
      const result = await testGeminiConnection('AQ.TestKey123', 'gemini-flash-latest');
      expect(result.resolvedModel).toBe('gemini-3.5-flash-lite');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
