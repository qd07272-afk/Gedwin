import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Download, Eye, EyeOff, Plus, Trash2, X } from 'lucide-react-native';
import { useAppStore } from '@/store/useAppStore';
import { resolveTheme } from '@/theme/tokens';
import { Category, ThemeMode } from '@/types/domain';
import {
  createCategory,
  deleteOrArchiveCategory,
  updateCategory,
} from '@/services/categoryRepository';
import {
  getStoredGeminiApiKey,
  saveGeminiApiKey,
  testGeminiConnection,
} from '@/services/geminiParser';
import { shareJsonBackup } from '@/services/exportService';
import { formatVnd, parseVndInput } from '@/utils/currency';
import {
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_ICON_OPTIONS,
  CategoryIcon,
} from '@/components/CategoryIcon';
import { NeonButton } from '@/components/NeonButton';

const THRESHOLD_PRESETS = [
  { label: 'Tắt', value: 0 },
  { label: '300k', value: 300_000 },
  { label: '500k', value: 500_000 },
  { label: '1tr', value: 1_000_000 },
  { label: '2tr', value: 2_000_000 },
];

export default function SettingsScreen() {
  const systemScheme = useColorScheme();
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const transactions = useAppStore((s) => s.transactions);
  const auditLogs = useAppStore((s) => s.auditLogs);
  const closings = useAppStore((s) => s.closings);
  const saveSettings = useAppStore((s) => s.saveSettings);
  const refreshAll = useAppStore((s) => s.refreshAll);

  const theme = resolveTheme(settings.themeMode, systemScheme);

  const [nameA, setNameA] = useState(settings.memberAName);
  const [nameB, setNameB] = useState(settings.memberBName);
  const [thresholdText, setThresholdText] = useState(
    formatVnd(settings.lowBalanceThresholdVnd).replace(' ₫', '')
  );
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);

  const [catModalVisible, setCatModalVisible] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState<string>('utensils');
  const [catColor, setCatColor] = useState<string>('#F97316');

  useEffect(() => {
    setNameA(settings.memberAName);
    setNameB(settings.memberBName);
    setThresholdText(formatVnd(settings.lowBalanceThresholdVnd).replace(' ₫', ''));
  }, [settings]);

  useEffect(() => {
    void getStoredGeminiApiKey().then((k) => {
      if (k) setApiKeyInput(k);
    });
  }, []);

  async function handleSaveMembersAndThreshold() {
    try {
      await saveSettings({
        memberAName: nameA,
        memberBName: nameB,
        lowBalanceThresholdVnd: parseVndInput(thresholdText),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Đã lưu', 'Thông tin thành viên và ngưỡng cảnh báo đã được cập nhật.');
    } catch (err) {
      Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không thể lưu cài đặt.');
    }
  }

  async function handleChangeTheme(mode: ThemeMode) {
    await Haptics.selectionAsync();
    await saveSettings({ themeMode: mode });
  }

  async function handleSaveApiKey() {
    await saveGeminiApiKey(apiKeyInput);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('Đã lưu API Key', 'Khóa Gemini được lưu an toàn trong iOS Keychain.');
  }

  async function handleTestApiKey() {
    setTestingKey(true);
    try {
      const { resolvedModel } = await testGeminiConnection(apiKeyInput, settings.aiModel);
      await saveGeminiApiKey(apiKeyInput);
      await saveSettings({ aiModel: resolvedModel });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Kết nối thành công',
        `Gemini API Key hoạt động bình thường.\nModel sử dụng: ${resolvedModel}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối.';
      if (msg.startsWith('SERVICE_UNAVAILABLE:')) {
        await saveGeminiApiKey(apiKeyInput);
        Alert.alert(
          'Key hợp lệ — Máy chủ Gemini quá tải (503)',
          msg.replace('SERVICE_UNAVAILABLE: ', '')
        );
      } else {
        Alert.alert('Kiểm tra thất bại', msg);
      }
    } finally {
      setTestingKey(false);
    }
  }

  function openNewCategoryModal() {
    setEditingCat(null);
    setCatName('');
    setCatIcon('utensils');
    setCatColor('#F97316');
    setCatModalVisible(true);
  }

  function openEditCategoryModal(cat: Category) {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatIcon(cat.icon);
    setCatColor(cat.colorHex);
    setCatModalVisible(true);
  }

  async function handleSaveCategory() {
    try {
      if (editingCat) {
        await updateCategory(editingCat.id, { name: catName, icon: catIcon, colorHex: catColor });
      } else {
        await createCategory({ name: catName, icon: catIcon, colorHex: catColor });
      }
      await refreshAll();
      setCatModalVisible(false);
    } catch (err) {
      Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không thể lưu danh mục.');
    }
  }

  function confirmDeleteCategory(cat: Category) {
    Alert.alert(
      `Xóa danh mục "${cat.name}"?`,
      'Nếu danh mục đã có giao dịch trước đây, hệ thống sẽ ẩn khỏi danh sách mới để bảo toàn lịch sử.',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: () => {
            void deleteOrArchiveCategory(cat.id)
              .then(() => refreshAll())
              .catch((e) =>
                Alert.alert('Không thể xóa', e instanceof Error ? e.message : 'Lỗi không xác định.')
              );
          },
        },
      ]
    );
  }

  const activeCategories = categories.filter((c) => !c.isArchived);

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bgCanvas }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
        <Text style={[styles.screenTitle, { color: theme.textPrimary }]}>Cài đặt</Text>

        {/* Tên 2 thành viên & Ngưỡng cảnh báo */}
        <View style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Thành viên & Cảnh báo số dư
          </Text>

          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Tên / Biệt danh Người A</Text>
          <TextInput
            value={nameA}
            onChangeText={setNameA}
            style={[styles.input, { backgroundColor: theme.bgSubtle, color: theme.textPrimary }]}
          />

          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Tên / Biệt danh Người B</Text>
          <TextInput
            value={nameB}
            onChangeText={setNameB}
            style={[styles.input, { backgroundColor: theme.bgSubtle, color: theme.textPrimary }]}
          />

          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
            Ngưỡng cảnh báo quỹ thấp (VNĐ)
          </Text>
          <TextInput
            keyboardType="number-pad"
            value={thresholdText}
            onChangeText={(txt) => {
              const val = parseVndInput(txt);
              setThresholdText(val > 0 ? formatVnd(val).replace(' ₫', '') : '0');
            }}
            style={[styles.input, { backgroundColor: theme.bgSubtle, color: theme.textPrimary }]}
          />

          <View style={styles.presetRow}>
            {THRESHOLD_PRESETS.map((p) => (
              <Pressable
                key={p.label}
                onPress={() =>
                  setThresholdText(p.value > 0 ? formatVnd(p.value).replace(' ₫', '') : '0')
                }
                style={[styles.presetChip, { backgroundColor: theme.bgSubtle }]}
              >
                <Text style={{ color: theme.textPrimary, fontSize: 12, fontWeight: '600' }}>
                  {p.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <NeonButton
            theme={theme}
            title="Lưu thông tin"
            size="md"
            variant="primary"
            onPress={() => {
              void handleSaveMembersAndThreshold();
            }}
            style={{ marginTop: 4 }}
          />
        </View>

        {/* Giao diện Sáng / Tối */}
        <View style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Giao diện hiển thị</Text>
          <View style={[styles.segmentWrap, { backgroundColor: theme.bgSubtle }]}>
            {(
              [
                ['system', 'Hệ thống'],
                ['light', 'Sáng'],
                ['dark', 'Tối'],
              ] as const
            ).map(([mode, label]) => {
              const active = settings.themeMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => {
                    void handleChangeTheme(mode);
                  }}
                  style={[styles.segmentBtn, active && { backgroundColor: theme.bgSurface }]}
                >
                  <Text
                    style={{
                      color: active ? theme.textPrimary : theme.textSecondary,
                      fontWeight: '600',
                      fontSize: 13,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Gemini API Key */}
        <View style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Trợ lý Chat AI (Gemini API Key)
          </Text>
          <Text style={{ color: theme.textSecondary, fontSize: 12, lineHeight: 17 }}>
            Tạo khóa miễn phí tại aistudio.google.com và dán vào đây. Model hiện tại:{' '}
            <Text style={{ fontWeight: '700', color: theme.textPrimary }}>{settings.aiModel}</Text>
          </Text>

          <View style={[styles.keyRow, { backgroundColor: theme.bgSubtle }]}>
            <TextInput
              value={apiKeyInput}
              onChangeText={setApiKeyInput}
              secureTextEntry={!showKey}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="AQ.... hoặc AIza..."
              placeholderTextColor={theme.textMuted}
              style={[styles.keyInput, { color: theme.textPrimary }]}
            />
            <Pressable onPress={() => setShowKey((prev) => !prev)} hitSlop={8}>
              {showKey ? (
                <EyeOff size={18} color={theme.textSecondary} />
              ) : (
                <Eye size={18} color={theme.textSecondary} />
              )}
            </Pressable>
          </View>

          <View style={styles.keyActions}>
            <NeonButton
              theme={theme}
              title="Lưu Key"
              size="sm"
              variant="primary"
              onPress={() => {
                void handleSaveApiKey();
              }}
              style={{ flex: 1 }}
            />
            <NeonButton
              theme={theme}
              title={testingKey ? 'Đang kiểm tra...' : 'Kiểm tra'}
              size="sm"
              variant="positive"
              disabled={testingKey}
              onPress={() => {
                void handleTestApiKey();
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>

        {/* Quản lý danh mục chi tiêu */}
        <View style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <View style={styles.catHead}>
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              Danh mục chi tiêu ({activeCategories.length})
            </Text>
            <NeonButton
              theme={theme}
              title="Thêm"
              size="xs"
              variant="violet"
              icon={<Plus size={14} color="#FFFFFF" />}
              onPress={openNewCategoryModal}
            />
          </View>

          {activeCategories.map((cat) => (
            <View
              key={cat.id}
              style={[styles.catRow, { borderBottomColor: theme.borderSubtle }]}
            >
              <Pressable
                onPress={() => openEditCategoryModal(cat)}
                style={styles.catMain}
              >
                <View style={[styles.catIconBox, { backgroundColor: cat.colorHex }]}>
                  <CategoryIcon name={cat.icon} size={15} color="#FFFFFF" />
                </View>
                <Text style={{ color: theme.textPrimary, fontSize: 14, fontWeight: '600' }}>
                  {cat.name}
                </Text>
              </Pressable>
              <Pressable onPress={() => confirmDeleteCategory(cat)} hitSlop={8}>
                <Trash2 size={16} color={theme.expense} />
              </Pressable>
            </View>
          ))}
        </View>

        {/* Sao lưu JSON cục bộ */}
        <Pressable
          onPress={() => {
            void shareJsonBackup({ settings, categories, transactions, auditLogs, closings });
          }}
          style={[styles.backupBtn, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}
        >
          <Download size={17} color={theme.brandPrimary} />
          <Text style={{ color: theme.brandPrimary, fontSize: 14, fontWeight: '700' }}>
            Sao lưu toàn bộ dữ liệu (JSON)
          </Text>
        </Pressable>
      </ScrollView>

      {/* Modal thêm / sửa danh mục */}
      <Modal
        visible={catModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCatModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.bgElevated }]}>
            <View style={styles.modalHead}>
              <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                {editingCat ? 'Sửa danh mục' : 'Thêm danh mục mới'}
              </Text>
              <Pressable onPress={() => setCatModalVisible(false)}>
                <X size={20} color={theme.textSecondary} />
              </Pressable>
            </View>

            <TextInput
              value={catName}
              onChangeText={setCatName}
              placeholder="Tên danh mục (VD: Cà phê, Thuê nhà...)"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { backgroundColor: theme.bgSubtle, color: theme.textPrimary }]}
            />

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Chọn màu sắc</Text>
            <View style={styles.colorGrid}>
              {CATEGORY_COLOR_OPTIONS.map((hex) => (
                <Pressable
                  key={hex}
                  onPress={() => setCatColor(hex)}
                  style={[
                    styles.colorDot,
                    {
                      backgroundColor: hex,
                      borderWidth: catColor === hex ? 3 : 0,
                      borderColor: theme.textPrimary,
                    },
                  ]}
                />
              ))}
            </View>

            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Chọn biểu tượng</Text>
            <View style={styles.iconGrid}>
              {CATEGORY_ICON_OPTIONS.map((opt) => {
                const selected = catIcon === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setCatIcon(opt.key)}
                    style={[
                      styles.iconOpt,
                      {
                        backgroundColor: selected ? catColor : theme.bgSubtle,
                      },
                    ]}
                  >
                    <CategoryIcon
                      name={opt.key}
                      size={18}
                      color={selected ? '#FFFFFF' : theme.textPrimary}
                    />
                  </Pressable>
                );
              })}
            </View>

            <NeonButton
              theme={theme}
              title="Lưu danh mục"
              size="md"
              variant="violet"
              onPress={() => {
                void handleSaveCategory();
              }}
              style={{ marginTop: 8 }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollBody: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 36, gap: 14 },
  screenTitle: { fontSize: 24, fontWeight: '700' },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  input: { borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, fontSize: 14 },
  presetRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  presetChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  primaryBtn: { paddingVertical: 13, borderRadius: 14, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  segmentWrap: { flexDirection: 'row', borderRadius: 14, padding: 4 },
  segmentBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  keyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 8,
  },
  keyInput: { flex: 1, fontSize: 14 },
  keyActions: { flexDirection: 'row', gap: 10 },
  halfBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  catHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addCatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  catMain: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  catIconBox: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  backupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 34, gap: 12 },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  colorDot: { width: 32, height: 32, borderRadius: 16 },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconOpt: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
