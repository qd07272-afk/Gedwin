# 04B. MODULE KHO LƯU TRỮ PHỤ TRỢ, ZUSTAND STORE & THÀNH PHẦN BIỂU ĐỒ / AUDIT UI

Tài liệu bổ sung phần mã nguồn hoàn chỉnh cho quản lý danh mục, cài đặt, store reactive 5 tab, bộ phóng to hóa đơn iOS, thẻ chênh lệch Nhật ký hoạt động và biểu đồ SVG nhẹ tương thích Dark Mode.

---

## 1. QUẢN LÝ DANH MỤC (`src/services/categoryRepository.ts`)

```typescript
// src/services/categoryRepository.ts
import * as Crypto from 'expo-crypto';
import { getDb } from '@/db/client';
import { Category } from '@/types/domain';

function mapCategory(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    name: String(row.name),
    icon: String(row.icon),
    colorHex: String(row.color_hex),
    sortOrder: Number(row.sort_order),
    isDefault: Number(row.is_default) === 1,
    isArchived: Number(row.is_archived) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listCategories(includeArchived = true): Promise<Category[]> {
  const db = await getDb();
  const sql = includeArchived
    ? 'SELECT * FROM categories ORDER BY is_archived ASC, sort_order ASC, name ASC'
    : 'SELECT * FROM categories WHERE is_archived = 0 ORDER BY sort_order ASC, name ASC';
  const rows = await db.getAllAsync<Record<string, unknown>>(sql);
  return rows.map(mapCategory);
}

export async function createCategory(input: {
  name: string;
  icon: string;
  colorHex: string;
}): Promise<Category> {
  const db = await getDb();
  const trimmed = input.name.trim();
  if (!trimmed) throw new Error('Tên danh mục không được để trống.');

  const dup = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM categories WHERE is_archived = 0 AND lower(trim(name)) = lower(?)',
    [trimmed]
  );
  if (dup) throw new Error(`Danh mục "${trimmed}" đã tồn tại.`);

  const maxOrderRow = await db.getFirstAsync<{ max_order: number | null }>(
    'SELECT MAX(sort_order) AS max_order FROM categories'
  );
  const now = new Date().toISOString();
  const id = `cat_${Crypto.randomUUID()}`;
  const sortOrder = Number(maxOrderRow?.max_order ?? 0) + 1;

  await db.runAsync(
    `INSERT INTO categories (id, name, icon, color_hex, sort_order, is_default, is_archived, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?)`,
    [id, trimmed, input.icon, input.colorHex, sortOrder, now, now]
  );

  return {
    id,
    name: trimmed,
    icon: input.icon,
    colorHex: input.colorHex,
    sortOrder,
    isDefault: false,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateCategory(
  id: string,
  patch: { name: string; icon: string; colorHex: string }
): Promise<void> {
  const db = await getDb();
  const trimmed = patch.name.trim();
  if (!trimmed) throw new Error('Tên danh mục không được để trống.');

  const dup = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM categories WHERE is_archived = 0 AND lower(trim(name)) = lower(?) AND id <> ?',
    [trimmed, id]
  );
  if (dup) throw new Error(`Danh mục "${trimmed}" đã tồn tại.`);

  await db.runAsync(
    'UPDATE categories SET name = ?, icon = ?, color_hex = ?, updated_at = ? WHERE id = ?',
    [trimmed, patch.icon, patch.colorHex, new Date().toISOString(), id]
  );
}

/** Xóa cứng nếu chưa có giao dịch dùng; ngược lại soft-archive để giữ toàn vẹn lịch sử */
export async function deleteOrArchiveCategory(id: string): Promise<'deleted' | 'archived'> {
  const db = await getDb();
  const activeCount = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM categories WHERE is_archived = 0'
  );
  if (Number(activeCount?.cnt ?? 0) <= 1) {
    throw new Error('Phải giữ lại ít nhất 1 danh mục chi tiêu đang hoạt động.');
  }

  const refCount = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM transactions WHERE category_id = ?',
    [id]
  );
  if (Number(refCount?.cnt ?? 0) > 0) {
    await db.runAsync(
      'UPDATE categories SET is_archived = 1, updated_at = ? WHERE id = ?',
      [new Date().toISOString(), id]
    );
    return 'archived';
  }

  await db.runAsync('DELETE FROM categories WHERE id = ?', [id]);
  return 'deleted';
}
```

