# 05. ĐẶC TẢ PROMPT GEMINI AI & BỘ KIỂM THỬ TOÀN DIỆN

## 1. ĐẶC TẢ GEMINI API CONTRACT

- **Endpoint:** `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`
- **Model mặc định:** `gemini-2.5-flash` (miễn phí trong Google AI Studio Free Tier; cho phép đổi sang `gemini-2.0-flash` trong Cài đặt).
- **Xác thực:** Header `x-goog-api-key: <GEMINI_API_KEY>` (đọc từ `expo-secure-store`).
- **Generation Config:**
  - `temperature: 0.1` (giảm tối đa suy diễn sai số tiền)
  - `responseMimeType: "application/json"`

### 1.1. Bảng ánh xạ câu tiếng Việt tự nhiên (Test Cases AI NLP)

| Câu nhập tự nhiên | Kết quả bóc tách kỳ vọng (`items`) |
| --- | --- |
| `"mua rau 35k, ăn tối 120k, A ứng trước hoàn từ quỹ"` | 1) `advance` (`reimburse_from_fund`), `actor: A`, `35000`, `Đi chợ / Siêu thị`, `"Mua rau"`<br>2) `advance` (`reimburse_from_fund`), `actor: A`, `120000`, `Ăn uống`, `"Ăn tối"` |
| `"B nạp quỹ 1 triệu"` | 1) `deposit`, `actor: B`, `1000000`, `categoryId: null`, `"Nạp quỹ"` |
| `"tiền điện tháng này 480k An trả chia riêng"` | 1) `advance` (`split_direct`), `actor: A`, `480000`, `Điện nước`, `"Tiền điện tháng này"` |
| `"hôm qua đổ xăng 70k và mua giấy vệ sinh 95k chi quỹ"` | 1) `fund_expense`, `actor: A`, `70000`, `Khác`, `day_offset: -1`<br>2) `fund_expense`, `actor: A`, `95000`, `Đồ dùng gia đình`, `day_offset: -1` |
| `"Bình đóng 2tr5 vào quỹ, tối ăn bún bò 110k trừ quỹ"` | 1) `deposit`, `actor: B`, `2500000`<br>2) `fund_expense`, `actor: A`, `110000`, `Ăn uống` |

### 1.2. Xử lý lỗi mạng & giới hạn miễn phí
| Mã lỗi / Tình huống | Xử lý UI tại Tab Chat AI |
| --- | --- |
| `MISSING_API_KEY` | Hiển thị thẻ hướng dẫn ngắn gọn + nút **`Mở Cài đặt nhập API Key`** |
| `INVALID_API_KEY` (HTTP 400/401/403) | Thông báo *"API Key không hợp lệ hoặc đã hết hạn"* + nút dẫn tới Cài đặt |
| `RATE_LIMITED` (HTTP 429) | Thông báo *"Đã chạm giới hạn lượt gọi miễn phí/phút, vui lòng đợi 30 giây và thử lại"* + nút **`Thử lại`** |
| Mất kết nối mạng (`TypeError: Network request failed`) | Thông báo *"Không có kết nối Internet. Bạn vẫn có thể nhập thủ công bằng nút +."* + giữ nguyên text vừa nhập |
| JSON thiếu/sai cấu trúc | Parse an toàn bỏ qua item có `amount_vnd <= 0`; nếu mảng rỗng hiển thị gợi ý nhập lại rõ số tiền |

---

## 2. UNIT TEST SUITE TỰ ĐỘNG (`tests/accountingEngine.test.ts`)

