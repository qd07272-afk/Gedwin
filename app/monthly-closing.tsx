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
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Lock,
  X,
} from 'lucide-react-native';
import { useAppStore } from '@/store/useAppStore';
import { resolveTheme } from '@/theme/tokens';
import {
  MonthlyClosingRecord,
  MonthlyClosingSnapshotPayload,
} from '@/types/domain';
import {
  computePeriodStats,
  formatNetSettlementLabel,
} from '@/services/accountingEngine';
import { closeMonthPeriod } from '@/services/transactionRepository';
import { formatVnd } from '@/utils/currency';
import {
  formatPeriodLabel,
  formatVnDateTime,
  getMonthRange,
  shiftPeriodKey,
  toPeriodKey,
} from '@/utils/date';
import { NeonButton } from '@/components/NeonButton';

function parseSnapshot(json: string): MonthlyClosingSnapshotPayload | null {
  try {
    return JSON.parse(json) as MonthlyClosingSnapshotPayload;
  } catch {
    return null;
  }
}

export default function MonthlyClosingScreen() {
  const router = useRouter();
  const systemScheme = useColorScheme();
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const transactions = useAppStore((s) => s.transactions);
  const closings = useAppStore((s) => s.closings);
  const refreshAll = useAppStore((s) => s.refreshAll);

  const theme = resolveTheme(settings.themeMode, systemScheme);

  const [targetPeriodKey, setTargetPeriodKey] = useState<string>(toPeriodKey(new Date()));
  const [closingBusy, setClosingBusy] = useState(false);
  const [selectedArchive, setSelectedArchive] = useState<MonthlyClosingRecord | null>(null);

  const alreadyClosed = useMemo(
    () => closings.some((c) => c.periodKey === targetPeriodKey),
    [closings, targetPeriodKey]
  );

  const previewRange = useMemo(() => getMonthRange(targetPeriodKey), [targetPeriodKey]);
  const previewStats = useMemo(
    () =>
      computePeriodStats(
        transactions,
        categories,
        closings,
        previewRange.startIso,
        previewRange.endIso,
        'month'
      ),
    [transactions, categories, closings, previewRange]
  );

  const pendingAtCutoff = useMemo(() => {
    const endMs = Date.parse(previewRange.endIso);
    let debtA = 0;
    let debtB = 0;
    let aOwesB = 0;
    let bOwesA = 0;
    for (const tx of transactions) {
      if (tx.txType === 'advance' && tx.settlementStatus === 'pending' && Date.parse(tx.occurredAt) <= endMs) {
        if (tx.advanceMode === 'reimburse_from_fund') {
          if (tx.actor === 'A') debtA += tx.amountVnd;
          else debtB += tx.amountVnd;
        } else if (tx.advanceMode === 'split_direct') {
          const share = tx.splitShareVnd ?? Math.round(tx.amountVnd / 2);
          if (tx.actor === 'B') aOwesB += share;
          else bOwesA += share;
        }
      }
    }
    return { debtA, debtB, netAOwesB: aOwesB - bOwesA };
  }, [transactions, previewRange]);

  function confirmCloseMonth() {
    Alert.alert(
      `Chốt sổ ${formatPeriodLabel(targetPeriodKey)}?`,
      `Số dư cuối kỳ ${formatVnd(
        previewStats.closingBalanceVnd
      )} sẽ tự động mang sang làm số dư đầu kỳ tháng mới. Các giao dịch trong tháng này sẽ được khóa chỉnh sửa.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xác nhận chốt sổ',
          style: 'default',
          onPress: () => {
            setClosingBusy(true);
            void closeMonthPeriod(targetPeriodKey)
              .then(async () => {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                await refreshAll();
                Alert.alert('Đã chốt sổ thành công', `${formatPeriodLabel(targetPeriodKey)} đã được lưu trữ.`);
              })
              .catch((err) =>
                Alert.alert('Không thể chốt sổ', err instanceof Error ? err.message : 'Lỗi không xác định.')
              )
              .finally(() => setClosingBusy(false));
          },
        },
      ]
    );
  }

  const archiveSnap = selectedArchive ? parseSnapshot(selectedArchive.snapshotJson) : null;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Chốt sổ cuối tháng</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
        <View style={styles.monthNav}>
          <Pressable
            onPress={() => setTargetPeriodKey((p) => shiftPeriodKey(p, -1))}
            style={[styles.navBtn, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}
          >
            <ChevronLeft size={18} color={theme.textPrimary} />
          </Pressable>
          <Text style={[styles.monthLabel, { color: theme.textPrimary }]}>
            {formatPeriodLabel(targetPeriodKey)}
          </Text>
          <Pressable
            onPress={() => setTargetPeriodKey((p) => shiftPeriodKey(p, 1))}
            style={[styles.navBtn, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}
          >
            <ChevronRight size={18} color={theme.textPrimary} />
          </Pressable>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Tổng hợp chốt kỳ
          </Text>

          <SummaryLine
            label="Số dư đầu kỳ mang sang"
            value={formatVnd(previewStats.openingBalanceVnd)}
            theme={theme}
          />
          <SummaryLine
            label={`Tổng nạp (${settings.memberAName}: ${formatVnd(previewStats.depositAVnd)} | ${settings.memberBName}: ${formatVnd(previewStats.depositBVnd)})`}
            value={formatVnd(previewStats.totalDepositVnd, { withSign: true })}
            valueColor={theme.positive}
            theme={theme}
          />
          <SummaryLine
            label="Tổng tiền đã xuất quỹ (Chi quỹ + Đã hoàn)"
            value={
              previewStats.totalFundOutflowVnd > 0
                ? `-${formatVnd(previewStats.totalFundOutflowVnd)}`
                : '0 ₫'
            }
            valueColor={theme.expense}
            theme={theme}
          />
          <SummaryLine
            label="Tổng chi tiêu sinh hoạt thực tế"
            value={formatVnd(previewStats.totalLivingExpenseVnd)}
            theme={theme}
          />
          <SummaryLine
            label="Số dư cuối kỳ chuyển sang tháng mới"
            value={formatVnd(previewStats.closingBalanceVnd)}
            valueColor={theme.brandPrimary}
            bold
            theme={theme}
          />
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Công nợ chưa thanh toán chuyển tiếp
          </Text>
          <SummaryLine
            label={`Quỹ đang nợ ${settings.memberAName}`}
            value={formatVnd(pendingAtCutoff.debtA)}
            valueColor={pendingAtCutoff.debtA > 0 ? theme.amber : theme.textSecondary}
            theme={theme}
          />
          <SummaryLine
            label={`Quỹ đang nợ ${settings.memberBName}`}
            value={formatVnd(pendingAtCutoff.debtB)}
            valueColor={pendingAtCutoff.debtB > 0 ? theme.amber : theme.textSecondary}
            theme={theme}
          />
          <SummaryLine
            label="Bù trừ 50/50"
            value={formatNetSettlementLabel(
              pendingAtCutoff.netAOwesB,
              settings.memberAName,
              settings.memberBName
            )}
            theme={theme}
          />
        </View>

        {alreadyClosed ? (
          <View style={[styles.closedBadge, { backgroundColor: theme.positiveBg }]}>
            <Lock size={16} color={theme.positive} />
            <Text style={{ color: theme.positive, fontWeight: '700', fontSize: 13 }}>
              {formatPeriodLabel(targetPeriodKey)} đã được chốt sổ
            </Text>
          </View>
        ) : (
          <NeonButton
            theme={theme}
            title={
              closingBusy
                ? 'Đang chốt sổ...'
                : `Xác nhận chốt sổ ${formatPeriodLabel(targetPeriodKey)}`
            }
            size="lg"
            variant="violet"
            disabled={closingBusy}
            icon={<Lock size={17} color="#FFFFFF" />}
            onPress={confirmCloseMonth}
          />
        )}

        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Lịch sử các tháng đã chốt ({closings.length})
        </Text>

        {closings.length === 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
            ]}
          >
            <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
              Chưa có tháng nào được chốt sổ.
            </Text>
          </View>
        ) : (
          closings.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => setSelectedArchive(item)}
              style={[
                styles.archiveRow,
                { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
              ]}
            >
              <View>
                <Text style={{ color: theme.textPrimary, fontSize: 15, fontWeight: '700' }}>
                  {formatPeriodLabel(item.periodKey)}
                </Text>
                <Text style={{ color: theme.textSecondary, fontSize: 12, marginTop: 2 }}>
                  Chốt lúc {formatVnDateTime(item.closedAt)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: theme.brandPrimary, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                  {formatVnd(item.closingBalanceVnd)}
                </Text>
                <Text style={{ color: theme.textSecondary, fontSize: 11 }}>Số dư cuối kỳ</Text>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>

      <Modal
        visible={selectedArchive !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedArchive(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.bgElevated }]}>
            <View style={styles.modalHead}>
              <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                Báo cáo đã chốt: {selectedArchive ? formatPeriodLabel(selectedArchive.periodKey) : ''}
              </Text>
              <Pressable onPress={() => setSelectedArchive(null)}>
                <X size={20} color={theme.textSecondary} />
              </Pressable>
            </View>

            {selectedArchive && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                <SummaryLine
                  label="Số dư đầu kỳ"
                  value={formatVnd(selectedArchive.openingBalanceVnd)}
                  theme={theme}
                />
                <SummaryLine
                  label="Tổng nạp vào quỹ"
                  value={formatVnd(selectedArchive.totalDepositVnd, { withSign: true })}
                  valueColor={theme.positive}
                  theme={theme}
                />
                <SummaryLine
                  label="Chi trực tiếp từ quỹ"
                  value={formatVnd(selectedArchive.totalFundExpenseVnd)}
                  valueColor={theme.expense}
                  theme={theme}
                />
                <SummaryLine
                  label="Đã hoàn ứng từ quỹ"
                  value={formatVnd(selectedArchive.totalReimbursedVnd)}
                  valueColor={theme.amber}
                  theme={theme}
                />
                <SummaryLine
                  label="Số dư cuối kỳ chuyển tiếp"
                  value={formatVnd(selectedArchive.closingBalanceVnd)}
                  valueColor={theme.brandPrimary}
                  bold
                  theme={theme}
                />

                {archiveSnap && archiveSnap.categoryBreakdown.length > 0 && (
                  <View style={{ marginTop: 8, gap: 6 }}>
                    <Text style={{ color: theme.textPrimary, fontWeight: '700', fontSize: 14 }}>
                      Chi tiêu theo danh mục ({formatVnd(archiveSnap.totalLivingExpenseVnd)})
                    </Text>
                    {archiveSnap.categoryBreakdown.map((c) => (
                      <SummaryLine
                        key={c.categoryId}
                        label={`${c.categoryName} (${c.percentage}%)`}
                        value={formatVnd(c.totalVnd)}
                        theme={theme}
                      />
                    ))}
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function SummaryLine({
  label,
  value,
  valueColor,
  bold,
  theme,
}: {
  label: string;
  value: string;
  valueColor?: string;
  bold?: boolean;
  theme: ReturnType<typeof resolveTheme>;
}) {
  return (
    <View style={[styles.lineRow, { borderBottomColor: theme.borderSubtle }]}>
      <Text
        style={{
          color: bold ? theme.textPrimary : theme.textSecondary,
          fontSize: 13,
          fontWeight: bold ? '700' : '500',
          flex: 1,
          paddingRight: 8,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          color: valueColor ?? theme.textPrimary,
          fontSize: bold ? 15 : 13,
          fontWeight: '700',
          fontVariant: ['tabular-nums'],
        }}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  scrollBody: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
  monthNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  navBtn: { padding: 8, borderRadius: 12, borderWidth: 1 },
  monthLabel: { fontSize: 16, fontWeight: '700' },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  lineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 16,
  },
  confirmBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 6 },
  archiveRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
    maxHeight: '78%',
    gap: 12,
  },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
