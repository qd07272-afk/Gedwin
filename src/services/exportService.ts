import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  AppSettings,
  AuditLogEntry,
  Category,
  LedgerSummary,
  MonthlyClosingRecord,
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
  const file = new File(Paths.cache, `quy_chung_${safeName}.csv`);
  file.create({ intermediates: true, overwrite: true });
  await file.write(csv, { encoding: 'utf8' });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: `Xuất sổ quỹ ${periodLabel}`,
      UTI: 'public.comma-separated-values-text',
    });
  }
  return file.uri;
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
  lines.push(
    `  • Bù trừ 50/50: ${formatNetSettlementLabel(
      ledger.netAOwesBVnd,
      settings.memberAName,
      settings.memberBName
    )}`
  );

  return lines.join('\n');
}

export async function copySummaryToClipboard(text: string): Promise<void> {
  await Clipboard.setStringAsync(text);
}

/** Xuất toàn bộ dữ liệu cục bộ (không kèm API Key) ra JSON qua Share Sheet */
export async function shareJsonBackup(payload: {
  settings: AppSettings;
  categories: readonly Category[];
  transactions: readonly Transaction[];
  auditLogs: readonly AuditLogEntry[];
  closings: readonly MonthlyClosingRecord[];
}): Promise<string> {
  const file = new File(Paths.cache, `quy_chung_backup_${Date.now()}.json`);
  file.create({ intermediates: true, overwrite: true });
  await file.write(JSON.stringify({ exportedAt: new Date().toISOString(), ...payload }, null, 2), {
    encoding: 'utf8',
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Sao lưu dữ liệu Quỹ Chung',
      UTI: 'public.json',
    });
  }
  return file.uri;
}
