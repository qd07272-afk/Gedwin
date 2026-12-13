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
    <View
      style={[
        styles.card,
        { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
      ]}
    >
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
            Trước: {formatVnd(before.amountVnd)} · {before.actorDisplayName} ·{' '}
            {before.categoryName ?? 'Nạp quỹ'}
            {before.note ? ` (${before.note})` : ''}
          </Text>
          <Text style={[styles.diffLine, { color: theme.positive }]}>
            Sau: {formatVnd(after.amountVnd)} · {after.actorDisplayName} ·{' '}
            {after.categoryName ?? 'Nạp quỹ'}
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
