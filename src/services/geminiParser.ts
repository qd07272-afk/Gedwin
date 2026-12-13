import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import {
  AIPreviewDraft,
  AdvanceMode,
  Category,
  MemberId,
  TransactionType,
} from '@/types/domain';

const API_KEY_STORAGE_KEY = 'gemini_api_key';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export async function getStoredGeminiApiKey(): Promise<string | null> {
  const key = await SecureStore.getItemAsync(API_KEY_STORAGE_KEY);
  return key && key.trim().length > 0 ? key.trim() : null;
}

export async function saveGeminiApiKey(apiKey: string): Promise<void> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    await SecureStore.deleteItemAsync(API_KEY_STORAGE_KEY);
    return;
  }
  await SecureStore.setItemAsync(API_KEY_STORAGE_KEY, cleaned, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED,
  });
}

interface GeminiRawItem {
  tx_type?: string;
  advance_mode?: string | null;
  actor?: string;
  amount_vnd?: number;
  category_name?: string | null;
  note?: string;
  day_offset?: number;
  confidence?: number;
}

export interface GeminiParseResult {
  items: AIPreviewDraft[];
  assistantReply: string;
}

interface GeminiModelListItem {
  name?: string;
  supportedGenerationMethods?: string[];
}

async function readGeminiErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return body.error?.message?.trim() || `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}

/** Lấy danh sách model hỗ trợ generateContent mà API Key hiện tại được phép gọi */
export async function listAvailableGeminiModels(apiKey: string): Promise<string[]> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    throw new Error('MISSING_API_KEY');
  }

  const response = await fetch(`${GEMINI_API_BASE}/models?pageSize=100`, {
    method: 'GET',
    headers: {
      'x-goog-api-key': cleaned,
    },
  });

  if (!response.ok) {
    const detail = await readGeminiErrorMessage(response);
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new Error(`INVALID_API_KEY: ${detail}`);
    }
    if (response.status === 429) {
      throw new Error('RATE_LIMITED');
    }
    throw new Error(`GEMINI_HTTP_${response.status}: ${detail}`);
  }

  const data = (await response.json()) as { models?: GeminiModelListItem[] };
  const models = (data.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => String(m.name ?? '').replace(/^models\//, ''))
    .filter(Boolean);

  return models;
}

function scoreFlashCandidate(modelId: string): number {
  const lower = modelId.toLowerCase();
  if (
    lower.includes('tts') ||
    lower.includes('image') ||
    lower.includes('audio') ||
    lower.includes('live') ||
    lower.includes('robotics') ||
    lower.includes('computer-use') ||
    lower.includes('embedding')
  ) {
    return -1000;
  }
  if (lower === 'gemini-flash-latest') return 9000;
  if (lower === 'gemini-flash-lite-latest') return 8500;

  let score = 0;
  if (lower.includes('gemini')) score += 1000;
  if (lower.includes('flash')) score += 500;

  const verMatch = lower.match(/gemini-(\d+)(?:\.(\d+))?/);
  if (verMatch) {
    const major = Number.parseInt(verMatch[1] ?? '0', 10);
    const minor = Number.parseInt(verMatch[2] ?? '0', 10);
    score += major * 100 + minor * 10;
  }

  if (!lower.includes('lite')) score += 20;
  if (!lower.includes('preview') && !lower.includes('exp')) score += 15;
  return score;
}

/** Chọn tất cả model text/chat khả dụng được sắp xếp ưu tiên từ cao xuống thấp */
export function rankTextModelCandidates(
  availableModels: readonly string[],
  preferredModel?: string
): string[] {
  const ranked = [...availableModels]
    .map((id) => ({ id, score: scoreFlashCandidate(id) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.id);

  if (preferredModel && availableModels.includes(preferredModel)) {
    return [preferredModel, ...ranked.filter((id) => id !== preferredModel)];
  }
  return ranked.length > 0 ? ranked : [...availableModels];
}

/** Chọn model Flash khả dụng tốt nhất từ danh sách trả về bởi Google */
export function pickBestFlashModel(
  availableModels: readonly string[],
  preferredModel?: string
): string {
  const ranked = rankTextModelCandidates(availableModels, preferredModel);
  const best = ranked[0];
  if (!best) {
    throw new Error('NO_AVAILABLE_MODEL');
  }
  return best;
}

export function buildGeminiSystemInstruction(
  memberAName: string,
  memberBName: string,
  categories: readonly Category[]
): string {
  const activeCatNames = categories.filter((c) => !c.isArchived).map((c) => c.name);
  return [
    'Bạn là trợ lý phân tích giao dịch tài chính tiếng Việt cho ứng dụng quản lý quỹ 2 người.',
    `Thành viên A tên "${memberAName}" (actor="A"). Thành viên B tên "${memberBName}" (actor="B").`,
    `Danh mục hiện có: ${activeCatNames.join(', ')}.`,
    'Quy tắc bóc tách từng khoản trong tin nhắn thành mảng JSON `items`:',
    '1. `tx_type`: "deposit" (nạp quỹ), "fund_expense" (chi trực tiếp từ quỹ chung), hoặc "advance" (ứng tiền túi). Nếu người dùng chỉ nói tên món + giá mà không nói ứng/nạp thì mặc định "fund_expense".',
    '2. `advance_mode`: chỉ đặt "reimburse_from_fund" (hoàn từ quỹ) hoặc "split_direct" (chia riêng/chia đôi 50-50) khi `tx_type`="advance"; ngược lại null. Nếu nói "ứng trước" mà không nói rõ cách trả thì mặc định "reimburse_from_fund".',
    '3. `actor`: "A" hoặc "B" dựa trên tên hoặc ký hiệu A/B trong câu; mặc định "A" nếu không nêu.',
    '4. `amount_vnd`: số nguyên VNĐ dương (ví dụ: 35k -> 35000, 1 triệu / 1tr -> 1000000, 1tr2 -> 1200000).',
    '5. `category_name`: chọn tên khớp nhất từ danh mục hiện có (hoặc null nếu là deposit).',
    '6. `note`: mô tả ngắn gọn tự nhiên (VD "Mua rau", "Ăn tối").',
    '7. `day_offset`: 0 là hôm nay, -1 là hôm qua, -2 là hôm kia.',
    '8. `confidence`: số thực 0..1.',
    'Luôn trả về JSON thuần đúng schema: {"assistant_reply": string, "items": [...]}.',
  ].join('\n');
}

export function normalizeGeminiPayload(
  rawJsonText: string,
  categories: readonly Category[],
  now = new Date()
): GeminiParseResult {
  const cleaned = rawJsonText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as {
    assistant_reply?: string;
    items?: GeminiRawItem[];
  };

  if (!Array.isArray(parsed.items)) {
    throw new Error('Phản hồi AI không chứa danh sách giao dịch hợp lệ.');
  }

  const activeCats = categories.filter((c) => !c.isArchived);
  const fallbackCat = activeCats.find((c) => c.id === 'cat_other') ?? activeCats[0] ?? null;

  const items: AIPreviewDraft[] = [];
  for (const raw of parsed.items) {
    const amount = Math.round(Number(raw.amount_vnd ?? 0));
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const txType: TransactionType =
      raw.tx_type === 'deposit' || raw.tx_type === 'advance' ? raw.tx_type : 'fund_expense';

    let advanceMode: AdvanceMode | null = null;
    if (txType === 'advance') {
      advanceMode = raw.advance_mode === 'split_direct' ? 'split_direct' : 'reimburse_from_fund';
    }

    const actor: MemberId = raw.actor === 'B' ? 'B' : 'A';
    const matchedCat =
      txType === 'deposit'
        ? null
        : activeCats.find(
            (c) => c.name.trim().toLowerCase() === String(raw.category_name ?? '').trim().toLowerCase()
          ) ?? fallbackCat;

    const offsetDays = Number.isInteger(raw.day_offset) ? Number(raw.day_offset) : 0;
    const occurredDate = new Date(now);
    occurredDate.setDate(occurredDate.getDate() + offsetDays);

    items.push({
      draftId: Crypto.randomUUID(),
      txType,
      advanceMode,
      actor,
      amountVnd: amount,
      categoryId: matchedCat?.id ?? null,
      suggestedCategoryName: matchedCat?.name ?? null,
      note: String(raw.note ?? '').trim(),
      occurredAt: occurredDate.toISOString(),
      confidence: Math.min(1, Math.max(0, Number(raw.confidence ?? 0.9))),
      savedTransactionId: null,
      discarded: false,
    });
  }

  return {
    assistantReply:
      typeof parsed.assistant_reply === 'string' && parsed.assistant_reply.trim()
        ? parsed.assistant_reply.trim()
        : `Đã nhận diện ${items.length} giao dịch. Kiểm tra và bấm Xác nhận lưu.`,
    items,
  };
}

async function sleepMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGenerateContent(
  apiKey: string,
  model: string,
  body: Record<string, unknown>
): Promise<Response> {
  const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent`;
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(body),
  });
}

