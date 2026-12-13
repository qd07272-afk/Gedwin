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
      const bStart = new Date(
        startDate.getFullYear(),
        startDate.getMonth(),
        startDate.getDate() + i,
        0,
        0,
        0,
        0
      );
      const bEnd = new Date(
        startDate.getFullYear(),
        startDate.getMonth(),
        startDate.getDate() + i,
        23,
        59,
        59,
        999
      );
      buckets.push({
        label: labels[i] ?? `D${i + 1}`,
        startIso: bStart.toISOString(),
        endIso: bEnd.toISOString(),
        expenseVnd: 0,
        depositVnd: 0,
      });
    }
  } else {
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
