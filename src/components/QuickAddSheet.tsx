import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Calendar, Camera, Image as ImageIcon, X } from 'lucide-react-native';
import {
  AdvanceMode,
  AppSettings,
  Category,
  MemberId,
  Transaction,
  TransactionType,
} from '@/types/domain';
import { AppThemeTokens } from '@/theme/tokens';
import { appendTripleZeroVnd, formatVnd, parseVndInput } from '@/utils/currency';
import { formatVnDateTime } from '@/utils/date';
import { CreateTransactionInput } from '@/services/transactionRepository';
import { pickAndSaveReceipt, resolveReceiptUri } from '@/services/receiptStorage';
import { CategoryIcon } from './CategoryIcon';
import { NeonButton, NeonVariant } from './NeonButton';
import { ReceiptViewerModal } from './ReceiptViewerModal';

const QUICK_CHIPS = [
  { label: '20k', value: 20_000 },
  { label: '50k', value: 50_000 },
  { label: '100k', value: 100_000 },
  { label: '200k', value: 200_000 },
  { label: '500k', value: 500_000 },
];

interface QuickAddSheetProps {
  theme: AppThemeTokens;
  settings: AppSettings;
  categories: readonly Category[];
  initialType?: TransactionType;
  editingTransaction?: Transaction | null;
  onSubmit: (input: CreateTransactionInput, editId?: string) => Promise<void>;
  onClose: () => void;
}

