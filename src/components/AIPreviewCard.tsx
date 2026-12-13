import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, Trash2 } from 'lucide-react-native';
import { AIPreviewDraft, AppSettings, Category } from '@/types/domain';
import { AppThemeTokens } from '@/theme/tokens';
import { formatVnd, parseVndInput } from '@/utils/currency';
import { NeonButton, NeonVariant } from './NeonButton';

interface AIPreviewCardProps {
  draft: AIPreviewDraft;
  theme: AppThemeTokens;
  settings: AppSettings;
  categories: readonly Category[];
  onChange: (updated: AIPreviewDraft) => void;
  onConfirmSave: (draft: AIPreviewDraft) => Promise<void>;
  onDiscard: (draftId: string) => void;
}

export function AIPreviewCard({
  draft,
  theme,
  settings,
  categories,
  onChange,
  onConfirmSave,
  onDiscard,
}: AIPreviewCardProps) {
  if (draft.discarded) return null;

  const isSaved = draft.savedTransactionId !== null;
  const activeCats = categories.filter((c) => !c.isArchived);

  const cycleType = () => {
    if (isSaved) return;
    if (draft.txType === 'fund_expense') {
      onChange({ ...draft, txType: 'advance', advanceMode: 'reimburse_from_fund' });
    } else if (draft.txType === 'advance' && draft.advanceMode === 'reimburse_from_fund') {
      onChange({ ...draft, txType: 'advance', advanceMode: 'split_direct' });
    } else if (draft.txType === 'advance') {
      onChange({ ...draft, txType: 'deposit', advanceMode: null, categoryId: null });
    } else {
      onChange({
        ...draft,
        txType: 'fund_expense',
        advanceMode: null,
        categoryId: activeCats[0]?.id ?? null,
      });
    }
  };

  const typeLabel =
    draft.txType === 'deposit'
      ? 'Nạp quỹ'
      : draft.txType === 'fund_expense'
      ? 'Chi quỹ'
      : draft.advanceMode === 'reimburse_from_fund'
      ? 'Ứng · Hoàn từ quỹ'
      : 'Ứng · Chia riêng 50/50';

  const typeColor =
    draft.txType === 'deposit'
      ? theme.positive
      : draft.txType === 'fund_expense'
      ? theme.expense
      : theme.amber;

  const saveVariant: NeonVariant =
    draft.txType === 'deposit'
      ? 'positive'
      : draft.txType === 'fund_expense'
      ? 'expense'
      : 'amber';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.bgSurface,
          borderColor: isSaved ? theme.positive : theme.borderSubtle,
        },
      ]}
    >
      <View style={styles.topRow}>
        <Pressable
          onPress={cycleType}
          style={[styles.typeBadge, { backgroundColor: theme.bgSubtle }]}
        >
          <Text style={{ color: typeColor, fontSize: 12, fontWeight: '700' }}>{typeLabel}</Text>
        </Pressable>

        <Pressable
          disabled={isSaved}
          onPress={() => onChange({ ...draft, actor: draft.actor === 'A' ? 'B' : 'A' })}
          style={[styles.actorBadge, { backgroundColor: theme.bgSubtle }]}
        >
          <Text style={{ color: theme.textPrimary, fontSize: 12, fontWeight: '600' }}>
            {draft.actor === 'A' ? settings.memberAName : settings.memberBName}
          </Text>
        </Pressable>
      </View>

      <TextInput
        editable={!isSaved}
        keyboardType="number-pad"
        value={formatVnd(draft.amountVnd).replace(' ₫', '')}
        onChangeText={(t) => onChange({ ...draft, amountVnd: parseVndInput(t) })}
        style={[styles.amountInput, { color: typeColor }]}
      />

      {draft.txType !== 'deposit' && (
        <View style={styles.catRow}>
          {activeCats.map((cat) => {
            const active = draft.categoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                disabled={isSaved}
                onPress={() => onChange({ ...draft, categoryId: cat.id })}
                style={[
                  styles.catPill,
                  {
                    backgroundColor: active ? cat.colorHex : theme.bgSubtle,
                    shadowColor: active ? cat.colorHex : 'transparent',
                    shadowOpacity: active ? 0.5 : 0,
                    shadowRadius: 6,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? '#FFFFFF' : theme.textSecondary,
                    fontSize: 11,
                    fontWeight: '600',
                  }}
                >
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <TextInput
        editable={!isSaved}
        value={draft.note}
        onChangeText={(note) => onChange({ ...draft, note })}
        placeholder="Ghi chú..."
        placeholderTextColor={theme.textMuted}
        style={[styles.noteInput, { color: theme.textPrimary, borderColor: theme.borderSubtle }]}
      />

      <View style={styles.actions}>
        {!isSaved ? (
          <>
            <Pressable
              onPress={() => onDiscard(draft.draftId)}
              style={[styles.discardBtn, { backgroundColor: theme.bgSubtle }]}
            >
              <Trash2 size={15} color={theme.textSecondary} />
            </Pressable>
            <NeonButton
              theme={theme}
              title="Xác nhận lưu"
              size="sm"
              variant={saveVariant}
              icon={<Check size={16} color="#FFFFFF" />}
              onPress={() => {
                void onConfirmSave(draft);
              }}
              style={{ flex: 1 }}
            />
          </>
        ) : (
          <View style={[styles.savedBadge, { backgroundColor: theme.positiveBg }]}>
            <Check size={15} color={theme.positive} />
            <Text style={{ color: theme.positive, fontWeight: '700', marginLeft: 6 }}>
              Đã lưu vào sổ
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  typeBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  actorBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  amountInput: { fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  noteInput: { borderBottomWidth: 1, paddingVertical: 6, fontSize: 14 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4, alignItems: 'center' },
  discardBtn: { padding: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  savedBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 12,
  },
});
