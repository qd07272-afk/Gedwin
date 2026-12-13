import React, { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppStore } from '@/store/useAppStore';
import { resolveTheme } from '@/theme/tokens';
import { TransactionType } from '@/types/domain';
import {
  CreateTransactionInput,
  createTransaction,
  updateTransaction,
} from '@/services/transactionRepository';
import { QuickAddSheet } from '@/components/QuickAddSheet';

export default function QuickAddModalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string; editId?: string }>();
  const systemScheme = useColorScheme();
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const transactions = useAppStore((s) => s.transactions);
  const refreshAll = useAppStore((s) => s.refreshAll);

  const theme = resolveTheme(settings.themeMode, systemScheme);

  const editingTransaction = useMemo(
    () => (params.editId ? transactions.find((t) => t.id === params.editId) ?? null : null),
    [params.editId, transactions]
  );

  const initialType: TransactionType =
    params.type === 'deposit' || params.type === 'advance' ? params.type : 'fund_expense';

  async function handleSubmit(input: CreateTransactionInput, editId?: string) {
    if (editId) {
      await updateTransaction({
        id: editId,
        txType: input.txType,
        advanceMode: input.advanceMode,
        actor: input.actor,
        amountVnd: input.amountVnd,
        categoryId: input.categoryId,
        note: input.note,
        receiptUri: input.receiptUri,
        occurredAt: input.occurredAt,
      });
    } else {
      await createTransaction(input);
    }
    await refreshAll();
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: theme.bgElevated }}>
      <QuickAddSheet
        theme={theme}
        settings={settings}
        categories={categories}
        initialType={initialType}
        editingTransaction={editingTransaction}
        onSubmit={handleSubmit}
        onClose={() => router.back()}
      />
    </SafeAreaView>
  );
}
