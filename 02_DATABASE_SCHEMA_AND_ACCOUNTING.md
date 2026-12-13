# 02. THIẾT KẾ CƠ SỞ DỮ LIỆU & NGHIỆP VỤ KẾ TOÁN (SQLITE & ACCOUNTING)

## 1. MÔ HÌNH LƯU TRỮ & QUY TẮC TIỀN TỆ

- **Cơ sở dữ liệu:** SQLite cục bộ (`fund_app.db`), bật `PRAGMA journal_mode = WAL;` và `PRAGMA foreign_keys = ON;`.
- **Đơn vị tiền tệ:** Toàn bộ số tiền lưu dạng **`INTEGER` (đơn vị: VNĐ đồng)**, luôn dương (`amount_vnd > 0`). Không sử dụng `REAL`/`FLOAT` để tránh sai số dấu phẩy động.
- **Múi giờ & Định dạng thời gian:** Chuẩn ISO-8601 có offset cục bộ hoặc UTC (khuyến nghị lưu UTC ISO-8601 `YYYY-MM-DDTHH:mm:ss.sssZ` kèm hàm quy đổi về múi giờ thiết bị khi nhóm theo Ngày / Tuần / Tháng).
- **Thành viên cố định 2 người:** Định danh nội bộ là `'A'` và `'B'`. Tên hiển thị (mặc định `"Người A"`, `"Người B"`) lưu trong bảng `app_settings` để khi đổi biệt danh trong Cài đặt, toàn bộ giao dịch cũ và biểu đồ tự động hiển thị theo tên mới mà không cần sửa hàng nghìn dòng dữ liệu.

---

## 2. SƠ ĐỒ QUAN HỆ THỰC THỂ (ERD)

```mermaid
erDiagram
    app_settings {
        INTEGER id PK "Always 1 (Singleton)"
        TEXT member_a_name "Default 'Người A'"
        TEXT member_b_name "Default 'Người B'"
        INTEGER low_balance_threshold_vnd "Default 500000"
        TEXT theme_mode "system | light | dark"
        TEXT ai_model "Default 'gemini-2.5-flash'"
        TEXT updated_at
    }

    categories {
        TEXT id PK "UUID / slug"
        TEXT name "Unique non-empty"
        TEXT icon "Lucide icon key"
        TEXT color_hex "#RRGGBB"
        INTEGER sort_order
        INTEGER is_default "1=seed, 0=custom"
        INTEGER is_archived "0=active, 1=soft-deleted"
        TEXT created_at
        TEXT updated_at
    }

    transactions {
        TEXT id PK "UUID v4"
        TEXT tx_type "deposit | fund_expense | advance"
        TEXT advance_mode "NULL | reimburse_from_fund | split_direct"
        TEXT settlement_status "NULL | pending | reimbursed | settled"
        TEXT actor "A | B"
        INTEGER amount_vnd "Positive integer VND"
        INTEGER split_share_vnd "NULL or 50% share for split_direct"
        TEXT category_id FK "Nullable for deposit"
        TEXT note
        TEXT receipt_uri "Relative path inside documentDirectory"
        TEXT occurred_at "ISO-8601 timestamp"
        TEXT settled_at "ISO-8601 timestamp when Đã hoàn / Đã thanh toán"
        TEXT source "manual | ai_chat"
        TEXT created_at
        TEXT updated_at
    }

    audit_logs {
        TEXT id PK "UUID v4"
        TEXT transaction_id "ID of affected transaction"
        TEXT action "create | update | delete | settle | reimburse"
        TEXT before_json "JSON snapshot before mutation (NULL on create)"
        TEXT after_json "JSON snapshot after mutation (NULL on delete)"
        TEXT summary_text "Human-readable Vietnamese summary"
        TEXT performed_at "ISO-8601 timestamp"
    }

    monthly_closings {
        TEXT id PK "UUID v4"
        TEXT period_key UK "YYYY-MM"
        TEXT period_start "ISO-8601 start"
        TEXT period_end "ISO-8601 end (closing cutoff)"
        INTEGER opening_balance_vnd
        INTEGER total_deposit_vnd
        INTEGER deposit_a_vnd
        INTEGER deposit_b_vnd
        INTEGER total_fund_expense_vnd
        INTEGER total_reimbursed_vnd
        INTEGER closing_balance_vnd
        INTEGER pending_fund_debt_a_vnd "Quỹ còn nợ A tại thời điểm chốt"
        INTEGER pending_fund_debt_b_vnd "Quỹ còn nợ B tại thời điểm chốt"
        INTEGER net_a_owes_b_vnd "Bù trừ ròng tại thời điểm chốt (>0: A trả B, <0: B trả A)"
        TEXT snapshot_json "JSON chi tiết theo danh mục & danh sách pending"
        TEXT closed_at
    }

    categories ||--o{ transactions : "categorizes"
    transactions ||--o{ audit_logs : "tracked_by"
```

