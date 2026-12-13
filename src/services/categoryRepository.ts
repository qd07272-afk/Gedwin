import * as Crypto from 'expo-crypto';
import { getDb } from '@/db/client';
import { Category } from '@/types/domain';

function mapCategory(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    name: String(row.name),
    icon: String(row.icon),
    colorHex: String(row.color_hex),
    sortOrder: Number(row.sort_order),
    isDefault: Number(row.is_default) === 1,
    isArchived: Number(row.is_archived) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listCategories(includeArchived = true): Promise<Category[]> {
  const db = await getDb();
  const sql = includeArchived
    ? 'SELECT * FROM categories ORDER BY is_archived ASC, sort_order ASC, name ASC'
    : 'SELECT * FROM categories WHERE is_archived = 0 ORDER BY sort_order ASC, name ASC';
  const rows = await db.getAllAsync<Record<string, unknown>>(sql);
  return rows.map(mapCategory);
}

export async function createCategory(input: {
  name: string;
  icon: string;
  colorHex: string;
}): Promise<Category> {
  const db = await getDb();
  const trimmed = input.name.trim();
  if (!trimmed) throw new Error('Tên danh mục không được để trống.');

  const dup = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM categories WHERE is_archived = 0 AND lower(trim(name)) = lower(?)',
    [trimmed]
  );
  if (dup) throw new Error(`Danh mục "${trimmed}" đã tồn tại.`);

  const maxOrderRow = await db.getFirstAsync<{ max_order: number | null }>(
    'SELECT MAX(sort_order) AS max_order FROM categories'
  );
  const now = new Date().toISOString();
  const id = `cat_${Crypto.randomUUID()}`;
  const sortOrder = Number(maxOrderRow?.max_order ?? 0) + 1;

  await db.runAsync(
    `INSERT INTO categories (id, name, icon, color_hex, sort_order, is_default, is_archived, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?)`,
    [id, trimmed, input.icon, input.colorHex, sortOrder, now, now]
  );

  return {
    id,
    name: trimmed,
    icon: input.icon,
    colorHex: input.colorHex,
    sortOrder,
    isDefault: false,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateCategory(
  id: string,
  patch: { name: string; icon: string; colorHex: string }
): Promise<void> {
  const db = await getDb();
  const trimmed = patch.name.trim();
  if (!trimmed) throw new Error('Tên danh mục không được để trống.');

  const dup = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM categories WHERE is_archived = 0 AND lower(trim(name)) = lower(?) AND id <> ?',
    [trimmed, id]
  );
  if (dup) throw new Error(`Danh mục "${trimmed}" đã tồn tại.`);

  await db.runAsync(
    'UPDATE categories SET name = ?, icon = ?, color_hex = ?, updated_at = ? WHERE id = ?',
    [trimmed, patch.icon, patch.colorHex, new Date().toISOString(), id]
  );
}

/** Xóa cứng nếu chưa có giao dịch dùng; ngược lại soft-archive để giữ toàn vẹn lịch sử */
export async function deleteOrArchiveCategory(id: string): Promise<'deleted' | 'archived'> {
  const db = await getDb();
  const activeCount = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM categories WHERE is_archived = 0'
  );
  if (Number(activeCount?.cnt ?? 0) <= 1) {
    throw new Error('Phải giữ lại ít nhất 1 danh mục chi tiêu đang hoạt động.');
  }

  const refCount = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM transactions WHERE category_id = ?',
    [id]
  );
  if (Number(refCount?.cnt ?? 0) > 0) {
    await db.runAsync(
      'UPDATE categories SET is_archived = 1, updated_at = ? WHERE id = ?',
      [new Date().toISOString(), id]
    );
    return 'archived';
  }

  await db.runAsync('DELETE FROM categories WHERE id = ?', [id]);
  return 'deleted';
}