async function generateWithFailover(params: {
  apiKey: string;
  body: Record<string, unknown>;
  preferredModel: string;
  preloadedModels?: string[];
  onResolvedModel?: (model: string) => void;
}): Promise<{ response: Response; resolvedModel: string }> {
  const { apiKey, body, preferredModel, preloadedModels, onResolvedModel } = params;

  // Nếu đã có danh sách model, ưu tiên thử preferredModel trước rồi failover qua các model khác
  let candidates: string[] = preloadedModels
    ? rankTextModelCandidates(preloadedModels, preferredModel).slice(0, 5)
    : [preferredModel];

  let lastResponse: Response | null = null;
  let usedModel = preferredModel;
  let fetchedModels = Boolean(preloadedModels);

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    if (!model) continue;
    usedModel = model;

    let res = await callGenerateContent(apiKey, model, body);

    // Retry ngắn 1 lần nếu cùng model gặp lỗi tạm thời 503/500
    if (res.status === 503 || res.status === 500) {
      await sleepMs(600);
      res = await callGenerateContent(apiKey, model, body);
    }

    if (res.ok) {
      if (model !== preferredModel) {
        onResolvedModel?.(model);
      }
      return { response: res, resolvedModel: model };
    }

    lastResponse = res;

    // Dừng ngay nếu lỗi xác thực hoặc vượt hạn mức
    if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 429) {
      return { response: res, resolvedModel: model };
    }

    // Nếu 404 hoặc vẫn 503/500 sau retry và chưa tải danh sách model -> tải danh sách để failover
    if ((res.status === 404 || res.status === 503 || res.status === 500) && !fetchedModels) {
      fetchedModels = true;
      const available = await listAvailableGeminiModels(apiKey);
      const nextCandidates = rankTextModelCandidates(available, preferredModel)
        .filter((m) => m !== model)
        .slice(0, 4);
      candidates = [...candidates, ...nextCandidates];
    }
  }

  return {
    response: lastResponse ?? (await callGenerateContent(apiKey, usedModel, body)),
    resolvedModel: usedModel,
  };
}

