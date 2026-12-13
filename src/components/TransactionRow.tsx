import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowDownLeft, Receipt } from 'lucide-react-native';
import { AppSettings, Category, Transaction } from '@/types/domain';
import { AppThemeTokens } from '@/theme/tokens';
import { formatVnd } from '@/utils/currency';
import { CategoryIcon } from './CategoryIcon';

interface TransactionRowProps {
  tx: Transaction;
  category?: Category;
  settings: AppSettings;
  theme: AppThemeTokens;
  onPress: () => void;
}

export function TransactionRow({
  tx,
  category,
  settings,
  theme,
  onPress,
}: TransactionRowProps) {
  const actorName = tx.actor === 'A' ? settings.memberAName : settings.memberBName;
  const timeDate = new Date(tx.occurredAt);
  const timeText = `${String(timeDate.getHours()).padStart(2, '0')}:${String(
    timeDate.getMinutes()
  ).padStart(2, '0')}`;

  const isDeposit = tx.txType === 'deposit';
  const isAdvance = tx.txType === 'advance';

  const title = tx.note || (isDeposit ? 'Nạp tiền vào quỹ' : category?.name ?? 'Chi tiêu');
  const subtitle = isDeposit
    ? `Nạp quỹ · ${actorName} · ${timeText}`
    : isAdvance
    ? `${
        tx.advanceMode === 'reimburse_from_fund' ? 'Ứng (Hoàn quỹ)' : 'Ứng (Chia 50/50)'
      } · ${actorName} · ${timeText}`
    : `Chi quỹ · ${actorName} · ${timeText}`;

  const amountColor = isDeposit
    ? theme.positive
    : isAdvance
    ? theme.amber
    : theme.expense;

  const formattedAmount = isDeposit
    ? formatVnd(tx.amountVnd, { withSign: true })
    : isAdvance
    ? formatVnd(tx.amountVnd)
    : `-${formatVnd(tx.amountVnd)}`;

  const statusBadge =
    isAdvance && tx.settlementStatus === 'pending'
      ? tx.advanceMode === 'reimburse_from_fund'
        ? 'Chờ hoàn'
        : 'Chờ trả 50%'
      : isAdvance
      ? tx.settlementStatus === 'reimbursed'
        ? 'Đã hoàn'
        : 'Đã trả'
      : null;

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.row,
        { backgroundColor: theme.bgSurface, borderBottomColor: theme.borderSubtle },
      ]}
    >
      <View
        style={[
          styles.iconBox,
          { backgroundColor: isDeposit ? theme.positiveBg : category?.colorHex ?? theme.bgSubtle },
        ]}
      >
        {isDeposit ? (
          <ArrowDownLeft size={18} color={theme.positive} />
        ) : (
          <CategoryIcon name={category?.icon ?? 'tag'} size={18} color="#FFFFFF" />
        )}
      </View>

      <View style={styles.mid}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]} numberOfLines={1}>
            {title}
          </Text>
          {tx.receiptUri && <Receipt size={13} color={theme.textSecondary} />}
        </View>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>

      <View style={styles.right}>
        <Text style={[styles.amount, { color: amountColor }]}>{formattedAmount}</Text>
        {statusBadge && (
          <View
            style={[
              styles.badge,
              {
                backgroundColor:
                  tx.settlementStatus === 'pending' ? theme.amberBg : theme.positiveBg,
              },
            ]}
          >
            <Text
              style={{
                color: tx.settlementStatus === 'pending' ? theme.amber : theme.positive,
                fontSize: 10,
                fontWeight: '700',
              }}
            >
              {statusBadge}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mid: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  title: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  subtitle: { fontSize: 12, marginTop: 2 },
  right: { alignItems: 'flex-end', gap: 3 },
  amount: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
});