---

## 3. SQLITE DDL HOÀN CHỈNH (`schema.sql`)

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- 1. Bảng cấu hình ứng dụng (Singleton id = 1)
CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    member_a_name TEXT NOT NULL DEFAULT 'Người A' CHECK (length(trim(member_a_name)) > 0),
    member_b_name TEXT NOT NULL DEFAULT 'Người B' CHECK (length(trim(member_b_name)) > 0),
    low_balance_threshold_vnd INTEGER NOT NULL DEFAULT 500000 CHECK (low_balance_threshold_vnd >= 0),
    theme_mode TEXT NOT NULL DEFAULT 'system' CHECK (theme_mode IN ('system', 'light', 'dark')),
    ai_model TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
    updated_at TEXT NOT NULL
);

-- 2. Bảng danh mục chi tiêu
CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    icon TEXT NOT NULL,
    color_hex TEXT NOT NULL CHECK (color_hex GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'),
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_active_name
    ON categories(lower(trim(name)))
    WHERE is_archived = 0;

-- 3. Bảng giao dịch lõi (Nạp quỹ / Chi quỹ / Ứng trước)
CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    tx_type TEXT NOT NULL CHECK (tx_type IN ('deposit', 'fund_expense', 'advance')),
    advance_mode TEXT NULL CHECK (advance_mode IS NULL OR advance_mode IN ('reimburse_from_fund', 'split_direct')),
    settlement_status TEXT NULL CHECK (settlement_status IS NULL OR settlement_status IN ('pending', 'reimbursed', 'settled')),
    actor TEXT NOT NULL CHECK (actor IN ('A', 'B')),
    amount_vnd INTEGER NOT NULL CHECK (amount_vnd > 0),
    split_share_vnd INTEGER NULL CHECK (split_share_vnd IS NULL OR split_share_vnd >= 0),
    category_id TEXT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    note TEXT NOT NULL DEFAULT '',
    receipt_uri TEXT NULL,
    occurred_at TEXT NOT NULL,
    settled_at TEXT NULL,
    source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ai_chat')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,

    -- Ràng buộc toàn vẹn trạng thái theo loại giao dịch
    CHECK (
        (tx_type = 'deposit'
            AND advance_mode IS NULL
            AND settlement_status IS NULL
            AND split_share_vnd IS NULL
            AND settled_at IS NULL)
        OR
        (tx_type = 'fund_expense'
            AND advance_mode IS NULL
            AND settlement_status IS NULL
            AND split_share_vnd IS NULL
            AND settled_at IS NULL
            AND category_id IS NOT NULL)
        OR
        (tx_type = 'advance'
            AND advance_mode = 'reimburse_from_fund'
            AND settlement_status IN ('pending', 'reimbursed')
            AND split_share_vnd IS NULL
            AND category_id IS NOT NULL
            AND ((settlement_status = 'pending' AND settled_at IS NULL)
                 OR (settlement_status = 'reimbursed' AND settled_at IS NOT NULL)))
        OR
        (tx_type = 'advance'
            AND advance_mode = 'split_direct'
            AND settlement_status IN ('pending', 'settled')
            AND split_share_vnd IS NOT NULL
            AND category_id IS NOT NULL
            AND ((settlement_status = 'pending' AND settled_at IS NULL)
                 OR (settlement_status = 'settled' AND settled_at IS NOT NULL)))
    )
);

