/** Định dạng số nguyên VNĐ theo chuẩn Việt Nam: 150000 -> "150.000 ₫" */
export function formatVnd(amountVnd: number, options?: { withSign?: boolean }): string {
  const rounded = Math.round(amountVnd);
  const absFormatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  if (options?.withSign) {
    const sign = rounded > 0 ? '+' : rounded < 0 ? '-' : '';
    return `${sign}${absFormatted} ₫`;
  }
  return rounded < 0 ? `-${absFormatted} ₫` : `${absFormatted} ₫`;
}

/** Định dạng ngắn cho biểu đồ/chip: 1500000 -> "1,5tr", 35000 -> "35k" */
export function formatCompactVnd(amountVnd: number): string {
  const abs = Math.abs(amountVnd);
  const sign = amountVnd < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    const text = Number.isInteger(m) ? m.toString() : m.toFixed(1).replace('.', ',');
    return `${sign}${text}tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${sign}${abs} ₫`;
}

/** Chuẩn hóa chuỗi người dùng gõ thành số nguyên VNĐ: "150.000", "35k", "1tr2" -> integer */
export function parseVndInput(raw: string): number {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (!normalized) return 0;

  const trMatch = normalized.match(/^(\d+(?:[.,]\d+)?)(?:tr|trieu|triệu)(\d+)?$/);
  if (trMatch) {
    const main = parseFloat((trMatch[1] ?? '0').replace(',', '.'));
    const tail = trMatch[2] ? parseInt(trMatch[2], 10) : 0;
    const tailFactor = trMatch[2] ? Math.pow(10, 6 - trMatch[2].length) : 0;
    return Math.round(main * 1_000_000 + tail * tailFactor);
  }

  const kMatch = normalized.match(/^(\d+(?:[.,]\d+)?)k$/);
  if (kMatch) {
    const val = parseFloat((kMatch[1] ?? '0').replace(',', '.'));
    return Math.round(val * 1_000);
  }

  const digitsOnly = normalized.replace(/[^0-9]/g, '');
  if (!digitsOnly) return 0;
  const parsed = Number.parseInt(digitsOnly, 10);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

/** Tính phần chia đều 50/50 theo quy tắc nhất quán */
export function computeSplitShareVnd(amountVnd: number): number {
  return Math.round(amountVnd / 2);
}

/** Áp dụng phím "+000" an toàn chống tràn số */
export function appendTripleZeroVnd(currentVnd: number, maxVnd = 999_999_999_000): number {
  if (currentVnd <= 0) return 0;
  const next = currentVnd * 1000;
  return next <= maxVnd ? next : currentVnd;
}
