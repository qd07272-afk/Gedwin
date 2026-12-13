import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, CheckCircle2, Edit3, Lock, Trash2 } from 'lucide-react-native';
import { useAppStore } from '@/store/useAppStore';
import { resolveTheme } from '@/theme/tokens';
import {
  deleteTransaction,
  isOccurredInClosedPeriod,
  markAdvanceCompleted,
} from '@/services/transactionRepository';
import { resolveReceiptUri } from '@/services/receiptStorage';
import { formatVnd } from '@/utils/currency';
import { formatVnDateTime } from '@/utils/date';
import { NeonButton } from '@/components/NeonButton';
import { ReceiptViewerModal } from '@/components/ReceiptViewerModal';

export default function TransactionDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const systemScheme = useColorScheme();
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const transactions = useAppStore((s) => s.transactions);
  const refreshAll = useAppStore((s) => s.refreshAll);

  const theme = resolveTheme(settings.themeMode, systemScheme);

  const tx = useMemo(() => transactions.find((t) => t.id === id) ?? null, [transactions, id]);
  const category = useMemo(
    () => (tx?.categoryId ? categories.find((c) => c.id === tx.categoryId) : undefined),
    [categories, tx?.categoryId]
  );

  const [closedPeriodKey, setClosedPeriodKey] = useState<string | null>(null);
  const [zoomVisible, setZoomVisible] = useState(false);

  useEffect(() => {
    if (!tx) return;
    void isOccurredInClosedPeriod(tx.occurredAt).then(setClosedPeriodKey);
  }, [tx]);

  if (!tx) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bgCanvas }]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <ArrowLeft size={22} color={theme.textPrimary} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Chi tiết giao dịch</Text>
          <View style={{ width: 22 }} />
        </View>
        <View style={styles.notFound}>
          <Text style={{ color: theme.textSecondary }}>Giao dịch không tồn tại hoặc đã bị xóa.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const actorName = tx.actor === 'A' ? settings.memberAName : settings.memberBName;
  const otherName = tx.actor === 'A' ? settings.memberBName : settings.memberAName;
  const resolvedReceipt = resolveReceiptUri(tx.receiptUri);

  const typeLabel =
    tx.txType === 'deposit'
      ? 'Nạp tiền vào quỹ chung'
      : tx.txType === 'fund_expense'
      ? 'Chi tiêu trực tiếp từ quỹ'
      : tx.advanceMode === 'reimburse_from_fund'
      ? 'Ứng trước (Hoàn lại từ quỹ)'
      : 'Ứng trước (Chia riêng 50/50)';

  const amountColor =
    tx.txType === 'deposit'
      ? theme.positive
      : tx.txType === 'fund_expense'
      ? theme.expense
      : theme.amber;

  async function handleCompleteAdvance() {
    if (!tx) return;
    try {
      await markAdvanceCompleted(tx.id);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshAll();
    } catch (err) {
      Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không thể cập nhật.');
    }
  }

  function confirmDelete() {
    if (!tx) return;
    Alert.alert(
      'Xóa giao dịch này?',
      'Thông tin giao dịch sẽ được lưu lại trong Nhật ký hoạt động để đảm bảo minh bạch.',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa giao dịch',
          style: 'destructive',
          onPress: () => {
            void deleteTransaction(tx.id)
              .then(async () => {
                await refreshAll();
                router.back();
              })
              .catch((e) =>
                Alert.alert('Không thể xóa', e instanceof Error ? e.message : 'Lỗi không xác định.')
              );
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Chi tiết giao dịch</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
        <View
          style={[
            styles.heroCard,
            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
          ]}
        >
          <Text style={[styles.typeBadge, { color: amountColor }]}>{typeLabel}</Text>
          <Text style={[styles.amount, { color: amountColor }]}>
            {tx.txType === 'deposit' ? formatVnd(tx.amountVnd, { withSign: true }) : formatVnd(tx.amountVnd)}
          </Text>

          {tx.txType === 'advance' && tx.advanceMode === 'split_direct' && (
            <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
              {otherName} cần trả {actorName}{' '}
              {formatVnd(tx.splitShareVnd ?? Math.round(tx.amountVnd / 2))} (50%)
            </Text>
          )}
        </View>

        <View
          style={[
            styles.detailCard,
            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
          ]}
        >
          <DetailRow label="Người thực hiện" value={actorName} theme={theme} />
          {category && <DetailRow label="Danh mục" value={category.name} theme={theme} />}
          <DetailRow label="Thời gian" value={formatVnDateTime(tx.occurredAt)} theme={theme} />
          <DetailRow label="Ghi chú" value={tx.note || 'Không có ghi chú'} theme={theme} />
          <DetailRow
            label="Nguồn nhập"
            value={tx.source === 'ai_chat' ? 'Chat AI' : 'Nhập thủ công'}
            theme={theme}
          />
          {tx.txType === 'advance' && (
            <DetailRow
              label="Trạng thái"
              value={
                tx.settlementStatus === 'pending'
                  ? tx.advanceMode === 'reimburse_from_fund'
                    ? `Quỹ đang nợ ${actorName} ${formatVnd(tx.amountVnd)}`
                    : 'Chờ thanh toán 50/50'
                  : tx.settlementStatus === 'reimbursed'
                  ? `Đã hoàn (${tx.settledAt ? formatVnDateTime(tx.settledAt) : ''})`
                  : `Đã thanh toán (${tx.settledAt ? formatVnDateTime(tx.settledAt) : ''})`
              }
              theme={theme}
            />
          )}
        </View>

        {resolvedReceipt && (
          <View
            style={[
              styles.detailCard,
              { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Ảnh hóa đơn (chạm để phóng to)
            </Text>
            <Pressable onPress={() => setZoomVisible(true)}>
              <Image source={{ uri: resolvedReceipt }} style={styles.receiptPreview} />
            </Pressable>
          </View>
        )}

        {tx.txType === 'advance' && tx.settlementStatus === 'pending' && (
          <NeonButton
            theme={theme}
            title={tx.advanceMode === 'reimburse_from_fund' ? 'Đã hoàn từ quỹ' : 'Đã thanh toán'}
            size="lg"
            variant={tx.advanceMode === 'reimburse_from_fund' ? 'amber' : 'positive'}
            icon={<CheckCircle2 size={18} color="#FFFFFF" />}
            onPress={() => {
              void handleCompleteAdvance();
            }}
          />
        )}

        {closedPeriodKey ? (
          <View
            style={[
              styles.lockNotice,
              { backgroundColor: theme.bgSubtle, borderColor: theme.borderSubtle },
            ]}
          >
            <Lock size={16} color={theme.textSecondary} />
            <Text style={{ color: theme.textSecondary, fontSize: 13, flex: 1 }}>
              Giao dịch thuộc kỳ đã chốt sổ ({closedPeriodKey}), không thể chỉnh sửa hoặc xóa.
            </Text>
          </View>
        ) : (
          <View style={styles.actionRow}>
            <NeonButton
              theme={theme}
              title="Sửa"
              size="md"
              variant="primary"
              icon={<Edit3 size={17} color="#FFFFFF" />}
              onPress={() =>
                router.push({ pathname: '/quick-add', params: { editId: tx.id } })
              }
              style={{ flex: 1 }}
            />

            <NeonButton
              theme={theme}
              title="Xóa"
              size="md"
              variant="expense"
              icon={<Trash2 size={17} color="#FFFFFF" />}
              onPress={confirmDelete}
              style={{ flex: 1 }}
            />
          </View>
        )}
      </ScrollView>

      <ReceiptViewerModal
        visible={zoomVisible}
        receiptUri={tx.receiptUri}
        onClose={() => setZoomVisible(false)}
      />
    </SafeAreaView>
  );
}

function DetailRow({
  label,
  value,
  theme,
}: {
  label: string;
  value: string;
  theme: ReturnType<typeof resolveTheme>;
}) {
  return (
    <View style={[styles.detailRow, { borderBottomColor: theme.borderSubtle }]}>
      <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: theme.textPrimary, fontSize: 13, fontWeight: '600', maxWidth: '64%', textAlign: 'right' }}>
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
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollBody: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  typeBadge: { fontSize: 13, fontWeight: '700' },
  amount: { fontSize: 32, fontWeight: '700', fontVariant: ['tabular-nums'] },
  detailCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700' },
  receiptPreview: { width: '100%', height: 220, borderRadius: 14, resizeMode: 'cover' },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 16,
  },
  completeText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  lockNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  actionRow: { flexDirection: 'row', gap: 10 },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
});
