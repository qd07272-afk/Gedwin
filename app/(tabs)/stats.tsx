import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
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
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  FileSpreadsheet,
  Lock,
  Share2,
  X,
} from 'lucide-react-native';
import { useAppStore } from '@/store/useAppStore';
import { resolveTheme } from '@/theme/tokens';
import { PeriodFilterMode } from '@/types/domain';
import {
  computePeriodStats,
  formatNetSettlementLabel,
} from '@/services/accountingEngine';
import {
  buildTextSummaryReport,
  copySummaryToClipboard,
  shareTransactionsCsv,
} from '@/services/exportService';
import { formatCompactVnd, formatVnd } from '@/utils/currency';
import {
  formatPeriodLabel,
  getMonthRange,
  getWeekRange,
  shiftPeriodKey,
  toPeriodKey,
} from '@/utils/date';
import { DonutChartSvg } from '@/components/DonutChartSvg';
import { TrendBarChartSvg } from '@/components/TrendBarChartSvg';
import { NeonButton } from '@/components/NeonButton';

export default function StatsScreen() {
  const router = useRouter();
  const systemScheme = useColorScheme();
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const transactions = useAppStore((s) => s.transactions);
  const closings = useAppStore((s) => s.closings);
  const ledgerSummary = useAppStore((s) => s.ledgerSummary);

  const theme = resolveTheme(settings.themeMode, systemScheme);

  const [mode, setMode] = useState<PeriodFilterMode>('month');
  const [periodKey, setPeriodKey] = useState<string>(toPeriodKey(new Date()));
  const [weekAnchor, setWeekAnchor] = useState<Date>(() => new Date());
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const rangeInfo = useMemo(() => {
    if (mode === 'month') {
      const { startIso, endIso } = getMonthRange(periodKey);
      return { startIso, endIso, label: formatPeriodLabel(periodKey) };
    }
    const wk = getWeekRange(weekAnchor);
    return { startIso: wk.startIso, endIso: wk.endIso, label: `Tuần ${wk.label}` };
  }, [mode, periodKey, weekAnchor]);

  const stats = useMemo(
    () =>
      computePeriodStats(
        transactions,
        categories,
        closings,
        rangeInfo.startIso,
        rangeInfo.endIso,
        mode
      ),
    [transactions, categories, closings, rangeInfo, mode]
  );

  const periodTransactions = useMemo(() => {
    const startMs = Date.parse(rangeInfo.startIso);
    const endMs = Date.parse(rangeInfo.endIso);
    return transactions.filter((tx) => {
      const t = Date.parse(tx.occurredAt);
      return t >= startMs && t <= endMs;
    });
  }, [transactions, rangeInfo]);

  const totalDepositBoth = Math.max(1, stats.depositAVnd + stats.depositBVnd);
  const pctA = stats.totalDepositVnd > 0 ? Math.round((stats.depositAVnd / totalDepositBoth) * 100) : 0;
  const pctB = stats.totalDepositVnd > 0 ? 100 - pctA : 0;

  function shiftPeriod(delta: number) {
    if (mode === 'month') {
      setPeriodKey((prev) => shiftPeriodKey(prev, delta));
    } else {
      setWeekAnchor((prev) => {
        const next = new Date(prev);
        next.setDate(next.getDate() + delta * 7);
        return next;
      });
    }
  }

  async function handleExportCsv() {
    try {
      setExportModalOpen(false);
      await shareTransactionsCsv(rangeInfo.label, periodTransactions, categories, settings);
    } catch (err) {
      Alert.alert('Lỗi xuất CSV', err instanceof Error ? err.message : 'Không thể xuất file.');
    }
  }

  async function handleCopySummary() {
    try {
      const text = buildTextSummaryReport(rangeInfo.label, stats, ledgerSummary, settings);
      await copySummaryToClipboard(text);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setExportModalOpen(false);
      Alert.alert('Đã sao chép nhanh', 'Bản tóm tắt đã sẵn sàng để dán vào Zalo hoặc Messenger.');
    } catch {
      Alert.alert('Lỗi', 'Không thể sao chép văn bản.');
    }
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Thống kê & Báo cáo</Text>
        <NeonButton
          theme={theme}
          title="Xuất"
          size="xs"
          variant="primary"
          icon={<Share2 size={14} color="#FFFFFF" />}
          onPress={() => setExportModalOpen(true)}
        />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
        <View style={[styles.segmentWrap, { backgroundColor: theme.bgSubtle }]}>
          {(
            [
              ['week', 'Theo Tuần'],
              ['month', 'Theo Tháng'],
            ] as const
          ).map(([k, label]) => {
            const active = mode === k;
            return (
              <Pressable
                key={k}
                onPress={() => setMode(k)}
                style={[styles.segmentBtn, active && { backgroundColor: theme.bgSurface }]}
              >
                <Text
                  style={{
                    color: active ? theme.textPrimary : theme.textSecondary,
                    fontSize: 13,
                    fontWeight: '600',
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.periodNav}>
          <Pressable
            onPress={() => shiftPeriod(-1)}
            style={[styles.navBtn, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}
          >
            <ChevronLeft size={18} color={theme.textPrimary} />
          </Pressable>
          <Text style={[styles.periodLabel, { color: theme.textPrimary }]}>{rangeInfo.label}</Text>
          <Pressable
            onPress={() => shiftPeriod(1)}
            style={[styles.navBtn, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}
          >
            <ChevronRight size={18} color={theme.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
            <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>Tổng nạp quỹ</Text>
            <Text style={[styles.kpiVal, { color: theme.positive }]}>
              {formatVnd(stats.totalDepositVnd, { withSign: true })}
            </Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
            <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>Tổng chi sinh hoạt</Text>
            <Text style={[styles.kpiVal, { color: theme.expense }]}>
              {stats.totalLivingExpenseVnd > 0 ? `-${formatVnd(stats.totalLivingExpenseVnd)}` : '0 ₫'}
            </Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
            <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>Số dư quỹ hiện tại</Text>
            <Text style={[styles.kpiVal, { color: theme.textPrimary }]}>
              {formatVnd(ledgerSummary.fundBalanceVnd)}
            </Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
            <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>Công nợ & Bù trừ</Text>
            <Text style={[styles.kpiSmall, { color: theme.amber }]} numberOfLines={2}>
              {ledgerSummary.pendingFundDebtAVnd + ledgerSummary.pendingFundDebtBVnd > 0
                ? `Quỹ nợ ${formatCompactVnd(
                    ledgerSummary.pendingFundDebtAVnd + ledgerSummary.pendingFundDebtBVnd
                  )}`
                : formatNetSettlementLabel(
                    ledgerSummary.netAOwesBVnd,
                    settings.memberAName,
                    settings.memberBName
                  )}
            </Text>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            So sánh đóng góp nạp quỹ
          </Text>
          <View style={styles.contribRow}>
            <View style={styles.contribHead}>
              <Text style={{ color: theme.textPrimary, fontWeight: '600', fontSize: 13 }}>
                {settings.memberAName}
              </Text>
              <Text style={{ color: theme.positive, fontWeight: '700', fontSize: 13, fontVariant: ['tabular-nums'] }}>
                {formatVnd(stats.depositAVnd)} ({pctA}%)
              </Text>
            </View>
            <View style={[styles.barTrack, { backgroundColor: theme.bgSubtle }]}>
              <View style={[styles.barFill, { width: `${pctA}%`, backgroundColor: theme.brandPrimary }]} />
            </View>
          </View>

          <View style={styles.contribRow}>
            <View style={styles.contribHead}>
              <Text style={{ color: theme.textPrimary, fontWeight: '600', fontSize: 13 }}>
                {settings.memberBName}
              </Text>
              <Text style={{ color: theme.positive, fontWeight: '700', fontSize: 13, fontVariant: ['tabular-nums'] }}>
                {formatVnd(stats.depositBVnd)} ({pctB}%)
              </Text>
            </View>
            <View style={[styles.barTrack, { backgroundColor: theme.bgSubtle }]}>
              <View style={[styles.barFill, { width: `${pctB}%`, backgroundColor: theme.positive }]} />
            </View>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Tỷ trọng chi theo danh mục
          </Text>
          {stats.categoryBreakdown.length === 0 ? (
            <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
              Chưa có khoản chi tiêu nào trong kỳ này.
            </Text>
          ) : (
            <View style={styles.donutRow}>
              <DonutChartSvg
                items={stats.categoryBreakdown}
                totalVnd={stats.totalLivingExpenseVnd}
                theme={theme}
              />
              <View style={styles.legendList}>
                {stats.categoryBreakdown.map((item) => (
                  <View key={item.categoryId} style={styles.legendItem}>
                    <View style={[styles.dot, { backgroundColor: item.colorHex }]} />
                    <Text
                      style={{ flex: 1, color: theme.textPrimary, fontSize: 12, fontWeight: '500' }}
                      numberOfLines={1}
                    >
                      {item.categoryName}
                    </Text>
                    <Text
                      style={{
                        color: theme.textSecondary,
                        fontSize: 12,
                        fontWeight: '700',
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {item.percentage}%
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Chi tiêu theo thời gian
          </Text>
          <TrendBarChartSvg buckets={stats.trendBuckets} theme={theme} />
        </View>

        <NeonButton
          theme={theme}
          title="Chốt sổ tháng & Xem lịch sử đã chốt"
          size="lg"
          variant="violet"
          icon={<Lock size={17} color="#FFFFFF" />}
          onPress={() => router.push('/monthly-closing')}
          style={{ marginTop: 4 }}
        />
      </ScrollView>

      <Modal
        visible={exportModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setExportModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.bgElevated }]}>
            <View style={styles.modalHead}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                Xuất báo cáo ({rangeInfo.label})
              </Text>
              <Pressable onPress={() => setExportModalOpen(false)}>
                <X size={20} color={theme.textSecondary} />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                void handleExportCsv();
              }}
              style={[styles.modalOption, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}
            >
              <FileSpreadsheet size={20} color={theme.positive} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.optionTitle, { color: theme.textPrimary }]}>
                  Xuất tệp CSV / Excel
                </Text>
                <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                  Mở menu chia sẻ iOS để lưu vào Tệp hoặc gửi qua ứng dụng khác
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => {
                void handleCopySummary();
              }}
              style={[styles.modalOption, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}
            >
              <Copy size={20} color={theme.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.optionTitle, { color: theme.textPrimary }]}>
                  Sao chép nhanh bản tóm tắt
                </Text>
                <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                  Định dạng gọn đẹp để dán gửi ngay qua Zalo / Messenger
                </Text>
              </View>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },
  title: { fontSize: 22, fontWeight: '700' },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  scrollBody: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
  segmentWrap: { flexDirection: 'row', borderRadius: 14, padding: 4 },
  segmentBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  periodNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  navBtn: { padding: 8, borderRadius: 12, borderWidth: 1 },
  periodLabel: { fontSize: 15, fontWeight: '700' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48.5%', borderRadius: 16, borderWidth: 1, padding: 13, gap: 4 },
  kpiLabel: { fontSize: 11, fontWeight: '600' },
  kpiVal: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  kpiSmall: { fontSize: 12, fontWeight: '700' },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  contribRow: { gap: 6 },
  contribHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barTrack: { height: 10, borderRadius: 5, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  legendList: { flex: 1, gap: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  closingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 16,
    marginTop: 4,
  },
  closingBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 34, gap: 12 },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  optionTitle: { fontSize: 14, fontWeight: '700' },
  optionSub: { fontSize: 12, marginTop: 2 },
});