export function QuickAddSheet({
  theme,
  settings,
  categories,
  initialType = 'fund_expense',
  editingTransaction = null,
  onSubmit,
  onClose,
}: QuickAddSheetProps) {
  const activeCategories = useMemo(
    () => categories.filter((c) => !c.isArchived || c.id === editingTransaction?.categoryId),
    [categories, editingTransaction?.categoryId]
  );

  const [txType, setTxType] = useState<TransactionType>(
    editingTransaction?.txType ?? initialType
  );
  const [advanceMode, setAdvanceMode] = useState<AdvanceMode>(
    editingTransaction?.advanceMode ?? 'reimburse_from_fund'
  );
  const [actor, setActor] = useState<MemberId>(editingTransaction?.actor ?? 'A');
  const [amountVnd, setAmountVnd] = useState<number>(editingTransaction?.amountVnd ?? 0);
  const [categoryId, setCategoryId] = useState<string | null>(
    editingTransaction?.categoryId ?? activeCategories[0]?.id ?? null
  );
  const [note, setNote] = useState(editingTransaction?.note ?? '');
  const [occurredAt, setOccurredAt] = useState<string>(
    editingTransaction?.occurredAt ?? new Date().toISOString()
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [receiptUri, setReceiptUri] = useState<string | null>(
    editingTransaction?.receiptUri ?? null
  );
  const [zoomReceiptVisible, setZoomReceiptVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const amountColor =
    txType === 'deposit'
      ? theme.positive
      : txType === 'fund_expense'
      ? theme.expense
      : theme.amber;

  const neonGlow =
    txType === 'deposit'
      ? theme.neonGlowPositive
      : txType === 'fund_expense'
      ? theme.neonGlowExpense
      : theme.neonGlowAmber;

  const submitVariant: NeonVariant =
    txType === 'deposit'
      ? 'positive'
      : txType === 'fund_expense'
      ? 'expense'
      : 'amber';

  const resolvedThumbUri = resolveReceiptUri(receiptUri);

  async function handlePickReceipt(fromCamera: boolean) {
    try {
      const relativePath = await pickAndSaveReceipt(fromCamera);
      if (relativePath) {
        setReceiptUri(relativePath);
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'PERMISSION_DENIED') {
        Alert.alert('Thiếu quyền truy cập', 'Vui lòng cấp quyền ảnh/camera trong Cài đặt iPhone.');
      } else {
        Alert.alert('Không thể đính kèm ảnh', 'Vui lòng thử lại.');
      }
    }
  }

  async function handleSave() {
    if (amountVnd <= 0) {
      Alert.alert('Chưa nhập số tiền', 'Vui lòng nhập số tiền lớn hơn 0 ₫.');
      return;
    }
    if (txType !== 'deposit' && !categoryId) {
      Alert.alert('Thiếu danh mục', 'Vui lòng chọn danh mục chi tiêu.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          txType,
          advanceMode: txType === 'advance' ? advanceMode : null,
          actor,
          amountVnd,
          categoryId: txType === 'deposit' ? null : categoryId,
          note,
          receiptUri,
          occurredAt,
          source: editingTransaction?.source ?? 'manual',
        },
        editingTransaction?.id
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } catch (err) {
      Alert.alert('Không thể lưu', err instanceof Error ? err.message : 'Lỗi không xác định.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bgElevated }]}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={12}>
          <Text style={[styles.headerAction, { color: theme.textSecondary }]}>Đóng</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
          {editingTransaction ? 'Chỉnh sửa giao dịch' : 'Thêm giao dịch'}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollBody}
      >
        <View style={[styles.segmentRow, { backgroundColor: theme.bgSubtle }]}>
          {(
            [
              ['fund_expense', 'Chi quỹ', theme.neonGlowExpense],
              ['deposit', 'Nạp quỹ', theme.neonGlowPositive],
              ['advance', 'Ứng trước', theme.neonGlowAmber],
            ] as const
          ).map(([key, label, glowColor]) => {
            const active = txType === key;
            return (
              <Pressable
                key={key}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setTxType(key);
                }}
                style={[
                  styles.segmentBtn,
                  active && {
                    backgroundColor: theme.bgSurface,
                    borderWidth: 1,
                    borderColor: glowColor,
                    shadowColor: glowColor,
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: theme.isDark ? 0.45 : 0.2,
                    shadowRadius: 8,
                    elevation: 4,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? glowColor : theme.textSecondary },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {txType === 'advance' && (
          <View style={styles.advanceBox}>
            {(
              [
                ['reimburse_from_fund', 'Hoàn lại từ quỹ', 'Quỹ sẽ nợ người ứng'],
                ['split_direct', 'Chia riêng 50/50', 'Không trừ vào quỹ chung'],
              ] as const
            ).map(([modeKey, title, subtitle]) => {
              const selected = advanceMode === modeKey;
              return (
                <Pressable
                  key={modeKey}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setAdvanceMode(modeKey);
                  }}
                  style={[
                    styles.advanceOption,
                    {
                      backgroundColor: selected ? theme.amberBg : theme.bgSurface,
                      borderColor: selected ? theme.neonGlowAmber : theme.borderSubtle,
                      shadowColor: selected ? theme.neonGlowAmber : 'transparent',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: selected ? (theme.isDark ? 0.45 : 0.2) : 0,
                      shadowRadius: 8,
                    },
                  ]}
                >
                  <Text style={[styles.advanceTitle, { color: theme.textPrimary }]}>{title}</Text>
                  <Text style={[styles.advanceSub, { color: theme.textSecondary }]}>{subtitle}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <View
          style={[
            styles.amountCard,
            {
              backgroundColor: theme.bgSurface,
              borderColor: neonGlow,
              shadowColor: neonGlow,
              shadowOpacity: theme.isDark ? 0.35 : 0.16,
            },
          ]}
        >
          <TextInput
            keyboardType="number-pad"
            value={amountVnd > 0 ? formatVnd(amountVnd).replace(' ₫', '') : ''}
            onChangeText={(txt) => setAmountVnd(parseVndInput(txt))}
            placeholder="0"
            placeholderTextColor={theme.textMuted}
            style={[styles.amountInput, { color: amountColor }]}
          />
          <Text style={[styles.currencySuffix, { color: amountColor }]}>₫</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {QUICK_CHIPS.map((chip) => {
            const isSelected = amountVnd === chip.value;
            return (
              <Pressable
                key={chip.label}
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setAmountVnd(chip.value);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isSelected ? theme.bgSurface : theme.bgSubtle,
                    borderColor: isSelected ? neonGlow : theme.borderSubtle,
                    shadowColor: isSelected ? neonGlow : 'transparent',
                    shadowOpacity: isSelected ? 0.4 : 0,
                    shadowRadius: 6,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: isSelected ? neonGlow : theme.textPrimary },
                  ]}
                >
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
          <NeonButton
            theme={theme}
            title="+000"
            size="xs"
            variant="violet"
            onPress={() => setAmountVnd((prev) => appendTripleZeroVnd(prev))}
          />
        </ScrollView>

        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Người thực hiện</Text>
        <View style={styles.actorRow}>
          {(['A', 'B'] as const).map((m) => {
            const active = actor === m;
            const label = m === 'A' ? settings.memberAName : settings.memberBName;
            return active ? (
              <NeonButton
                key={m}
                theme={theme}
                title={label}
                size="sm"
                variant="primary"
                onPress={() => setActor(m)}
                style={{ flex: 1 }}
              />
            ) : (
              <Pressable
                key={m}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setActor(m);
                }}
                style={[styles.actorPill, { backgroundColor: theme.bgSubtle }]}
              >
                <Text style={{ color: theme.textPrimary, fontWeight: '600' }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        {txType !== 'deposit' && (
          <>
            <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Danh mục</Text>
            <View style={styles.categoryWrap}>
              {activeCategories.map((cat) => {
                const selected = categoryId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setCategoryId(cat.id);
                    }}
                    style={[
                      styles.catChip,
                      {
                        backgroundColor: selected ? cat.colorHex : theme.bgSubtle,
                        shadowColor: selected ? cat.colorHex : 'transparent',
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: selected ? 0.55 : 0,
                        shadowRadius: 8,
                        elevation: selected ? 4 : 0,
                      },
                    ]}
                  >
                    <CategoryIcon
                      name={cat.icon}
                      size={14}
                      color={selected ? '#FFFFFF' : cat.colorHex}
                    />
                    <Text
                      style={{
                        color: selected ? '#FFFFFF' : theme.textPrimary,
                        fontSize: 13,
                        fontWeight: '600',
                      }}
                    >
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        <Pressable
          onPress={() => setShowDatePicker((prev) => !prev)}
          style={[
            styles.dateRow,
            { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
          ]}
        >
          <Calendar size={16} color={theme.textSecondary} />
          <Text style={{ color: theme.textPrimary, fontSize: 14, marginLeft: 8, fontWeight: '500' }}>
            {formatVnDateTime(occurredAt)}
          </Text>
        </Pressable>

        {showDatePicker && (
          <DateTimePicker
            value={new Date(occurredAt)}
            mode="datetime"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            themeVariant={theme.isDark ? 'dark' : 'light'}
            onChange={(_, selected) => {
              if (Platform.OS !== 'ios') setShowDatePicker(false);
              if (selected) setOccurredAt(selected.toISOString());
            }}
          />
        )}

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Ghi chú (VD: Mua rau, ăn tối...)"
          placeholderTextColor={theme.textMuted}
          style={[
            styles.noteInput,
            {
              backgroundColor: theme.bgSurface,
              color: theme.textPrimary,
              borderColor: theme.borderSubtle,
            },
          ]}
        />

        <View style={styles.receiptRow}>
          <Pressable
            onPress={() => {
              void handlePickReceipt(true);
            }}
            style={[styles.receiptBtn, { backgroundColor: theme.bgSubtle, borderColor: theme.borderSubtle }]}
          >
            <Camera size={18} color={theme.neonGlowPrimary} />
            <Text style={{ color: theme.textPrimary, marginLeft: 6, fontWeight: '600' }}>
              Chụp hóa đơn
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              void handlePickReceipt(false);
            }}
            style={[styles.receiptBtn, { backgroundColor: theme.bgSubtle, borderColor: theme.borderSubtle }]}
          >
            <ImageIcon size={18} color={theme.neonGlowViolet} />
            <Text style={{ color: theme.textPrimary, marginLeft: 6, fontWeight: '600' }}>
              Thư viện ảnh
            </Text>
          </Pressable>
        </View>

        {resolvedThumbUri && (
          <View style={styles.receiptPreviewWrap}>
            <Pressable onPress={() => setZoomReceiptVisible(true)}>
              <Image source={{ uri: resolvedThumbUri }} style={styles.receiptThumb} />
            </Pressable>
            <Pressable onPress={() => setReceiptUri(null)} style={styles.removeReceiptBtn}>
              <X size={16} color="#FFFFFF" />
            </Pressable>
          </View>
        )}
      </ScrollView>

      <NeonButton
        theme={theme}
        title={submitting ? 'Đang lưu...' : 'Xác nhận lưu'}
        size="lg"
        variant={submitVariant}
        disabled={submitting}
        haptic={false}
        onPress={() => {
          void handleSave();
        }}
        style={{ marginTop: 8 }}
      />

      <ReceiptViewerModal
        visible={zoomReceiptVisible}
        receiptUri={receiptUri}
        onClose={() => setZoomReceiptVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  headerAction: { fontSize: 15, fontWeight: '600' },
  scrollBody: { paddingBottom: 20, gap: 12 },
  segmentRow: { flexDirection: 'row', borderRadius: 14, padding: 4, gap: 4 },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  segmentText: { fontSize: 14, fontWeight: '700' },
  advanceBox: { flexDirection: 'row', gap: 10 },
  advanceOption: { flex: 1, padding: 12, borderRadius: 14, borderWidth: 1.5 },
  advanceTitle: { fontSize: 13, fontWeight: '700' },
  advanceSub: { fontSize: 11, marginTop: 3 },
  amountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    borderWidth: 1.5,
    paddingVertical: 14,
    paddingHorizontal: 16,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 12,
    elevation: 4,
  },
  amountInput: {
    fontSize: 34,
    fontWeight: '700',
    textAlign: 'right',
    minWidth: 120,
    fontVariant: ['tabular-nums'],
  },
  currencySuffix: { fontSize: 28, fontWeight: '700', marginLeft: 6 },
  chipRow: { gap: 8, paddingVertical: 4, alignItems: 'center' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
  },
  chipText: { fontSize: 13, fontWeight: '700' },
  sectionLabel: { fontSize: 13, fontWeight: '600', marginTop: 4 },
  actorRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  actorPill: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  noteInput: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  receiptRow: { flexDirection: 'row', gap: 10 },
  receiptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  receiptPreviewWrap: { position: 'relative', alignSelf: 'flex-start' },
  receiptThumb: { width: 96, height: 96, borderRadius: 12 },
  removeReceiptBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#E11D48',
    borderRadius: 999,
    padding: 4,
  },
});