---

## 2. QUẢN LÝ CÀI ĐẶT (`src/services/settingsRepository.ts`)

```typescript
// src/services/settingsRepository.ts
import { getDb } from '@/db/client';
import { AppSettings, ThemeMode } from '@/types/domain';

export async function getAppSettings(): Promise<AppSettings> {
  const db = await getDb();
  const row = await db.getFirstAsync<Record<string, unknown>>(
    'SELECT * FROM app_settings WHERE id = 1'
  );
  if (!row) throw new Error('Không tìm thấy cấu hình ứng dụng.');
  return {
    id: 1,
    memberAName: String(row.member_a_name),
    memberBName: String(row.member_b_name),
    lowBalanceThresholdVnd: Number(row.low_balance_threshold_vnd),
    themeMode: row.theme_mode as ThemeMode,
    aiModel: String(row.ai_model),
    updatedAt: String(row.updated_at),
  };
}

export async function updateAppSettings(patch: {
  memberAName?: string;
  memberBName?: string;
  lowBalanceThresholdVnd?: number;
  themeMode?: ThemeMode;
  aiModel?: string;
}): Promise<AppSettings> {
  const current = await getAppSettings();
  const nextA = (patch.memberAName ?? current.memberAName).trim();
  const nextB = (patch.memberBName ?? current.memberBName).trim();
  if (!nextA || !nextB) {
    throw new Error('Tên của cả 2 người không được để trống.');
  }

  const threshold = Math.max(0, Math.round(patch.lowBalanceThresholdVnd ?? current.lowBalanceThresholdVnd));
  const themeMode = patch.themeMode ?? current.themeMode;
  const aiModel = patch.aiModel ?? current.aiModel;
  const updatedAt = new Date().toISOString();

  const db = await getDb();
  await db.runAsync(
    `UPDATE app_settings
     SET member_a_name = ?, member_b_name = ?, low_balance_threshold_vnd = ?,
         theme_mode = ?, ai_model = ?, updated_at = ?
     WHERE id = 1`,
    [nextA, nextB, threshold, themeMode, aiModel, updatedAt]
  );

  return {
    id: 1,
    memberAName: nextA,
    memberBName: nextB,
    lowBalanceThresholdVnd: threshold,
    themeMode,
    aiModel,
    updatedAt,
  };
}
```

---

## 3. GLOBAL REACTIVE STORE (`src/store/useAppStore.ts`)

```typescript
// src/store/useAppStore.ts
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
  aiModel: 'gemini-2.5-flash',
  updatedAt: new Date().toISOString(),
};

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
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
    await getDb();
    await get().refreshAll();
    set({ initialized: true });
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
```

---

## 4. CÁC THÀNH PHẦN GIAO DIỆN CHUYÊN BIỆT

### `src/components/ReceiptViewerModal.tsx` (Phóng to ảnh hóa đơn chuẩn iOS)
```tsx
// src/components/ReceiptViewerModal.tsx
import React from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';

interface ReceiptViewerModalProps {
  visible: boolean;
  receiptUri: string | null;
  onClose: () => void;
}

export function ReceiptViewerModal({ visible, receiptUri, onClose }: ReceiptViewerModalProps) {
  if (!receiptUri) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.topBar}>
          <Text style={styles.title}>Ảnh hóa đơn</Text>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={12}>
            <X size={22} color="#FFFFFF" />
          </Pressable>
        </View>

        {/* ScrollView iOS hỗ trợ native pinch-to-zoom qua maximumZoomScale */}
        <ScrollView
          style={styles.zoomArea}
          contentContainerStyle={styles.zoomContent}
          maximumZoomScale={4}
          minimumZoomScale={1}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          centerContent
        >
          <Image source={{ uri: receiptUri }} style={styles.fullImage} resizeMode="contain" />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)' },
  topBar: {
    paddingTop: 56, paddingHorizontal: 16, paddingBottom: 12,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  title: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  closeBtn: { padding: 8, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999 },
  zoomArea: { flex: 1 },
  zoomContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  fullImage: { width: '100%', height: '82%' },
});
```

