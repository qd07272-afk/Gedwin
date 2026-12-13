import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { KeyRound, RefreshCw, Send, Sparkles } from 'lucide-react-native';
import { useAppStore } from '@/store/useAppStore';
import { resolveTheme } from '@/theme/tokens';
import { AIPreviewDraft } from '@/types/domain';
import {
  getStoredGeminiApiKey,
  parseMessageWithGemini,
} from '@/services/geminiParser';
import { createTransaction } from '@/services/transactionRepository';
import { AIPreviewCard } from '@/components/AIPreviewCard';
import { NeonButton } from '@/components/NeonButton';

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  drafts?: AIPreviewDraft[];
  retryPrompt?: string;
}

const SAMPLE_PROMPTS = [
  'mua rau 35k, ăn tối 120k, A ứng trước hoàn từ quỹ',
  'B nạp quỹ 1 triệu',
  'tiền điện 480k A trả chia riêng, cafe sáng 65k chi quỹ',
];

export default function AiChatScreen() {
  const router = useRouter();
  const systemScheme = useColorScheme();
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const refreshAll = useAppStore((s) => s.refreshAll);
  const saveSettings = useAppStore((s) => s.saveSettings);

  const theme = resolveTheme(settings.themeMode, systemScheme);

  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getStoredGeminiApiKey().then((k) => {
        if (active) setHasKey(Boolean(k));
      });
      return () => {
        active = false;
      };
    }, [])
  );

  async function handleSend(textOverride?: string) {
    const prompt = (textOverride ?? inputText).trim();
    if (!prompt || loading) return;

    const userMsg: ChatMessageItem = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: prompt,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInputText('');
    setLoading(true);

    try {
      const res = await parseMessageWithGemini({
        message: prompt,
        memberAName: settings.memberAName,
        memberBName: settings.memberBName,
        categories,
        model: settings.aiModel,
        onResolvedModel: (nextModel) => {
          void saveSettings({ aiModel: nextModel });
        },
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text:
            res.items.length > 0
              ? res.assistantReply
              : 'Không tìm thấy số tiền hợp lệ trong câu trên. Hãy ghi rõ số tiền (VD: 35k, 120.000).',
          drafts: res.items,
        },
      ]);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      let readable = 'Không thể phân tích tin nhắn. Kiểm tra mạng và thử lại.';
      if (code === 'MISSING_API_KEY') {
        setHasKey(false);
        readable = 'Chưa có Gemini API Key. Vui lòng thêm trong Cài đặt.';
      } else if (code.startsWith('INVALID_API_KEY')) {
        readable = 'Gemini API Key không hợp lệ hoặc bị từ chối. Kiểm tra lại trong Cài đặt.';
      } else if (code === 'RATE_LIMITED') {
        readable = 'Đã chạm giới hạn lượt gọi miễn phí/phút. Vui lòng đợi vài giây rồi thử lại.';
      } else if (code.startsWith('SERVICE_UNAVAILABLE')) {
        readable = 'Máy chủ Gemini đang quá tải tạm thời (HTTP 503). Đã thử đổi model dự phòng nhưng chưa phản hồi, hãy bấm Thử lại sau vài giây.';
      } else if (code.startsWith('GEMINI_HTTP_')) {
        readable = `Lỗi máy chủ Gemini (${code}). Bấm Thử lại hoặc kiểm tra ở tab Cài đặt.`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'error',
          text: readable,
          retryPrompt: prompt,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function updateDraftInMessage(msgId: string, updated: AIPreviewDraft) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.drafts
          ? { ...m, drafts: m.drafts.map((d) => (d.draftId === updated.draftId ? updated : d)) }
          : m
      )
    );
  }

  function discardDraftInMessage(msgId: string, draftId: string) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.drafts
          ? { ...m, drafts: m.drafts.map((d) => (d.draftId === draftId ? { ...d, discarded: true } : d)) }
          : m
      )
    );
  }

  async function saveSingleDraft(msgId: string, draft: AIPreviewDraft) {
    if (draft.amountVnd <= 0) {
      Alert.alert('Số tiền không hợp lệ', 'Vui lòng nhập số tiền lớn hơn 0.');
      return;
    }
    const created = await createTransaction({
      txType: draft.txType,
      advanceMode: draft.txType === 'advance' ? draft.advanceMode : null,
      actor: draft.actor,
      amountVnd: draft.amountVnd,
      categoryId: draft.txType === 'deposit' ? null : draft.categoryId,
      note: draft.note,
      receiptUri: null,
      occurredAt: draft.occurredAt,
      source: 'ai_chat',
    });
    updateDraftInMessage(msgId, { ...draft, savedTransactionId: created.id });
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await refreshAll();
  }

  async function saveAllPendingInMessage(msgId: string, drafts: readonly AIPreviewDraft[]) {
    const unsaved = drafts.filter((d) => !d.discarded && d.savedTransactionId === null && d.amountVnd > 0);
    for (const d of unsaved) {
      await saveSingleDraft(msgId, d);
    }
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.header}>
        <Sparkles size={20} color={theme.brandPrimary} />
        <Text style={[styles.title, { color: theme.textPrimary }]}>Chat AI điền nhanh</Text>
      </View>

      {hasKey === false ? (
        <View style={styles.setupWrap}>
          <View
            style={[
              styles.setupCard,
              { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
            ]}
          >
            <View style={[styles.keyBadge, { backgroundColor: theme.bgSubtle }]}>
              <KeyRound size={26} color={theme.brandPrimary} />
            </View>
            <Text style={[styles.setupTitle, { color: theme.textPrimary }]}>
              Kết nối Gemini AI miễn phí
            </Text>
            <Text style={[styles.setupDesc, { color: theme.textSecondary }]}>
              1. Tạo API Key miễn phí tại Google AI Studio (aistudio.google.com).{'\n'}
              2. Dán khóa vào mục Cài đặt của ứng dụng (lưu bảo mật trong iOS Keychain).{'\n'}
              3. Nhắn tin tự nhiên để AI tạo thẻ giao dịch xem trước và lưu 1 chạm.
            </Text>
            <NeonButton
              theme={theme}
              title="Mở Cài đặt nhập API Key"
              size="md"
              variant="primary"
              onPress={() => router.push('/(tabs)/settings')}
              style={{ width: '100%' }}
            />
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={10}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.chatScroll}
          >
            {messages.length === 0 && (
              <View style={styles.suggestionsWrap}>
                <Text style={[styles.suggestHeader, { color: theme.textSecondary }]}>
                  Thử nhắn nhanh nhiều khoản cùng lúc:
                </Text>
                {SAMPLE_PROMPTS.map((sample) => (
                  <Pressable
                    key={sample}
                    onPress={() => {
                      void handleSend(sample);
                    }}
                    style={[
                      styles.suggestChip,
                      { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                    ]}
                  >
                    <Text style={{ color: theme.textPrimary, fontSize: 13 }}>{sample}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <View
                    key={msg.id}
                    style={[styles.userBubble, { backgroundColor: theme.brandPrimary }]}
                  >
                    <Text style={styles.userBubbleText}>{msg.text}</Text>
                  </View>
                );
              }

              if (msg.role === 'error') {
                return (
                  <View
                    key={msg.id}
                    style={[
                      styles.errorBubble,
                      { backgroundColor: theme.amberBg, borderColor: theme.amber },
                    ]}
                  >
                    <Text style={{ color: theme.textPrimary, fontSize: 13 }}>{msg.text}</Text>
                    {msg.retryPrompt && (
                      <Pressable
                        onPress={() => {
                          void handleSend(msg.retryPrompt);
                        }}
                        style={[styles.retryBtn, { backgroundColor: theme.amber }]}
                      >
                        <RefreshCw size={13} color="#FFFFFF" />
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                          Thử lại
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              }

              const unsavedCount =
                msg.drafts?.filter((d) => !d.discarded && d.savedTransactionId === null).length ??
                0;

              return (
                <View key={msg.id} style={styles.assistantWrap}>
                  <View
                    style={[
                      styles.assistantBubble,
                      { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
                    ]}
                  >
                    <Text style={{ color: theme.textPrimary, fontSize: 13, lineHeight: 19 }}>
                      {msg.text}
                    </Text>
                  </View>

                  {msg.drafts?.map((draft) => (
                    <AIPreviewCard
                      key={draft.draftId}
                      draft={draft}
                      theme={theme}
                      settings={settings}
                      categories={categories}
                      onChange={(updated) => updateDraftInMessage(msg.id, updated)}
                      onConfirmSave={(d) => saveSingleDraft(msg.id, d)}
                      onDiscard={(id) => discardDraftInMessage(msg.id, id)}
                    />
                  ))}

                  {unsavedCount >= 2 && msg.drafts && (
                    <NeonButton
                      theme={theme}
                      title={`Lưu tất cả (${unsavedCount} khoản)`}
                      size="md"
                      variant="positive"
                      onPress={() => {
                        void saveAllPendingInMessage(msg.id, msg.drafts ?? []);
                      }}
                    />
                  )}
                </View>
              );
            })}

            {loading && (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={theme.brandPrimary} />
                <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
                  AI đang phân tích giao dịch...
                </Text>
              </View>
            )}
          </ScrollView>

          <View
            style={[
              styles.inputBar,
              { backgroundColor: theme.bgSurface, borderTopColor: theme.borderSubtle },
            ]}
          >
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              multiline
              placeholder="VD: mua rau 35k, ăn tối 120k, A ứng hoàn từ quỹ..."
              placeholderTextColor={theme.textMuted}
              style={[
                styles.chatInput,
                { backgroundColor: theme.bgSubtle, color: theme.textPrimary },
              ]}
            />
            <NeonButton
              theme={theme}
              circleSize={44}
              variant="violet"
              disabled={loading || !inputText.trim()}
              icon={<Send size={18} color="#FFFFFF" />}
              onPress={() => {
                void handleSend();
              }}
              accessibilityLabel="Gửi tin nhắn AI"
            />
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  title: { fontSize: 22, fontWeight: '700' },
  setupWrap: { flex: 1, justifyContent: 'center', padding: 16 },
  setupCard: { borderRadius: 22, borderWidth: 1, padding: 20, gap: 14, alignItems: 'center' },
  keyBadge: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  setupTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  setupDesc: { fontSize: 14, lineHeight: 21 },
  setupBtn: { width: '100%', paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  setupBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  chatScroll: { paddingHorizontal: 16, paddingBottom: 20, gap: 12 },
  suggestionsWrap: { gap: 8, marginTop: 8 },
  suggestHeader: { fontSize: 13, fontWeight: '600' },
  suggestChip: { borderRadius: 14, borderWidth: 1, padding: 12 },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  userBubbleText: { color: '#FFFFFF', fontSize: 14, lineHeight: 20 },
  errorBubble: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 8, alignSelf: 'flex-start' },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  assistantWrap: { gap: 10 },
  assistantBubble: {
    alignSelf: 'flex-start',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  saveAllBtn: { paddingVertical: 13, borderRadius: 14, alignItems: 'center' },
  saveAllText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  chatInput: {
    flex: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxHeight: 100,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