```typescript
// tests/accountingEngine.test.ts
import { describe, expect, it } from 'vitest';
import {
  computeLedgerSummary,
  computePeriodStats,
  formatNetSettlementLabel,
} from '../src/services/accountingEngine';
import {
  appendTripleZeroVnd,
  computeSplitShareVnd,
  parseVndInput,
} from '../src/utils/currency';
import { buildTransactionsCsv, escapeCsvField } from '../src/services/exportService';
import { AppSettings, Category, Transaction } from '../src/types/domain';

const SETTINGS: AppSettings = {
  id: 1,
  memberAName: 'An',
  memberBName: 'Bình',
  lowBalanceThresholdVnd: 500_000,
  themeMode: 'light',
  aiModel: 'gemini-2.5-flash',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const CATEGORIES: Category[] = [
  {
    id: 'cat_food',
    name: 'Ăn uống',
    icon: 'utensils',
    colorHex: '#F97316',
    sortOrder: 1,
    isDefault: true,
    isArchived: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

describe('Accounting Engine & Combined Fund Model', () => {
  it('computes deposit, fund expense, pending reimburse, and split direct net debt accurately', () => {
    const txs: Transaction[] = [
      // 1. An nạp 2.000.000, Bình nạp 1.500.000 -> Quỹ = 3.500.000
      {
        id: '1', txType: 'deposit', advanceMode: null, settlementStatus: null,
        actor: 'A', amountVnd: 2_000_000, splitShareVnd: null, categoryId: null,
        note: 'Nạp đầu tháng', receiptUri: null,
        occurredAt: '2026-12-01T08:00:00.000Z', settledAt: null, source: 'manual',
        createdAt: '2026-12-01T08:00:00.000Z', updatedAt: '2026-12-01T08:00:00.000Z',
      },
      {
        id: '2', txType: 'deposit', advanceMode: null, settlementStatus: null,
        actor: 'B', amountVnd: 1_500_000, splitShareVnd: null, categoryId: null,
        note: 'Nạp đầu tháng', receiptUri: null,
        occurredAt: '2026-12-01T09:00:00.000Z', settledAt: null, source: 'manual',
        createdAt: '2026-12-01T09:00:00.000Z', updatedAt: '2026-12-01T09:00:00.000Z',
      },
      // 2. Chi trực tiếp quỹ 400.000 -> Quỹ = 3.100.000
      {
        id: '3', txType: 'fund_expense', advanceMode: null, settlementStatus: null,
        actor: 'A', amountVnd: 400_000, splitShareVnd: null, categoryId: 'cat_food',
        note: 'Ăn tối', receiptUri: null,
        occurredAt: '2026-12-02T19:00:00.000Z', settledAt: null, source: 'manual',
        createdAt: '2026-12-02T19:00:00.000Z', updatedAt: '2026-12-02T19:00:00.000Z',
      },
      // 3a. An ứng 300.000 hoàn từ quỹ (chưa hoàn -> quỹ vẫn 3.100.000, Quỹ nợ An 300.000)
      {
        id: '4', txType: 'advance', advanceMode: 'reimburse_from_fund', settlementStatus: 'pending',
        actor: 'A', amountVnd: 300_000, splitShareVnd: null, categoryId: 'cat_food',
        note: 'Mua đồ ăn', receiptUri: null,
        occurredAt: '2026-12-03T10:00:00.000Z', settledAt: null, source: 'manual',
        createdAt: '2026-12-03T10:00:00.000Z', updatedAt: '2026-12-03T10:00:00.000Z',
      },
      // 3a. Bình ứng 200.000 hoàn từ quỹ và ĐÃ HOÀN -> Quỹ giảm còn 2.900.000
      {
        id: '5', txType: 'advance', advanceMode: 'reimburse_from_fund', settlementStatus: 'reimbursed',
        actor: 'B', amountVnd: 200_000, splitShareVnd: null, categoryId: 'cat_food',
        note: 'Mua nước', receiptUri: null,
        occurredAt: '2026-12-03T11:00:00.000Z', settledAt: '2026-12-03T15:00:00.000Z', source: 'manual',
        createdAt: '2026-12-03T11:00:00.000Z', updatedAt: '2026-12-03T15:00:00.000Z',
      },
      // 3b. An ứng chia riêng 500.000 -> Bình nợ An 250.000
      {
        id: '6', txType: 'advance', advanceMode: 'split_direct', settlementStatus: 'pending',
        actor: 'A', amountVnd: 500_000, splitShareVnd: 250_000, categoryId: 'cat_food',
        note: 'Lẩu cuối tuần', receiptUri: null,
        occurredAt: '2026-12-04T20:00:00.000Z', settledAt: null, source: 'manual',
        createdAt: '2026-12-04T20:00:00.000Z', updatedAt: '2026-12-04T20:00:00.000Z',
      },
      // 3b. Bình ứng chia riêng 120.000 -> An nợ Bình 60.000 => Ròng: Bình cần trả An 190.000
      {
        id: '7', txType: 'advance', advanceMode: 'split_direct', settlementStatus: 'pending',
        actor: 'B', amountVnd: 120_000, splitShareVnd: 60_000, categoryId: 'cat_food',
        note: 'Cà phê', receiptUri: null,
        occurredAt: '2026-12-05T08:00:00.000Z', settledAt: null, source: 'manual',
        createdAt: '2026-12-05T08:00:00.000Z', updatedAt: '2026-12-05T08:00:00.000Z',
      },
    ];

    const summary = computeLedgerSummary(txs, 500_000);
    expect(summary.fundBalanceVnd).toBe(2_900_000);
    expect(summary.pendingFundDebtAVnd).toBe(300_000);
    expect(summary.pendingFundDebtBVnd).toBe(0);
    expect(summary.effectiveFundBalanceVnd).toBe(2_600_000);
    expect(summary.isLowBalance).toBe(false);
    expect(summary.netAOwesBVnd).toBe(-190_000);
    expect(formatNetSettlementLabel(summary.netAOwesBVnd, 'An', 'Bình')).toBe(
      'Bình cần trả An 190.000 ₫'
    );

    const stats = computePeriodStats(
      txs,
      CATEGORIES,
      [],
      '2026-12-01T00:00:00.000Z',
      '2026-12-31T23:59:59.999Z',
      'month'
    );
    expect(stats.totalDepositVnd).toBe(3_500_000);
    expect(stats.depositAVnd).toBe(2_000_000);
    expect(stats.depositBVnd).toBe(1_500_000);
    expect(stats.totalFundOutflowVnd).toBe(600_000);
    expect(stats.totalLivingExpenseVnd).toBe(1_520_000);
    expect(stats.closingBalanceVnd).toBe(2_900_000);
  });

  it('triggers low balance alert strictly below threshold', () => {
    const txs: Transaction[] = [
      {
        id: '1', txType: 'deposit', advanceMode: null, settlementStatus: null,
        actor: 'A', amountVnd: 499_000, splitShareVnd: null, categoryId: null,
        note: '', receiptUri: null, occurredAt: '2026-12-01T00:00:00.000Z',
        settledAt: null, source: 'manual', createdAt: '', updatedAt: '',
      },
    ];
    expect(computeLedgerSummary(txs, 500_000).isLowBalance).toBe(true);
    expect(computeLedgerSummary(txs, 499_000).isLowBalance).toBe(false);
  });
});

describe('Currency & CSV Utilities', () => {
  it('parses Vietnamese shorthand inputs and +000 button', () => {
    expect(parseVndInput('35k')).toBe(35_000);
    expect(parseVndInput('1tr2')).toBe(1_200_000);
    expect(parseVndInput('150.000 ₫')).toBe(150_000);
    expect(appendTripleZeroVnd(150)).toBe(150_000);
    expect(computeSplitShareVnd(35_000)).toBe(17_500);
  });

  it('protects CSV output from formula injection and includes UTF-8 BOM', () => {
    expect(escapeCsvField('=CMD()')).toBe('"\'=CMD()"');
    const csv = buildTransactionsCsv([], CATEGORIES, SETTINGS);
    expect(csv.startsWith('\uFEFF')).toBe(true);
  });
});
```