export async function parseMessageWithGemini(params: {
  message: string;
  memberAName: string;
  memberBName: string;
  categories: readonly Category[];
  model?: string;
  onResolvedModel?: (model: string) => void;
}): Promise<GeminiParseResult> {
  const apiKey = await getStoredGeminiApiKey();
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }

  const requestBody = {
    systemInstruction: {
      parts: [
        {
          text: buildGeminiSystemInstruction(
            params.memberAName,
            params.memberBName,
            params.categories
          ),
        },
      ],
    },
    contents: [{ role: 'user', parts: [{ text: params.message }] }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
    },
  };

  const { response } = await generateWithFailover({
    apiKey,
    body: requestBody,
    preferredModel: params.model || 'gemini-flash-latest',
    onResolvedModel: params.onResolvedModel,
  });

  if (!response.ok) {
    const detail = await readGeminiErrorMessage(response);
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new Error(`INVALID_API_KEY: ${detail}`);
    }
    if (response.status === 429) {
      throw new Error('RATE_LIMITED');
    }
    if (response.status === 503) {
      throw new Error(`SERVICE_UNAVAILABLE: ${detail}`);
    }
    throw new Error(`GEMINI_HTTP_${response.status}: ${detail}`);
  }

  const json = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('EMPTY_AI_RESPONSE');
  }

  return normalizeGeminiPayload(text, params.categories);
}

export async function testGeminiConnection(
  apiKey: string,
  preferredModel = 'gemini-flash-latest'
): Promise<{ resolvedModel: string; availableModels: string[] }> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    throw new Error('Vui lòng nhập Gemini API Key trước khi kiểm tra.');
  }

  const availableModels = await listAvailableGeminiModels(cleaned);
  if (availableModels.length === 0) {
    throw new Error('API Key hợp lệ nhưng không có model generateContent khả dụng.');
  }

  const { response, resolvedModel } = await generateWithFailover({
    apiKey: cleaned,
    preferredModel,
    preloadedModels: availableModels,
    body: {
      contents: [{ role: 'user', parts: [{ text: 'Reply with {"ok":true}' }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
      },
    },
  });

  if (response.ok) {
    return { resolvedModel, availableModels };
  }

  const detail = await readGeminiErrorMessage(response);
  if (response.status === 400 || response.status === 401 || response.status === 403) {
    throw new Error(`API Key không hợp lệ hoặc bị từ chối: ${detail}`);
  }
  if (response.status === 429) {
    throw new Error('Key hợp lệ nhưng đang chạm giới hạn lượt gọi miễn phí/phút.');
  }
  if (response.status === 503) {
    throw new Error(
      `SERVICE_UNAVAILABLE: API Key hợp lệ (đã xác thực ${availableModels.length} model), nhưng máy chủ Gemini đang quá tải tạm thời (HTTP 503). Hãy bấm Lưu Key và thử lại sau ít phút.`
    );
  }
  throw new Error(`Lỗi kết nối Gemini (HTTP ${response.status}: ${detail}).`);
}