### `src/components/AuditDiffCard.tsx` (Hiển thị trước/sau trong Nhật ký hoạt động)
```tsx
// src/components/AuditDiffCard.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AuditLogEntry, TransactionSnapshot } from '@/types/domain';
import { AppThemeTokens } from '@/theme/tokens';
import { formatVnd } from '@/utils/currency';
import { formatVnDateTime } from '@/utils/date';

interface AuditDiffCardProps {
  entry: AuditLogEntry;
  theme: AppThemeTokens;
}

function safeParseSnap(raw: string | null): TransactionSnapshot | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as TransactionSnapshot;
  } catch {
    return null;
  }
}

export function AuditDiffCard({ entry, theme }: AuditDiffCardProps) {
  const before = safeParseSnap(entry.beforeJson);
  const after = safeParseSnap(entry.afterJson);

  const badgeConfig = {
    create: { label: 'TẠO MỚI', color: theme.brandPrimary, bg: theme.bgSubtle },
    update: { label: 'ĐÃ SỬA', color: theme.amber, bg: theme.amberBg },
    delete: { label: 'ĐÃ XÓA', color: theme.expense, bg: theme.expenseBg },
    reimburse: { label: 'ĐÃ HOÀN', color: theme.positive, bg: theme.positiveBg },
    settle: { label: 'ĐÃ THANH TOÁN', color: theme.positive, bg: theme.positiveBg },
  }[entry.action];

  return (
    <View style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
      <View style={styles.header}>
        <View style={[styles.badge, { backgroundColor: badgeConfig.bg }]}>
          <Text style={{ color: badgeConfig.color, fontSize: 11, fontWeight: '700' }}>
            {badgeConfig.label}
          </Text>
        </View>
        <Text style={[styles.time, { color: theme.textSecondary }]}>
          {formatVnDateTime(entry.performedAt)}
        </Text>
      </View>

      <Text style={[styles.summary, { color: theme.textPrimary }]}>{entry.summaryText}</Text>

      {entry.action === 'update' && before && after && (
        <View style={[styles.diffBox, { backgroundColor: theme.bgSubtle }]}>
          <Text style={[styles.diffLine, { color: theme.expense }]}>
            Trước: {formatVnd(before.amountVnd)} · {before.actorDisplayName} · {before.categoryName ?? 'Nạp quỹ'}
            {before.note ? ` (${before.note})` : ''}
          </Text>
          <Text style={[styles.diffLine, { color: theme.positive }]}>
            Sau: {formatVnd(after.amountVnd)} · {after.actorDisplayName} · {after.categoryName ?? 'Nạp quỹ'}
            {after.note ? ` (${after.note})` : ''}
          </Text>
        </View>
      )}

      {entry.action === 'delete' && before && (
        <View style={[styles.diffBox, { backgroundColor: theme.expenseBg }]}>
          <Text style={[styles.diffLine, { color: theme.expense }]}>
            Dữ liệu đã xóa: {formatVnd(before.amountVnd)} · {before.actorDisplayName} ·{' '}
            {before.categoryName ?? 'Nạp quỹ'} · Ngày GD {formatVnDateTime(before.occurredAt)}
            {before.note ? ` · "${before.note}"` : ''}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  time: { fontSize: 12, fontVariant: ['tabular-nums'] },
  summary: { fontSize: 14, fontWeight: '600' },
  diffBox: { borderRadius: 10, padding: 10, gap: 4 },
  diffLine: { fontSize: 12, lineHeight: 17 },
});
```

