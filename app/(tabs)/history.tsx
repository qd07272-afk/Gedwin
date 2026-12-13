import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react-native';
import { useAppStore } from '@/store/useAppStore';
import { resolveTheme } from '@/theme/tokens';
import { AuditAction, Transaction } from '@/types/domain';
import {
  formatPeriodLabel,
  formatVnDayHeader,
  shiftPeriodKey,
  toLocalDateKey,
  toPeriodKey,
} from '@/utils/date';
import { TransactionRow } from '@/components/TransactionRow';
import { AuditDiffCard } from '@/components/AuditDiffCard';
import { NeonButton } from '@/components/NeonButton';

type HistorySubTab = 'transactions' | 'audit';
type TxFilterKey = 'all' | 'fund_expense' | 'deposit' | 'pending_reimburse' | 'split_direct';
type AuditFilterKey = 'all' | 'update' | 'delete' | 'settlement' | 'create';

export default function HistoryScreen() {
  const router = useRouter();
  const systemScheme = useColorScheme();
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const transactions = useAppStore((s) => s.transactions);
  const auditLogs = useAppStore((s) => s.auditLogs);

  const theme = resolveTheme(settings.themeMode, systemScheme);

  const [subTab, setSubTab] = useState<HistorySubTab>('transactions');
  const [searchQuery, setSearchQuery] = useState('');
  const [txFilter, setTxFilter] = useState<TxFilterKey>('all');
  const [periodKey, setPeriodKey] = useState<string>(toPeriodKey(new Date()));
  const [allMonths, setAllMonths] = useState(false);
  const [auditFilter, setAuditFilter] = useState<AuditFilterKey>('all');

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (!allMonths && toPeriodKey(new Date(tx.occurredAt)) !== periodKey) {
        return false;
      }
      if (txFilter === 'fund_expense' && tx.txType !== 'fund_expense') return false;
      if (txFilter === 'deposit' && tx.txType !== 'deposit') return false;
      if (
        txFilter === 'pending_reimburse' &&
        !(
          tx.txType === 'advance' &&
          tx.advanceMode === 'reimburse_from_fund' &&
          tx.settlementStatus === 'pending'
        )
      ) {
        return false;
      }
      if (
        txFilter === 'split_direct' &&
        !(tx.txType === 'advance' && tx.advanceMode === 'split_direct')
      ) {
        return false;
      }
      if (q) {
        const catName = (tx.categoryId ? catMap.get(tx.categoryId)?.name ?? '' : '').toLowerCase();
        const note = tx.note.toLowerCase();
        const amountStr = String(tx.amountVnd);
        if (!catName.includes(q) && !note.includes(q) && !amountStr.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [transactions, searchQuery, txFilter, periodKey, allMonths, catMap]);

  const groupedByDay = useMemo(() => {
    const groups: Array<{ dayKey: string; label: string; items: Transaction[] }> = [];
    const indexByDay = new Map<string, number>();

    for (const tx of filteredTransactions) {
      const dayKey = toLocalDateKey(tx.occurredAt);
      const existingIdx = indexByDay.get(dayKey);
      if (existingIdx !== undefined) {
        groups[existingIdx]?.items.push(tx);
      } else {
        indexByDay.set(dayKey, groups.length);
        groups.push({
          dayKey,
          label: formatVnDayHeader(tx.occurredAt),
          items: [tx],
        });
      }
    }
    return groups;
  }, [filteredTransactions]);

  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((entry) => {
      if (auditFilter === 'all') return true;
      if (auditFilter === 'settlement') {
        return entry.action === 'reimburse' || entry.action === 'settle';
      }
      return entry.action === (auditFilter as AuditAction);
    });
  }, [auditLogs, auditFilter]);

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Lịch sử & Minh bạch</Text>
        <NeonButton
          theme={theme}
          size="xs"
          variant="primary"
          icon={<Plus size={18} color="#FFFFFF" />}
          onPress={() => router.push('/quick-add')}
          accessibilityLabel="Thêm giao dịch"
        />
      </View>

      <View style={styles.padH}>
        <View style={[styles.segmentWrap, { backgroundColor: theme.bgSubtle }]}>
          <Pressable
            onPress={() => setSubTab('transactions')}
            style={[
              styles.segmentBtn,
              subTab === 'transactions' && { backgroundColor: theme.bgSurface },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                { color: subTab === 'transactions' ? theme.textPrimary : theme.textSecondary },
              ]}
            >
              Giao dịch ({filteredTransactions.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSubTab('audit')}
            style={[
              styles.segmentBtn,
              subTab === 'audit' && { backgroundColor: theme.bgSurface },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                { color: subTab === 'audit' ? theme.textPrimary : theme.textSecondary },
              ]}
            >
              Nhật ký hoạt động
            </Text>
          </Pressable>
        </View>
      </View>

      {subTab === 'transactions' ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
            ]}
          >
            <Search size={16} color={theme.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Tìm theo ghi chú, danh mục, số tiền..."
              placeholderTextColor={theme.textMuted}
              style={[styles.searchInput, { color: theme.textPrimary }]}
            />
          </View>

          <View style={styles.monthBar}>
            <View style={styles.monthNav}>
              <Pressable
                disabled={allMonths}
                onPress={() => setPeriodKey((p) => shiftPeriodKey(p, -1))}
                style={[styles.navBtn, { backgroundColor: theme.bgSubtle, opacity: allMonths ? 0.4 : 1 }]}
              >
                <ChevronLeft size={16} color={theme.textPrimary} />
              </Pressable>
              <Text style={[styles.monthText, { color: theme.textPrimary }]}>
                {allMonths ? 'Tất cả thời gian' : formatPeriodLabel(periodKey)}
              </Text>
              <Pressable
                disabled={allMonths}
                onPress={() => setPeriodKey((p) => shiftPeriodKey(p, 1))}
                style={[styles.navBtn, { backgroundColor: theme.bgSubtle, opacity: allMonths ? 0.4 : 1 }]}
              >
                <ChevronRight size={16} color={theme.textPrimary} />
              </Pressable>
            </View>
            <Pressable
              onPress={() => setAllMonths((prev) => !prev)}
              style={[
                styles.allMonthBtn,
                { backgroundColor: allMonths ? theme.brandPrimary : theme.bgSubtle },
              ]}
            >
              <Text style={{ color: allMonths ? '#FFFFFF' : theme.textPrimary, fontSize: 12, fontWeight: '600' }}>
                Tất cả tháng
              </Text>
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {(
              [
                ['all', 'Tất cả'],
                ['fund_expense', 'Chi quỹ'],
                ['deposit', 'Nạp quỹ'],
                ['pending_reimburse', 'Chờ hoàn'],
                ['split_direct', 'Chia riêng'],
              ] as const
            ).map(([key, label]) => {
              const active = txFilter === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setTxFilter(key)}
                  style={[
                    styles.filterPill,
                    active
                      ? {
                          backgroundColor: theme.bgSurface,
                          borderWidth: 1,
                          borderColor: theme.neonGlowPrimary,
                          shadowColor: theme.neonGlowPrimary,
                          shadowOffset: { width: 0, height: 2 },
                          shadowOpacity: theme.isDark ? 0.55 : 0.25,
                          shadowRadius: 8,
                        }
                      : { backgroundColor: theme.bgSubtle },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? theme.neonGlowPrimary : theme.textSecondary,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {groupedByDay.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
              ]}
            >
              <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
                Không có giao dịch nào khớp bộ lọc.
              </Text>
            </View>
          ) : (
            groupedByDay.map((group) => (
              <View key={group.dayKey} style={styles.dayGroup}>
                <Text style={[styles.dayHeader, { color: theme.textSecondary }]}>
                  {group.label}
                </Text>
                <View
                  style={[
                    styles.groupCard,
                    { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                  ]}
                >
                  {group.items.map((tx) => (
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
                  ))}
                </View>
              </View>
            ))
          )}
        </ScrollView>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {(
              [
                ['all', 'Tất cả'],
                ['update', 'Đã sửa'],
                ['delete', 'Đã xóa'],
                ['settlement', 'Hoàn / Thanh toán'],
                ['create', 'Tạo mới'],
              ] as const
            ).map(([key, label]) => {
              const active = auditFilter === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setAuditFilter(key)}
                  style={[
                    styles.filterPill,
                    { backgroundColor: active ? theme.brandPrimary : theme.bgSubtle },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? '#FFFFFF' : theme.textSecondary,
                      fontSize: 12,
                      fontWeight: '600',
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {filteredAuditLogs.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
              ]}
            >
              <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
                Chưa có bản ghi nhật ký hoạt động nào.
              </Text>
            </View>
          ) : (
            filteredAuditLogs.map((entry) => (
              <AuditDiffCard key={entry.id} entry={entry} theme={theme} />
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },
  title: { fontSize: 22, fontWeight: '700' },
  addMini: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  padH: { paddingHorizontal: 16, marginBottom: 10 },
  segmentWrap: { flexDirection: 'row', borderRadius: 14, padding: 4 },
  segmentBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  segmentText: { fontSize: 13, fontWeight: '600' },
  scrollBody: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14 },
  monthBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  monthNav: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  navBtn: { padding: 7, borderRadius: 10 },
  monthText: { fontSize: 14, fontWeight: '700' },
  allMonthBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  filterRow: { gap: 8 },
  filterPill: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999 },
  dayGroup: { gap: 6 },
  dayHeader: { fontSize: 12, fontWeight: '700', marginLeft: 4 },
  groupCard: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  emptyCard: { borderRadius: 18, borderWidth: 1, padding: 24, alignItems: 'center' },
});
