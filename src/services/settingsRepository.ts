import { getDb } from '@/db/client';
import { AppSettings, ThemeMode } from '@/types/domain';

export async function getAppSettings(): Promise<AppSettings> {
  const db = await getDb();
  const row = await db.getFirstAsync<Record<string, unknown>>(
    'SELECT * FROM app_settings WHERE id = 1'
  );
  if (!row) throw new Error('Không tìm thấy cấu hình ứng dụng.');
  return {
    id: 1,
    memberAName: String(row.member_a_name),
    memberBName: String(row.member_b_name),
    lowBalanceThresholdVnd: Number(row.low_balance_threshold_vnd),
    themeMode: row.theme_mode as ThemeMode,
    aiModel: String(row.ai_model),
    updatedAt: String(row.updated_at),
  };
}

export async function updateAppSettings(patch: {
  memberAName?: string;
  memberBName?: string;
  lowBalanceThresholdVnd?: number;
  themeMode?: ThemeMode;
  aiModel?: string;
}): Promise<AppSettings> {
  const current = await getAppSettings();
  const nextA = (patch.memberAName ?? current.memberAName).trim();
  const nextB = (patch.memberBName ?? current.memberBName).trim();
  if (!nextA || !nextB) {
    throw new Error('Tên của cả 2 người không được để trống.');
  }

  const threshold = Math.max(
    0,
    Math.round(patch.lowBalanceThresholdVnd ?? current.lowBalanceThresholdVnd)
  );
  const themeMode = patch.themeMode ?? current.themeMode;
  const aiModel = patch.aiModel ?? current.aiModel;
  const updatedAt = new Date().toISOString();

  const db = await getDb();
  await db.runAsync(
    `UPDATE app_settings
     SET member_a_name = ?, member_b_name = ?, low_balance_threshold_vnd = ?,
         theme_mode = ?, ai_model = ?, updated_at = ?
     WHERE id = 1`,
    [nextA, nextB, threshold, themeMode, aiModel, updatedAt]
  );

  return {
    id: 1,
    memberAName: nextA,
    memberBName: nextB,
    lowBalanceThresholdVnd: threshold,
    themeMode,
    aiModel,
    updatedAt,
  };
}
