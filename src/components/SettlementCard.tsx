import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Scale } from 'lucide-react-native';
import { AppSettings, Category, LedgerSummary, Transaction } from '@/types/domain';
import { formatNetSettlementLabel } from '@/services/accountingEngine';
import { AppThemeTokens } from '@/theme/tokens';
import { formatVnd } from '@/utils/currency';
import { NeonButton } from './NeonButton';

interface SettlementCardProps {
  theme: AppThemeTokens;
  settings: AppSettings;
  categories: readonly Category[];
  summary: LedgerSummary;
  onReimburseTx: (tx: Transaction) => Promise<void>;
  onSettleAllSplits: () => Promise<void>;
  onSettleSingleSplit: (tx: Transaction) => Promise<void>;
}

export function SettlementCard({
  theme,
  settings,
  categories,
  summary,
  onReimburseTx,
  onSettleAllSplits,
  onSettleSingleSplit,
}: SettlementCardProps) {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const hasFundDebt = summary.pendingReimburseList.length > 0;
  const hasSplitDebt = summary.pendingSplitList.length > 0;

  if (!hasFundDebt && !hasSplitDebt) {
    return (
      <View
        style={[
          styles.balancedCard,
          {
            backgroundColor: theme.positiveBg,
            borderColor: theme.positive,
            shadowColor: theme.neonGlowPositive,
            shadowOpacity: theme.isDark ? 0.25 : 0.1,
          },
        ]}
      >
        <CheckCircle2 size={18} color={theme.positive} />
        <Text style={[styles.balancedText, { color: theme.positive }]}>
          Quỹ và bù trừ 2 người đều đã cân bằng
        </Text>
      </View>
    );
  }

  const confirmReimburse = (tx: Transaction) => {
    const actorName = tx.actor === 'A' ? settings.memberAName : settings.memberBName;
    Alert.alert(
      'Xác nhận hoàn tiền từ quỹ',
      `Hệ thống sẽ trừ ${formatVnd(tx.amountVnd)} khỏi Số dư quỹ chung để hoàn lại cho ${actorName}.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đã hoàn',
          style: 'default',
          onPress: () => {
            void onReimburseTx(tx);
          },
        },
      ]
    );
  };

  const confirmSettleAll = () => {
    Alert.alert(
      'Xác nhận đã thanh toán bù trừ',
      `${formatNetSettlementLabel(
        summary.netAOwesBVnd,
        settings.memberAName,
        settings.memberBName
      )}. Xác nhận xóa toàn bộ công nợ chia riêng hiện tại?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đã thanh toán',
          style: 'default',
          onPress: () => {
            void onSettleAllSplits();
          },
        },
      ]
    );
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
      ]}
    >
      <View style={styles.headerRow}>
        <Scale size={17} color={theme.amber} />
        <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
          Khoản chờ hoàn & Bù trừ 50/50
        </Text>
      </View>

      {hasFundDebt && (
        <View style={styles.section}>
          {summary.pendingFundDebtAVnd > 0 && (
            <Text style={[styles.debtBanner, { color: theme.amber }]}>
              Quỹ đang nợ {settings.memberAName} {formatVnd(summary.pendingFundDebtAVnd)}
            </Text>
          )}
          {summary.pendingFundDebtBVnd > 0 && (
            <Text style={[styles.debtBanner, { color: theme.amber }]}>
              Quỹ đang nợ {settings.memberBName} {formatVnd(summary.pendingFundDebtBVnd)}
            </Text>
          )}

          {summary.pendingReimburseList.map((tx) => {
            const actorName = tx.actor === 'A' ? settings.memberAName : settings.memberBName;
            const label =
              tx.note || (tx.categoryId ? catMap.get(tx.categoryId) : '') || 'Khoản ứng';
            return (
              <View key={tx.id} style={[styles.itemRow, { backgroundColor: theme.amberBg }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, { color: theme.textPrimary }]} numberOfLines={1}>
                    {label} · {actorName}
                  </Text>
                  <Text style={[styles.itemAmount, { color: theme.amber }]}>
                    Quỹ đang nợ {actorName} {formatVnd(tx.amountVnd)}
                  </Text>
                </View>
                <NeonButton
                  theme={theme}
                  title="Đã hoàn"
                  size="xs"
                  variant="amber"
                  onPress={() => confirmReimburse(tx)}
                />
              </View>
            );
          })}
        </View>
      )}

      {hasSplitDebt && (
        <View style={styles.section}>
          <View style={[styles.netBox, { backgroundColor: theme.bgSubtle }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.netLabel, { color: theme.textSecondary }]}>
                Tổng hợp bù trừ ròng (50/50)
              </Text>
              <Text style={[styles.netAmount, { color: theme.textPrimary }]}>
                {formatNetSettlementLabel(
                  summary.netAOwesBVnd,
                  settings.memberAName,
                  settings.memberBName
                )}
              </Text>
            </View>
            <NeonButton
              theme={theme}
              title="Đã thanh toán"
              size="xs"
              variant="positive"
              onPress={confirmSettleAll}
            />
          </View>

          {summary.pendingSplitList.map((tx) => {
            const payerName = tx.actor === 'A' ? settings.memberAName : settings.memberBName;
            const otherName = tx.actor === 'A' ? settings.memberBName : settings.memberAName;
            const share = tx.splitShareVnd ?? Math.round(tx.amountVnd / 2);
            const title =
              tx.note || (tx.categoryId ? catMap.get(tx.categoryId) : '') || 'Chia riêng';
            return (
              <View
                key={tx.id}
                style={[styles.splitRow, { borderColor: theme.borderSubtle }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.splitTitle, { color: theme.textPrimary }]} numberOfLines={1}>
                    {title} ({formatVnd(tx.amountVnd)})
                  </Text>
                  <Text style={[styles.splitSub, { color: theme.textSecondary }]}>
                    {otherName} cần trả {payerName} {formatVnd(share)}
                  </Text>
                </View>
                <NeonButton
                  theme={theme}
                  title="Đã thanh toán"
                  size="xs"
                  variant="positive"
                  onPress={() => {
                    void onSettleSingleSplit(tx);
                  }}
                />
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  balancedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
    elevation: 3,
  },
  balancedText: {
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  section: {
    gap: 8,
  },
  debtBanner: {
    fontSize: 13,
    fontWeight: '700',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    gap: 10,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  itemAmount: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  netBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    gap: 10,
  },
  netLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  netAmount: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    gap: 8,
  },
  splitTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  splitSub: {
    fontSize: 12,
    marginTop: 1,
  },
});