CREATE INDEX IF NOT EXISTS idx_tx_occurred_at ON transactions(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_tx_type_status ON transactions(tx_type, advance_mode, settlement_status);
CREATE INDEX IF NOT EXISTS idx_tx_settled_at ON transactions(settled_at) WHERE settled_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tx_category ON transactions(category_id) WHERE category_id IS NOT NULL;

-- 4. Bảng Nhật ký hoạt động (Audit Log - Bất biến, chỉ INSERT)
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    transaction_id TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'reimburse', 'settle')),
    before_json TEXT NULL,
    after_json TEXT NULL,
    summary_text TEXT NOT NULL,
    performed_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_performed_at ON audit_logs(performed_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_tx_id ON audit_logs(transaction_id);

-- 5. Bảng lưu bản chụp Chốt sổ cuối tháng
CREATE TABLE IF NOT EXISTS monthly_closings (
    id TEXT PRIMARY KEY,
    period_key TEXT NOT NULL UNIQUE CHECK (period_key GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
    period_start TEXT NOT NULL,
    period_end TEXT NOT NULL,
    opening_balance_vnd INTEGER NOT NULL,
    total_deposit_vnd INTEGER NOT NULL,
    deposit_a_vnd INTEGER NOT NULL,
    deposit_b_vnd INTEGER NOT NULL,
    total_fund_expense_vnd INTEGER NOT NULL,
    total_reimbursed_vnd INTEGER NOT NULL,
    closing_balance_vnd INTEGER NOT NULL,
    pending_fund_debt_a_vnd INTEGER NOT NULL,
    pending_fund_debt_b_vnd INTEGER NOT NULL,
    net_a_owes_b_vnd INTEGER NOT NULL,
    snapshot_json TEXT NOT NULL,
    closed_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_closings_period ON monthly_closings(period_key DESC);
```

### Dữ liệu khởi tạo mặc định (Seed Data)

```sql
INSERT OR IGNORE INTO app_settings (
    id, member_a_name, member_b_name, low_balance_threshold_vnd, theme_mode, ai_model, updated_at
) VALUES (
    1, 'Người A', 'Người B', 500000, 'system', 'gemini-2.5-flash', datetime('now')
);

INSERT OR IGNORE INTO categories (id, name, icon, color_hex, sort_order, is_default, is_archived, created_at, updated_at) VALUES
    ('cat_food',      'Ăn uống',          'utensils',      '#F97316', 1, 1, 0, datetime('now'), datetime('now')),
    ('cat_grocery',   'Đi chợ / Siêu thị','shopping-cart', '#10B981', 2, 1, 0, datetime('now'), datetime('now')),
    ('cat_rent',      'Tiền phòng',       'home',          '#3B82F6', 3, 1, 0, datetime('now'), datetime('now')),
    ('cat_utilities', 'Điện nước',        'zap',           '#EAB308', 4, 1, 0, datetime('now'), datetime('now')),
    ('cat_household', 'Đồ dùng gia đình', 'package',       '#8B5CF6', 5, 1, 0, datetime('now'), datetime('now')),
    ('cat_other',     'Khác',             'tag',           '#64748B', 6, 1, 0, datetime('now'), datetime('now'));
```

### Quy tắc xóa / sửa danh mục (`categories`)
- Danh mục đang được ít nhất 1 giao dịch tham chiếu (`EXISTS (SELECT 1 FROM transactions WHERE category_id = ?)`) **không bị xóa cứng** (`DELETE`) để bảo toàn toàn vẹn tham chiếu (`ON DELETE RESTRICT`). Thay vào đó thực hiện **soft-delete (`is_archived = 1`)**: danh mục bị ẩn khỏi lưới chọn khi tạo giao dịch mới nhưng vẫn hiển thị tên/icon đầy đủ trên các giao dịch cũ và biểu đồ quá khứ.
- Nếu danh mục chưa có giao dịch nào tham chiếu, cho phép `DELETE` hoặc soft-delete tùy chọn (mặc định `DELETE` sạch nếu chưa dùng, `is_archived = 1` nếu đã dùng).

---

## 4. CÔNG THỨC KẾ TOÁN & BẤT BIẾN SỔ CÁI (ACCOUNTING ENGINE)

### 4.1. Định nghĩa chia đều 50/50
Với mọi khoản `advance` có `advance_mode = 'split_direct'`:
```text
split_share_vnd = Math.round(amount_vnd / 2)
```
- Với các mệnh giá chẵn (hầu hết tiền VNĐ như `35.000`, `120.000`), `split_share_vnd` chính xác 50%.
- Với số lẻ giả định (VD `101 ₫`), `Math.round` làm tròn nửa lên (`51 ₫`) một lần duy nhất lúc ghi giao dịch và lưu cố định vào cột `split_share_vnd` để tổng nợ không bao giờ lệch 1 đồng khi đọc lại.

### 4.2. Số dư Quỹ chung hiện tại (`fund_balance_vnd`)

```text
fund_balance_vnd =
    SUM(amount_vnd WHERE tx_type = 'deposit')
  - SUM(amount_vnd WHERE tx_type = 'fund_expense')
  - SUM(amount_vnd WHERE tx_type = 'advance'
                   AND advance_mode = 'reimburse_from_fund'
                   AND settlement_status = 'reimbursed')
```

> **Giải thích nghiệp vụ:**
> - Khoản `deposit` cộng trực tiếp vào quỹ.
> - Khoản `fund_expense` trừ trực tiếp vào quỹ.
> - Khoản `advance` (`reimburse_from_fund`) khi đang `'pending'` **chưa** trừ vào `fund_balance_vnd`. Chỉ khi bấm **"Đã hoàn"** (`settlement_status` -> `'reimbursed'`), hệ thống mới trừ vào `fund_balance_vnd` tại thời điểm `settled_at`.
> - Khoản `advance` (`split_direct`) **không bao giờ** tác động vào `fund_balance_vnd`.

### 4.3. Tổng nợ Quỹ đang nợ từng người (`pending_fund_debt`)

```text
pending_fund_debt_a_vnd = SUM(amount_vnd WHERE tx_type = 'advance'
                                         AND advance_mode = 'reimburse_from_fund'
                                         AND settlement_status = 'pending'
                                         AND actor = 'A')

pending_fund_debt_b_vnd = SUM(amount_vnd WHERE tx_type = 'advance'
                                         AND advance_mode = 'reimburse_from_fund'
                                         AND settlement_status = 'pending'
                                         AND actor = 'B')
```

- Chuỗi hiển thị bắt buộc trên UI:
  - Nếu `pending_fund_debt_a_vnd > 0`: `"Quỹ đang nợ [Tên A] [Số tiền]"`
  - Nếu `pending_fund_debt_b_vnd > 0`: `"Quỹ đang nợ [Tên B] [Số tiền]"`
  - Kèm danh sách từng khoản chờ hoàn để bấm **"Đã hoàn"** từng khoản (hoặc **"Hoàn tất cả cho [Tên]"** trong một atomic batch).
- **Số dư quỹ khả dụng tham chiếu (Available After Debt):**
  ```text
  effective_fund_balance_vnd = fund_balance_vnd - (pending_fund_debt_a_vnd + pending_fund_debt_b_vnd)
  ```
  Hiển thị như chỉ số phụ dưới số dư chính (giúp 2 người biết sau khi hoàn hết tiền ứng thì quỹ thực sự còn bao nhiêu).
- **Ngưỡng cảnh báo số dư thấp (Low-Balance Alert):**
  Kích hoạt banner cảnh báo khi `fund_balance_vnd < low_balance_threshold_vnd`. (Số dư có thể âm nếu chi lố hoặc hoàn ứng khi quỹ cạn — hệ thống vẫn cho phép ghi nhận thực tế và hiển thị cảnh báo đỏ rõ ràng).

### 4.4. Bù trừ ròng giữa 2 người (`split_direct`)

Với tất cả giao dịch `tx_type = 'advance' AND advance_mode = 'split_direct' AND settlement_status = 'pending'`:
- Nếu `actor = 'B'` ứng trước -> `A` nợ `B` một khoản `split_share_vnd`.
- Nếu `actor = 'A'` ứng trước -> `B` nợ `A` một khoản `split_share_vnd`.

```text
a_owes_b_gross = SUM(split_share_vnd WHERE actor = 'B' AND settlement_status = 'pending')
b_owes_a_gross = SUM(split_share_vnd WHERE actor = 'A' AND settlement_status = 'pending')

net_a_owes_b_vnd = a_owes_b_gross - b_owes_a_gross
```

Diễn giải kết quả `net_a_owes_b_vnd`:
- `net_a_owes_b_vnd > 0`: **"[Tên A] cần trả [Tên B] [formatVND(net_a_owes_b_vnd)]"**
- `net_a_owes_b_vnd < 0`: **"[Tên B] cần trả [Tên A] [formatVND(abs(net_a_owes_b_vnd))]"**
- `net_a_owes_b_vnd == 0`: **"Hai người đã cân bằng (0 ₫)"**

> **Hai cách bấm `"Đã thanh toán"`:**
> 1. **Thanh toán từng khoản:** Đánh dấu 1 giao dịch `split_direct` chuyển `pending` -> `settled`, `settled_at = now`. `net_a_owes_b_vnd` tự động tính lại.
> 2. **Thanh toán bù trừ ròng toàn bộ (Settle All Net):** Đánh dấu *tất cả* các giao dịch `split_direct` đang `pending` thành `settled` trong cùng 1 SQLite transaction (`settled_at = now`), đưa `net_a_owes_b_vnd` về `0` và ghi Audit Log cho từng giao dịch.

### 4.5. Tổng chi tiêu sinh hoạt thực tế trong kỳ (Thống kê)

Khi thống kê **Tổng chi** trong một kỳ `[start, end]`:
- **Tổng chi từ quỹ (Fund Cash Outflow):** `SUM(fund_expense in period) + SUM(reimburse_from_fund reimbursed with settled_at in period)`.
- **Tổng chi tiêu sinh hoạt thực tế (Total Living Spend — dùng cho Pie Chart danh mục & Trend Chart):**
  `SUM(fund_expense with occurred_at in period) + SUM(advance (cả 2 hình thức) with occurred_at in period)`.
  > *Lý do tách bạch:* Nếu ngày 28/01 ứng tiền mua rau `100.000 ₫` và ngày 02/02 mới hoàn tiền từ quỹ, thì **chi tiêu sinh hoạt** phát sinh ở thời điểm mua rau (`occurred_at`), tránh tính trùng 2 lần (1 lần lúc ứng, 1 lần lúc hoàn) trên biểu đồ chi phí ăn uống. Trong khi **Dòng tiền quỹ (Fund Cashflow)** lại tính trừ quỹ tại `settled_at`. UI thống kê hiển thị rõ cả hai chỉ số: **"Tổng chi sinh hoạt"** (cho biểu đồ danh mục) và **"Tổng tiền xuất quỹ"** (cho đối soát số dư quỹ).

---

## 5. STATE MACHINE & QUY TẮC SỬA / XÓA GIAO DỊCH

```mermaid
stateDiagram-v2
    [*] --> Active_Simple : deposit / fund_expense
    [*] --> Advance_Pending : advance (reimburse_from_fund hoặc split_direct)

    Advance_Pending --> Advance_Reimbursed : Bấm "Đã hoàn" (mode = reimburse_from_fund) -> Trừ quỹ tại settled_at
    Advance_Pending --> Advance_Settled : Bấm "Đã thanh toán" (mode = split_direct) -> Xóa nợ bù trừ

    Active_Simple --> Edited : Cập nhật (ghi Audit Log)
    Advance_Pending --> Edited : Cập nhật (ghi Audit Log)
    Advance_Reimbursed --> Edited : Cho phép sửa note/category/receipt; sửa tiền/loại cảnh báo đồng bộ quỹ
    Advance_Settled --> Edited : Cho phép sửa note/category/receipt; sửa tiền/loại tính lại bù trừ
```

### Quy tắc sửa (`update`) & xóa (`delete`)
1. **Giao dịch thuộc kỳ đã Chốt sổ (`occurred_at <= latest_closed_period_end`):**
   - Khóa không cho sửa/xóa trực tiếp dữ liệu quá khứ đã chốt để đảm bảo báo cáo lịch sử khớp với `opening_balance` của tháng sau.
   - *Ngoại lệ hợp lệ:* Giao dịch `advance` ở trạng thái `'pending'` phát sinh trong tháng đã chốt **vẫn được phép** bấm **"Đã hoàn"** hoặc **"Đã thanh toán"** ở tháng hiện tại vì `settled_at` ghi nhận vào kỳ mở hiện tại.
2. **Chuyển đổi loại giao dịch khi sửa:**
   - Nếu sửa một giao dịch từ `advance` đã `'reimbursed'` sang `fund_expense`: giữ nguyên tác động trừ quỹ (chuyển `settled_at` -> `NULL`, `advance_mode` -> `NULL`, `settlement_status` -> `NULL`) hoặc reset về trạng thái tương ứng theo schema CHECK constraint.
   - Nếu sửa từ `deposit` / `fund_expense` sang `advance`: tự động đặt `settlement_status = 'pending'`, `settled_at = NULL`, tính `split_share_vnd` nếu là `split_direct`.
3. **Nhật ký hoạt động (`audit_logs`) — Bắt buộc trong cùng Transaction:**
   - `create` (tùy chọn ghi log hoặc ghi mọi mutation; để minh bạch tối đa, ghi cả `create` nếu cần hoặc lọc hiển thị tab riêng `Sửa & Xóa` theo mục 3.5 — **khuyến nghị:** ghi đủ `create`, `update`, `delete`, `reimburse`, `settle` vào `audit_logs`, mặc định bộ lọc tab "Nhật ký minh bạch" bật sẵn `Sửa / Xóa / Hoàn / Thanh toán` và cho phép bật xem cả `Tạo mới`).
   - `before_json` và `after_json` lưu đầy đủ object giao dịch (kèm tên danh mục tại thời điểm thao tác để dù sau này đổi tên danh mục vẫn đọc được lịch sử chính xác).

---

## 6. NGHIỆP VỤ CHỐT SỔ CUỐI THÁNG (MONTH-END CLOSING)

### 6.1. Xác định kỳ chốt sổ (`YYYY-MM`)
- Chỉ cho phép chốt tháng theo thứ tự tuần tự (không chốt nhảy cóc bỏ qua tháng có giao dịch chưa chốt ở giữa, hoặc chốt theo tháng đang mở kế tiếp sau tháng đã chốt gần nhất).
- Với tháng đầu tiên sử dụng app: `opening_balance_vnd = 0` (hoặc tổng hợp toàn bộ giao dịch trước `period_start` nếu người dùng có nhập lùi ngày trước tháng chốt đầu tiên).
- Với các tháng kế tiếp (`M`):
  ```text
  opening_balance_vnd(M) = closing_balance_vnd(M - 1)
  ```
  (Nếu có tháng trống giữa `M - k` và `M` không phát sinh giao dịch, vẫn tự động kế thừa `closing_balance_vnd` mới nhất).

### 6.2. Công thức Chốt sổ cho kỳ `period_key = YYYY-MM` (`[period_start, period_end]`)
```text
total_deposit_vnd      = SUM(amount_vnd WHERE tx_type = 'deposit' AND occurred_at BETWEEN period_start AND period_end)
deposit_a_vnd          = SUM(amount_vnd WHERE tx_type = 'deposit' AND actor = 'A' AND occurred_at BETWEEN period_start AND period_end)
deposit_b_vnd          = SUM(amount_vnd WHERE tx_type = 'deposit' AND actor = 'B' AND occurred_at BETWEEN period_start AND period_end)
total_fund_expense_vnd = SUM(amount_vnd WHERE tx_type = 'fund_expense' AND occurred_at BETWEEN period_start AND period_end)
total_reimbursed_vnd   = SUM(amount_vnd WHERE tx_type = 'advance'
                                        AND advance_mode = 'reimburse_from_fund'
                                        AND settlement_status = 'reimbursed'
                                        AND settled_at BETWEEN period_start AND period_end)

closing_balance_vnd    = opening_balance_vnd + total_deposit_vnd - total_fund_expense_vnd - total_reimbursed_vnd

pending_fund_debt_a_vnd = SUM(amount_vnd WHERE advance_mode = 'reimburse_from_fund'
                                         AND settlement_status = 'pending'
                                         AND actor = 'A'
                                         AND occurred_at <= period_end)
pending_fund_debt_b_vnd = SUM(amount_vnd WHERE advance_mode = 'reimburse_from_fund'
                                         AND settlement_status = 'pending'
                                         AND actor = 'B'
                                         AND occurred_at <= period_end)
net_a_owes_b_vnd        = SUM(split_share_vnd WHERE advance_mode = 'split_direct' AND settlement_status = 'pending' AND actor = 'B' AND occurred_at <= period_end)
                        - SUM(split_share_vnd WHERE advance_mode = 'split_direct' AND settlement_status = 'pending' AND actor = 'A' AND occurred_at <= period_end)
```

### 6.3. Bất biến bảo toàn số dư khi sang tháng mới
Khi kỳ `M` được xác nhận chốt (`INSERT INTO monthly_closings`), `closing_balance_vnd` tự động trở thành **Số dư đầu kỳ (`opening_balance_vnd`)** của tháng `M + 1`:
- Tổng số dư quỹ hiển thị ở tháng mới = `opening_balance_vnd(M+1) + deposit(M+1) - fund_expense(M+1) - reimbursed(M+1)`.
- Công thức này **luôn bằng chính xác tuyệt đối** `fund_balance_vnd` toàn cục tính từ đầu lịch sử (khi không cho sửa giao dịch thuộc kỳ đã chốt).
- `snapshot_json` lưu nguyên bản thống kê theo từng danh mục (`category_breakdown`), tổng chi sinh hoạt tháng đó, tên Người A/B tại thời điểm chốt, và danh sách ID các khoản `pending` vắt sang tháng sau để người dùng mở xem lại báo cáo tháng cũ tức thì mà không bị sai lệch nếu sau này đổi tên danh mục hoặc hoàn trả nợ ở tháng kế tiếp.
