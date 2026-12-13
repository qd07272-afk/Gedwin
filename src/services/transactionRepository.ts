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
import { deleteReceiptFile } from '@/services/receiptStorage';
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

function normalizeTransactionFields(
  input: CreateTransactionInput,
  existing?: Transaction
): {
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

export async function isOccurredInClosedPeriod(occurredAt: string): Promise<string | null> {
  const db = await getDb();
  const latest = await db.getFirstAsync<{ period_key: string; period_end: string }>(
    'SELECT period_key, period_end FROM monthly_closings ORDER BY period_end DESC LIMIT 1'
  );
  if (latest && Date.parse(occurredAt) <= Date.parse(latest.period_end)) {
    return latest.period_key;
  }
  return null;
}

async function assertNotInClosedPeriod(occurredAt: string): Promise<void> {
  const closedKey = await isOccurredInClosedPeriod(occurredAt);
  if (closedKey) {
    throw new Error(`Không thể sửa hoặc xóa giao dịch thuộc kỳ đã chốt sổ (${closedKey}).`);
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

export async function getTransactionById(id: string): Promise<Transaction | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Record<string, unknown>>(
    'SELECT * FROM transactions WHERE id = ?',
    [id]
  );
  return row ? mapRowToTransaction(row) : null;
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

  if (existing.receiptUri && existing.receiptUri !== updated.receiptUri) {
    await deleteReceiptFile(existing.receiptUri);
  }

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

  if (existing.receiptUri) {
    await deleteReceiptFile(existing.receiptUri);
  }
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

  const newerClosing = closings.find((c) => c.periodKey > periodKey);
  if (newerClosing) {
    throw new Error(`Không thể chốt ${periodKey} vì đã chốt kỳ mới hơn (${newerClosing.periodKey}).`);
  }

  const stats = computePeriodStats(allTx, categories, closings, startIso, endIso, 'month');
  const startMs = Date.parse(startIso);
  const endMs = Date.parse(endIso);

  let totalFundExpenseOnly = 0;
  let totalReimbursedOnly = 0;
  let pendingDebtA = 0;
  let pendingDebtB = 0;
  let aOwesB = 0;
  let bOwesA = 0;

  for (const tx of allTx) {
    const occMs = Date.parse(tx.occurredAt);
    if (tx.txType === 'fund_expense' && occMs >= startMs && occMs <= endMs) {
      totalFundExpenseOnly += tx.amountVnd;
    }
    if (
      tx.txType === 'advance' &&
      tx.advanceMode === 'reimburse_from_fund' &&
      tx.settlementStatus === 'reimbursed' &&
      tx.settledAt &&
      Date.parse(tx.settledAt) >= startMs &&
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
