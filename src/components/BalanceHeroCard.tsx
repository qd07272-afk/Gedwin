import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react-native';
import { AppThemeTokens } from '@/theme/tokens';
import { formatVnd } from '@/utils/currency';
import { NeonButton } from './NeonButton';

interface BalanceHeroCardProps {
  theme: AppThemeTokens;
  fundBalanceVnd: number;
  effectiveFundBalanceVnd: number;
  monthDepositVnd: number;
  monthOutflowVnd: number;
  onQuickDeposit: () => void;
  onQuickExpense: () => void;
}

export function BalanceHeroCard({
  theme,
  fundBalanceVnd,
  effectiveFundBalanceVnd,
  monthDepositVnd,
  monthOutflowVnd,
  onQuickDeposit,
  onQuickExpense,
}: BalanceHeroCardProps) {
  const hasPendingFundDebt = effectiveFundBalanceVnd !== fundBalanceVnd;

  return (
    <View
      style={[
        styles.glowWrap,
        {
          shadowColor: theme.neonGlowPrimary,
          shadowOpacity: theme.isDark ? 0.35 : 0.16,
        },
      ]}
    >
      <LinearGradient
        colors={[theme.heroGradientStart, theme.heroGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.card,
          { borderColor: theme.isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(255,255,255,0.16)' },
        ]}
      >
        <View style={styles.topRow}>
          <View style={styles.titleWrap}>
            <Wallet size={16} color="rgba(255,255,255,0.85)" />
            <Text style={styles.label}>SỐ DƯ QUỸ CHUNG</Text>
          </View>
          <View style={styles.actionPills}>
            <NeonButton
              theme={theme}
              title="Nạp"
              size="xs"
              variant="positive"
              icon={<ArrowDownLeft size={13} color="#FFFFFF" />}
              onPress={onQuickDeposit}
            />
            <NeonButton
              theme={theme}
              title="Chi"
              size="xs"
              variant="expense"
              icon={<ArrowUpRight size={13} color="#FFFFFF" />}
              onPress={onQuickExpense}
            />
          </View>
        </View>

        <Text style={styles.balance}>{formatVnd(fundBalanceVnd)}</Text>

        {hasPendingFundDebt && (
          <Text style={styles.effectiveText}>
            Khả dụng sau hoàn ứng: {formatVnd(effectiveFundBalanceVnd)}
          </Text>
        )}

        <View style={styles.divider} />

        <View style={styles.flowRow}>
          <View style={styles.flowItem}>
            <Text style={styles.flowLabel}>Nạp tháng này</Text>
            <Text style={[styles.flowValue, { color: '#6EE7B7' }]}>
              {formatVnd(monthDepositVnd, { withSign: true })}
            </Text>
          </View>
          <View style={styles.flowItem}>
            <Text style={styles.flowLabel}>Xuất quỹ tháng này</Text>
            <Text style={[styles.flowValue, { color: '#FDA4AF' }]}>
              {monthOutflowVnd > 0 ? `-${formatVnd(monthOutflowVnd)}` : '0 ₫'}
            </Text>
          </View>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  glowWrap: {
    borderRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 6,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  actionPills: {
    flexDirection: 'row',
    gap: 8,
  },
  balance: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '700',
    marginTop: 12,
    fontVariant: ['tabular-nums'],
  },
  effectiveText: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 13,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginVertical: 14,
  },
  flowRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  flowItem: {
    flex: 1,
  },
  flowLabel: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
  },
  flowValue: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
});
