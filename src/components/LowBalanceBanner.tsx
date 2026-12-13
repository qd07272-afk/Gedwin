import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';
import { AppThemeTokens } from '@/theme/tokens';
import { formatVnd } from '@/utils/currency';
import { NeonButton } from './NeonButton';

interface LowBalanceBannerProps {
  theme: AppThemeTokens;
  fundBalanceVnd: number;
  thresholdVnd: number;
  memberAName: string;
  memberBName: string;
  onPressTopUp: () => void;
}

export function LowBalanceBanner({
  theme,
  fundBalanceVnd,
  thresholdVnd,
  memberAName,
  memberBName,
  onPressTopUp,
}: LowBalanceBannerProps) {
  const isCritical = fundBalanceVnd <= 0;
  const bg = isCritical ? theme.expenseBg : theme.amberBg;
  const accent = isCritical ? theme.expense : theme.amber;

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: bg,
          borderColor: accent,
          shadowColor: isCritical ? theme.neonGlowExpense : theme.neonGlowAmber,
          shadowOpacity: theme.isDark ? 0.35 : 0.14,
        },
      ]}
    >
      <AlertTriangle size={20} color={accent} style={{ marginTop: 2 }} />
      <View style={styles.content}>
        <Text style={[styles.title, { color: accent }]}>
          {isCritical
            ? 'Số dư quỹ đã cạn!'
            : `Quỹ dưới ngưỡng ${formatVnd(thresholdVnd)}`}
        </Text>
        <Text style={[styles.subtitle, { color: theme.textPrimary }]}>
          Nhắc {memberAName} & {memberBName} nạp thêm vào quỹ chung.
        </Text>
      </View>
      <NeonButton
        theme={theme}
        title="Nạp"
        size="sm"
        variant={isCritical ? 'expense' : 'amber'}
        onPress={onPressTopUp}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    gap: 10,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 10,
    elevation: 4,
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
});
