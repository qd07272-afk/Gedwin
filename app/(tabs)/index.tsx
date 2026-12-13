import React, { useMemo } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ChevronRight, Plus } from 'lucide-react-native';
import { useAppStore } from '@/store/useAppStore';
import { resolveTheme } from '@/theme/tokens';
import { computePeriodStats } from '@/services/accountingEngine';
import { markAdvanceCompleted, settleAllDirectSplits } from '@/services/transactionRepository';
import { formatPeriodLabel, getMonthRange, toPeriodKey } from '@/utils/date';
import { BalanceHeroCard } from '@/components/BalanceHeroCard';
import { LowBalanceBanner } from '@/components/LowBalanceBanner';
import { NeonButton } from '@/components/NeonButton';
import { SettlementCard } from '@/components/SettlementCard';
import { TransactionRow } from '@/components/TransactionRow';
import { Transaction } from '@/types/domain';

export default function DashboardScreen() {
  const router = useRouter();
  const systemScheme = useColorScheme();
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const transactions = useAppStore((s) => s.transactions);
  const closings = useAppStore((s) => s.closings);
  const ledgerSummary = useAppStore((s) => s.ledgerSummary);
  const refreshAll = useAppStore((s) => s.refreshAll);

  const theme = resolveTheme(settings.themeMode, systemScheme);
  const currentPeriodKey = toPeriodKey(new Date());
  const currentRange = useMemo(() => getMonthRange(currentPeriodKey), [currentPeriodKey]);

  const monthStats = useMemo(
    () =>
      computePeriodStats(
        transactions,
        categories,
        closings,
        currentRange.startIso,
        currentRange.endIso,
        'month'
      ),
    [transactions, categories, closings, currentRange]
  );

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const recentTransactions = useMemo(() => transactions.slice(0, 6), [transactions]);

  async function handleCompleteAdvance(tx: Transaction) {
    try {
      await markAdvanceCompleted(tx.id);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshAll();
    } catch (err) {
      Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không thể cập nhật trạng thái.');
    }
  }

  async function handleSettleAll() {
    try {
      await settleAllDirectSplits();
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshAll();
    } catch (err) {
      Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không thể thanh toán bù trừ.');
    }
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bgCanvas }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.topHeader}>
          <View>
            <Text style={[styles.greeting, { color: theme.textSecondary }]}>
              {settings.memberAName} & {settings.memberBName}
            </Text>
            <Text style={[styles.screenTitle, { color: theme.textPrimary }]}>
              {formatPeriodLabel(currentPeriodKey)}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/monthly-closing')}
            style={[
              styles.closingPill,
              { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
            ]}
          >
            <Text style={[styles.closingText, { color: theme.brandPrimary }]}>Chốt sổ tháng</Text>
            <ChevronRight size={14} color={theme.brandPrimary} />
          </Pressable>
        </View>

        <BalanceHeroCard
          theme={theme}
          fundBalanceVnd={ledgerSummary.fundBalanceVnd}
          effectiveFundBalanceVnd={ledgerSummary.effectiveFundBalanceVnd}
          monthDepositVnd={monthStats.totalDepositVnd}
          monthOutflowVnd={monthStats.totalFundOutflowVnd}
          onQuickDeposit={() =>
            router.push({ pathname: '/quick-add', params: { type: 'deposit' } })
          }
          onQuickExpense={() =>
            router.push({ pathname: '/quick-add', params: { type: 'fund_expense' } })
          }
        />

        {ledgerSummary.isLowBalance && (
          <LowBalanceBanner
            theme={theme}
            fundBalanceVnd={ledgerSummary.fundBalanceVnd}
            thresholdVnd={settings.lowBalanceThresholdVnd}
            memberAName={settings.memberAName}
            memberBName={settings.memberBName}
            onPressTopUp={() =>
              router.push({ pathname: '/quick-add', params: { type: 'deposit' } })
            }
          />
        )}

        <SettlementCard
          theme={theme}
          settings={settings}
          categories={categories}
          summary={ledgerSummary}
          onReimburseTx={handleCompleteAdvance}
          onSettleAllSplits={handleSettleAll}
          onSettleSingleSplit={handleCompleteAdvance}
        />

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Giao dịch gần đây
          </Text>
          <Pressable onPress={() => router.push('/(tabs)/history')}>
            <Text style={{ color: theme.brandPrimary, fontSize: 13, fontWeight: '600' }}>
              Xem tất cả
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.listCard,
            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
          ]}
        >
          {recentTransactions.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
                Chưa có giao dịch nào
              </Text>
              <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                Bấm nút + bên dưới để nạp quỹ hoặc ghi khoản chi đầu tiên.
              </Text>
            </View>
          ) : (
            recentTransactions.map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                category={tx.categoryId ? catMap.get(tx.categoryId) : undefined}
                settings={settings}
                theme={theme}
                onPress={() =>
                  router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })
                }
              />
            ))
          )}
        </View>
      </ScrollView>

      <NeonButton
        theme={theme}
        variant="violet"
        circleSize={60}
        icon={<Plus size={26} color="#FFFFFF" />}
        onPress={() => router.push('/quick-add')}
        accessibilityLabel="Thêm giao dịch nhanh"
        style={styles.fab}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 96, gap: 14 },
  topHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting: { fontSize: 13, fontWeight: '500' },
  screenTitle: { fontSize: 24, fontWeight: '700', marginTop: 2 },
  closingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  closingText: { fontSize: 12, fontWeight: '700' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  listCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  emptyBox: { padding: 24, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '700' },
  emptySub: { fontSize: 13, textAlign: 'center' },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 60,
    height: 60,
    borderRadius: 30,
  },
});