---

## 3. MA TRẬN KIỂM THỬ CHỨC NĂNG TRÊN IPHONE (QA CHECKLIST)

| Nhóm kiểm thử | Kịch bản kiểm tra | Kết quả mong đợi |
| --- | --- | --- |
| Khởi chạy lần đầu | Cài mới trên iPhone qua Expo Go | Vào thẳng tab Tổng quan, không hiện Login; tên mặc định `Người A`, `Người B`, 6 danh mục có sẵn |
| Nhập tiền nhanh | Bấm `+` -> chọn Chi quỹ -> gõ `150` + `+000` -> chụp hóa đơn | Hiện `150.000 ₫`, ảnh nén JPEG lưu thành công, chạm thumbnail phóng to được |
| Ứng hoàn từ quỹ | Tạo khoản `200.000 ₫` hoàn quỹ -> kiểm tra số dư -> bấm `Đã hoàn` | Trước khi bấm: quỹ không đổi, hiện `"Quỹ đang nợ..."`; sau khi bấm: quỹ trừ đúng `200.000 ₫` |
| Ứng chia riêng | A ứng `300k`, B ứng `100k` -> bấm `Đã thanh toán` | Hiện `"Người B cần trả Người A 100.000 ₫"`, bấm `Đã thanh toán` -> cân bằng `0 ₫` |
| Audit Log | Sửa số tiền `100k -> 120k`, sau đó xóa 1 giao dịch khác | Tab Nhật ký hiển thị đủ 2 bản ghi kèm giờ thao tác, nội dung trước & sau rõ ràng |
| Cảnh báo quỹ thấp | Đặt ngưỡng `500.000 ₫`, chi đến khi quỹ còn `450.000 ₫` | Banner cảnh báo hổ phách xuất hiện ngay đầu tab Tổng quan |
| Chốt sổ tháng | Bấm `Chốt sổ tháng` cuối tháng còn dư `1.200.000 ₫` | Lưu bản chụp tháng cũ; tháng mới tự nhận `Số dư đầu kỳ = 1.200.000 ₫`; khóa sửa tháng cũ |
| Xuất báo cáo | Bấm `Xuất CSV` & `Sao chép nhanh` | Excel đọc CSV tiếng Việt không lỗi font; dán Zalo giữ nguyên format sạch đẹp |
| Offline & AI | Tắt Wi-Fi/4G và sử dụng toàn app | Toàn bộ nhập/sửa/xóa/thống kê/chốt sổ chạy mượt 100%; chỉ Chat AI báo cần kết nối mạng |
| Light / Dark Mode | Đổi giao diện Sáng <-> Tối trong Cài đặt | Toàn bộ nền, chữ, chart và modal đổi màu tức thì không bị chói hoặc mất chữ |