### `src/components/DonutChartSvg.tsx` & `src/components/TrendBarChartSvg.tsx`
```tsx
// src/components/DonutChartSvg.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { CategoryBreakdownItem } from '@/types/domain';
import { AppThemeTokens } from '@/theme/tokens';
import { formatCompactVnd } from '@/utils/currency';

interface DonutChartSvgProps {
  items: readonly CategoryBreakdownItem[];
  totalVnd: number;
  theme: AppThemeTokens;
}

export function DonutChartSvg({ items, totalVnd, theme }: DonutChartSvgProps) {
  const size = 140;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  return (
    <View style={styles.wrap}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.bgSubtle}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {totalVnd > 0 &&
          items.map((item) => {
            const fraction = item.totalVnd / totalVnd;
            const dashLength = fraction * circumference;
            const rotation = cumulativePercent * 360 - 90;
            cumulativePercent += fraction;

            return (
              <Circle
                key={item.categoryId}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={item.colorHex}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dashLength} ${circumference}`}
                fill="none"
                transform={`rotate(${rotation} ${size / 2} ${size / 2})`}
              />
            );
          })}
      </Svg>
      <View style={styles.centerLabel}>
        <Text style={[styles.centerSub, { color: theme.textSecondary }]}>Tổng chi</Text>
        <Text style={[styles.centerVal, { color: theme.textPrimary }]}>
          {formatCompactVnd(totalVnd)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: 140, height: 140, justifyContent: 'center', alignItems: 'center' },
  centerLabel: { position: 'absolute', alignItems: 'center' },
  centerSub: { fontSize: 11, fontWeight: '500' },
  centerVal: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
```

```tsx
// src/components/TrendBarChartSvg.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { TrendBucket } from '@/types/domain';
import { AppThemeTokens } from '@/theme/tokens';
import { formatCompactVnd } from '@/utils/currency';

interface TrendBarChartSvgProps {
  buckets: readonly TrendBucket[];
  theme: AppThemeTokens;
}

export function TrendBarChartSvg({ buckets, theme }: TrendBarChartSvgProps) {
  const maxVal = Math.max(1, ...buckets.map((b) => b.expenseVnd));
  const chartHeight = 110;
  const barWidth = 20;
  const gap = 18;
  const totalWidth = Math.max(240, buckets.length * (barWidth + gap));

  return (
    <View style={styles.container}>
      <Svg width="100%" height={chartHeight} viewBox={`0 0 ${totalWidth} ${chartHeight}`}>
        {buckets.map((b, idx) => {
          const h = Math.max(4, Math.round((b.expenseVnd / maxVal) * (chartHeight - 16)));
          const x = idx * (barWidth + gap) + gap / 2;
          const y = chartHeight - h;
          return (
            <Rect
              key={b.label}
              x={x}
              y={y}
              width={barWidth}
              height={h}
              rx={6}
              fill={b.expenseVnd > 0 ? theme.expense : theme.bgSubtle}
            />
          );
        })}
      </Svg>
      <View style={styles.labelsRow}>
        {buckets.map((b) => (
          <View key={b.label} style={styles.labelItem}>
            <Text style={[styles.bucketLabel, { color: theme.textSecondary }]}>{b.label}</Text>
            <Text style={[styles.bucketVal, { color: theme.textMuted }]}>
              {b.expenseVnd > 0 ? formatCompactVnd(b.expenseVnd) : '-'}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', paddingTop: 8 },
  labelsRow: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 6 },
  labelItem: { alignItems: 'center' },
  bucketLabel: { fontSize: 12, fontWeight: '600' },
  bucketVal: { fontSize: 10, fontVariant: ['tabular-nums'] },
});
```
