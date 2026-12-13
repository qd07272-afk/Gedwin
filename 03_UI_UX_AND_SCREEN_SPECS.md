# 03. ĐẶC TẢ GIAO DIỆN & TRẢI NGHIỆM NGƯỜI DÙNG (UI/UX & SCREEN SPECS)

## 1. HỆ THỐNG THIẾT KẾ (MODERN BANKING iOS DESIGN SYSTEM)

### 1.1. Triết lý thị giác & Thao tác một tay
- **Phong cách:** Modern Banking iOS (tối giản kiểu Revolut / Timo / Techcombank Mobile thế hệ mới): thẻ bo góc lớn (`16px`–`24px`), khoảng trắng thoáng, phân cấp rõ ràng giữa nhãn phụ nhỏ và con số tiền nổi bật.
- **Số tiền thẳng hàng (`tabular-nums`):** Mọi hiển thị tiền VNĐ (`150.000 ₫`) sử dụng `fontVariant: ['tabular-nums']` để các hàng số thẳng cột khi cuộn danh sách.
- **Vùng ngón cái (One-Handed Thumb Zone):** Trên màn hình iPhone (6.1"–6.7"), toàn bộ hành động tần suất cao (5 tab điều hướng, nút thêm nhanh `+`, bàn phím số & mệnh giá nhanh `20k`–`500k` / `000`, nút `"Xác nhận lưu"`) nằm ở nửa dưới màn hình (`bottom 42%`), trong khi số dư và thống kê đọc nằm ở nửa trên.
- **Phản hồi xúc giác (Haptics):** Dùng `expo-haptics` (`ImpactFeedbackStyle.Light` khi bấm chip mệnh giá, `NotificationFeedbackType.Success` khi lưu giao dịch / bấm **"Đã hoàn"** / **"Đã thanh toán"**).

### 1.2. Bảng màu ngữ nghĩa (Light Mode & Dark Mode)

| Token | Vai trò | Light Mode | Dark Mode | Ghi chú ngữ nghĩa |
| --- | --- | --- | --- | --- |
| `bgCanvas` | Nền màn hình chính | `#F5F7FA` | `#0B0F17` | Trắng xám dịu / Đen xanh sâu OLED |
| `bgSurface` | Nền Card chính | `#FFFFFF` | `#151B26` | Bề mặt thẻ giao dịch, thống kê |
| `bgElevated` | Nền Modal / Bottom Sheet | `#FFFFFF` | `#1C2433` | Nổi nhẹ hơn `bgSurface` |
| `bgSubtle` | Nền pill / chip chưa chọn | `#EDF1F7` | `#222B3C` | Nút phụ, thanh tìm kiếm |
| `borderSubtle` | Viền mảnh 1px | `#E2E8F0` | `#283347` | Phân tách nhẹ, không dùng shadow nặng |
| `textPrimary` | Tiêu đề & số tiền chính | `#0F172A` | `#F8FAFC` | Độ tương phản >= 12:1 |
| `textSecondary` | Nhãn mô tả, ngày giờ | `#64748B` | `#94A3B8` | Phụ đề, metadata |
| `textMuted` | Placeholder, chữ mờ | `#94A3B8` | `#64748B` | Gợi ý input |
| `brandPrimary` | Nút hành động chính / Tab active | `#1D4ED8` | `#3B82F6` | Xanh dương banking tin cậy |
| `positive` | **Nạp quỹ / Số dư dương** | `#16A34A` | `#22C55E` | Xanh lá tinh tế |
| `positiveBg` | Nền badge nạp quỹ | `#DCFCE7` | `#052E16` | Dịu mắt trên cả 2 nền |
| `expense` | **Chi tiêu (Chi quỹ)** | `#E11D48` | `#FB7185` | Đỏ/Cam san hô dịu mắt |
| `expenseBg` | Nền badge chi tiêu | `#FFE4E6` | `#4C0519` | Tương phản an toàn |
| `amber` | **Chờ hoàn / Bù trừ / Cảnh báo** | `#D97706` | `#FBBF24` | Vàng hổ phách dễ nhận biết |
| `amberBg` | Nền thẻ chờ hoàn / Banner cảnh báo | `#FEF3C7` | `#451A03` | Phân biệt ngay với chi quỹ |
| `heroGradientStart` | Nền Hero Card Số dư quỹ | `#0F172A` | `#172554` | Thẻ số dư quỹ đậm sang trọng |
| `heroGradientEnd` | Điểm cuối Gradient Hero Card | `#1E3A8A` | `#1E293B` | Chữ trên Hero Card luôn trắng `#FFFFFF` |

### 1.3. Thang chữ (Typography) & Khoảng cách (Spacing)
- **Font:** Hệ thống iOS mặc định (`System` / San Francisco) để hiển thị dấu tiếng Việt sắc nét tuyệt đối.
- **Thang kích thước:**
  - `heroAmount`: `34px`, Weight `700`, `tabular-nums`, line-height `40px`
  - `screenTitle`: `24px`, Weight `700`, line-height `30px`
  - `sectionTitle`: `17px`, Weight `600`, line-height `22px`
  - `body`: `15px`, Weight `400`, line-height `21px`
  - `caption`: `13px`, Weight `500`, line-height `18px`
  - `micro`: `11px`, Weight `600`, line-height `14px`
- **Bo góc:** Card `20px`, Input/Button `14px`, Chip/Badge `999px`, Modal Sheet `24px` (top corners).
- **Khoảng cách chuẩn:** Padding ngang màn hình `16px`, khoảng cách giữa các Card `12px`, vùng chạm tối thiểu (Hit Target) mọi nút bấm `>= 44x44pt` theo Apple HIG.

---

## 2. CẤU TRÚC ĐIỀU HƯỚNG (BOTTOM TAB BAR + QUICK-ADD)

Bố cục Bottom Tab Bar gồm **5 tab** gọn gàng kèm nút **Thêm giao dịch nhanh (`+`)** nổi bật ở vị trí trung tâm hoặc nút nổi ngay trên thanh tab:

| Vị trí | Tab / Route | Icon (Lucide) | Nhãn | Chức năng chính |
| --- | --- | --- | --- | --- |
| Tab 1 | `(tabs)/index` | `Wallet` | **Tổng quan** | Số dư quỹ, cảnh báo thấp, công nợ quỹ & bù trừ 2 người, giao dịch gần đây |
| Tab 2 | `(tabs)/history` | `Clock` | **Lịch sử** | Danh sách giao dịch + Chuyển đổi nhanh sang **Nhật ký hoạt động (Audit Log)** |
| Nút giữa | `quick-add` (Modal) | `Plus` (nổi bật) | — | Mở **Bottom Sheet Nhập giao dịch siêu nhanh** bằng một tay từ bất kỳ tab nào |
| Tab 3 | `(tabs)/ai-chat` | `Sparkles` | **Chat AI** | Nhập liệu ngôn ngữ tự nhiên qua Gemini -> Preview Cards sửa & lưu |
| Tab 4 | `(tabs)/stats` | `PieChart` | **Thống kê** | Biểu đồ Tuần/Tháng, so sánh nạp A vs B, **Chốt sổ tháng**, Xuất CSV & Tóm tắt |
| Tab 5 | `(tabs)/settings` | `SlidersHorizontal` | **Cài đặt** | Tên A/B, Light/Dark, Ngưỡng cảnh báo, Gemini API Key, Quản lý danh mục |

> *Ghi chú bố cục:* Đặt nút tròn `+` (52x52pt, nền `brandPrimary`, nổi nhẹ) ở ngay cạnh hoặc tích hợp phía trên Tab Bar (hoặc 5 tab với Tab giữa mở `Chat AI` + Floating `+` góc phải dưới) — phương án tối ưu nhất để giữ đúng **5 tab** (`Tổng quan`, `Lịch sử`, `Chat AI`, `Thống kê`, `Cài đặt`) **VÀ** nút `+` một tay không che nội dung là **5 tab đều nhau ở Bottom Bar + nút FAB `+ Nhập nhanh` cố định góc dưới phải** ở Tab Tổng quan & Lịch sử (cùng nút `+` trên header của mọi tab).

---

## 3. ĐẶC TẢ CHI TIẾT TỪNG MÀN HÌNH

### 3.1. Tab 1 — Tổng quan (`(tabs)/index.tsx`)

```text
+--------------------------------------------------+
| Chào tháng 12/2026             [Chốt sổ tháng >] |
|                                                  |
| +----------------------------------------------+ |
| | SỐ DƯ QUỸ CHUNG                   [Nạp] [Chi]| |
| | 3.450.000 ₫                                  | |
| | Khả dụng sau hoàn ứng: 3.200.000 ₫           | |
| | Tháng này: +4.000.000 ₫  |  -2.050.000 ₫     | |
| +----------------------------------------------+ |
|                                                  |
| +----------------------------------------------+ |
| | [!] CẢNH BÁO: Quỹ dưới ngưỡng 500.000 ₫      | |
| | Nhắc An & Bình nạp thêm vào quỹ chung  [Nạp] | |
| +----------------------------------------------+ | (Chỉ hiện khi fund_balance < threshold)
|                                                  |
| +----------------------------------------------+ |
| | KHOẢN CHỜ HOÀN & BÙ TRỪ (AMBER)              | |
| | * Quỹ đang nợ An 250.000 ₫                   | |
| |   - Mua thuốc tối qua (250k)     [Đã hoàn]   | |
| | * Bình cần trả An 175.000 ₫ (Chia riêng 50%) | |
| |   - 2 khoản ứng chia riêng   [Đã thanh toán] | |
| +----------------------------------------------+ |
|                                                  |
| GIAO DỊCH GẦN ĐÂY                    [Xem tất cả]|
| +----------------------------------------------+ |
| | [Utensils] Ăn trưa bún chả     -120.000 ₫    | |
| |            Chi quỹ · An · 12:15              | |
| | [ArrowUp]  Nạp quỹ đầu tháng +2.000.000 ₫    | |
| |            Nạp quỹ · Bình · Hôm qua          | |
| | [Cart]     Đi chợ siêu thị      240.000 ₫    | |
| |            Ứng (Hoàn quỹ) · An [Chờ hoàn]    | |
| +----------------------------------------------+ |
|                                      ( + Thêm )  |
+--------------------------------------------------+
```

**Hành vi & Quy tắc UI:**
- **Banner cảnh báo số dư thấp:** Hiển thị màu `amberBg` / viền `amber` (hoặc `expenseBg` nếu số dư `<= 0`) khi `fund_balance_vnd < low_balance_threshold_vnd`, kèm nút `[Nạp ngay]` mở thẳng `quick-add` ở tab `Nạp quỹ`.
- **Thẻ Khoản chờ hoàn & Bù trừ:**
  - Mục 1 (*Hoàn từ quỹ*): Liệt kê từng khoản `reimburse_from_fund` đang `pending` với dòng chữ `"Quỹ đang nợ [Tên người ứng] [Số tiền]"` và nút **`Đã hoàn`**. Khi bấm, hiện confirm ngắn (hiện rõ sẽ trừ `[Số tiền]` vào Số dư quỹ chung) -> trừ quỹ ngay lập tức.
  - Mục 2 (*Chia riêng 50/50*): Hiển thị dòng tổng hợp bù trừ ròng `"[Tên người còn lại] cần trả [Tên người ứng] [Số tiền ròng]"` kèm nút **`Đã thanh toán`** (xóa toàn bộ nợ bù trừ ròng hoặc bấm mũi tên để thanh toán từng khoản).
  - Nếu cả 2 mục đều bằng 0 -> thu gọn thành 1 dòng xanh lá nhẹ: `"Quỹ và bù trừ 2 người đều đã cân bằng ✓"`.

---

### 3.2. Modal Nhập giao dịch nhanh (`quick-add.tsx`)

Mở dạng iOS Modal Sheet (`presentation: 'modal'`), tối ưu nhập xong **1 giao dịch trong < 5 giây**:

```text
+--------------------------------------------------+
| [Đóng]         Thêm giao dịch mới         [Lưu]  |
|                                                  |
| [   Chi quỹ   |   Nạp quỹ   |   Ứng trước   ]    |  <- Segmented 3 loại
|                                                  |
| (Nếu chọn Ứng trước:)                            |
|   (o) Hoàn lại từ quỹ    ( ) Chia riêng 50/50    |
|   "Quỹ sẽ nợ người ứng"  "Tự động chia 50/50"    |
|                                                  |
| +----------------------------------------------+ |
| |               150.000 ₫                      | |  <- Ô hiển thị số tiền lớn
| |  [20k] [50k] [100k] [200k] [500k] [+000]     | |  <- Chip mệnh giá nhanh (cuộn ngang)
| +----------------------------------------------+ |
|                                                  |
| Người thực hiện:  ( An )   ( Bình )              |  <- 2 pill to chạm 1 ngón
|                                                  |
| Danh mục (ẩn khi Nạp quỹ):                       |
|  [Ăn uống] [Đi chợ] [Tiền phòng] [Điện nước]...  |
|                                                  |
| Ngày giờ: [Hôm nay, 14:30 v]  Ghi chú: [_______] |
| Hóa đơn:  [Chụp ảnh] [Chọn thư viện]  (Thumbnail)|
|                                                  |
| +----------------------------------------------+ |
| |        [  XÁC NHẬN LƯU GIAO DỊCH  ]          | |  <- Nút lớn sát đáy (thumb zone)
| +----------------------------------------------+ |
+--------------------------------------------------+
```

**Chi tiết trải nghiệm nhập tiền VNĐ nhanh:**
- Hỗ trợ bàn phím số + các nút chạm tức thì:
  - Chip `20k`, `50k`, `100k`, `200k`, `500k`: Có 2 chế độ trực quan: nếu ô đang trống (`0`), bấm `50k` điền ngay `50.000 ₫`; giữ hoặc bấm nút cộng/hoặc bấm các chip cộng dồn? **Thiết kế rõ ràng nhất:** Hàng chip `20k`, `50k`, `100k`, `200k`, `500k` có toggle nhỏ hoặc hành vi đặt giá trị nhanh khi chạm, và chip **`+000`** (`000`) nhân 1.000 ngay số người dùng vừa gõ (VD gõ `150` rồi bấm `000` -> `150.000 ₫`, gõ `35` rồi bấm `000` -> `35.000 ₫`). Ngoài ra bổ sung hàng nút `+10k`, `+50k`, `+100k` hoặc bàn phím số tùy chọn tích hợp ngay `000` và `Xóa` để nhập siêu nhanh không cần bàn phím hệ thống che màn hình!
- Tự động format dấu chấm phân cách hàng nghìn theo chuẩn Việt Nam (`150.000 ₫`) ngay khi gõ.
- **Đính kèm hóa đơn:** Cho phép **Chụp ảnh** (`launchCameraAsync`) hoặc **Chọn từ thư viện** (`launchImageLibraryAsync`), hiển thị thumbnail ngay dưới form kèm nút `X` gỡ ảnh hoặc chạm để xem phóng to toàn màn hình (`ReceiptViewerModal`).

---

### 3.3. Tab 2 — Lịch sử & Nhật ký hoạt động (`(tabs)/history.tsx`)

Phía trên cùng có Segmented Control 2 nhánh rõ ràng:
1. **Nhánh A: Sổ Giao Dịch (`Giao dịch`)**
   - Thanh tìm kiếm theo ghi chú / danh mục / số tiền.
   - Hàng filter nhanh: `Tất cả` · `Chi quỹ` · `Nạp quỹ` · `Chờ hoàn` · `Chia riêng` + chọn Tháng.
   - Nhóm giao dịch theo ngày (*Hôm nay*, *Hôm qua*, *Thứ Ba, 01/12/2026*), hiển thị tổng chi/thu trong ngày ở header nhóm.
   - Chạm vào 1 dòng -> mở màn hình **Chi tiết giao dịch (`transaction/[id].tsx`)**:
     - Xem đầy đủ thông tin, người thực hiện, ngày giờ, ghi chú, badge trạng thái.
     - Nếu có ảnh hóa đơn: hiển thị ảnh xem trước -> chạm mở **Modal Phóng To (`ReceiptViewerModal`)** hỗ trợ chụm ngón tay phóng to (pinch-to-zoom) và kéo.
     - Nút **`Sửa`** (mở lại `quick-add` nạp sẵn dữ liệu cũ) và nút **`Xóa`** (yêu cầu xác nhận 1 chạm, tự động ghi Audit Log).
     - Nếu là khoản `advance` đang `pending`: hiện nút **`Đã hoàn`** hoặc **`Đã thanh toán`** ngay trên trang chi tiết.
2. **Nhánh B: Nhật ký hoạt động (`Nhật ký`) — Audit Log**
   - Bộ lọc nhanh: `Tất cả` · `Đã sửa` · `Đã xóa` · `Hoàn / Thanh toán`.
   - Mỗi thẻ Audit Log (`AuditDiffCard`) hiển thị rõ:
     - Huy hiệu hành động: `SỬA` (vàng), `XÓA` (đỏ), `ĐÃ HOÀN` / `ĐÃ THANH TOÁN` (xanh lá), `TẠO MỚI` (xanh dương).
     - Thời gian thao tác chính xác (`03/12/2026 · 14:22:10`).
     - Khối so sánh **Trước -> Sau**:
       - Với `update`: gạch ngang giá trị cũ (`120.000 ₫ · Ăn uống`) -> mũi tên -> giá trị mới (`150.000 ₫ · Đi chợ`) đối chiếu mọi trường thay đổi (số tiền, loại, danh mục, người, ghi chú, ảnh hóa đơn).
       - Với `delete`: hiển thị nguyên khung thông tin giao dịch đã bị xóa (loại, số tiền, danh mục, người, ghi chú, ngày giao dịch gốc) để cả 2 người đối chiếu minh bạch 100%.

---

### 3.4. Tab 3 — Khung Chat AI điền nhanh (`(tabs)/ai-chat.tsx`)

**Trạng thái 1: Chưa cấu hình Gemini API Key**
- Hiển thị thẻ hướng dẫn ngắn gọn, thân thiện (không rườm rà):
  - Tiêu đề: *"Kết nối Trợ lý AI miễn phí"*
  - 3 bước ngắn:
    1. Truy cập Google AI Studio (`aistudio.google.com`) tạo API Key miễn phí.
    2. Dán khóa vào mục Cài đặt của ứng dụng.
    3. Nhắn tin tự nhiên như *"mua rau 35k, ăn tối 120k, An ứng hoàn quỹ"* để AI bóc tách tự động.
  - Nút chính: **`Mở Cài đặt nhập API Key`** (điều hướng thẳng sang Tab 5, tự cuộn tới ô Gemini API Key).

**Trạng thái 2: Đã có API Key — Giao diện Chat & Preview Cards**
- Bong bóng gợi ý nhanh (Quick Prompts) phía trên khung nhập khi cuộc trò chuyện trống:
  - *"Mua rau 35k, ăn tối 120k, An ứng trước hoàn từ quỹ"*
  - *"Bình nạp quỹ 2 triệu tiền ăn tháng 12"*
  - *"Cà phê sáng 65k chi quỹ, tiền điện 480k An trả chia riêng"*
- Khi người dùng gửi tin nhắn -> gọi `geminiParser.ts` -> hiển thị thẻ phản hồi gồm **1 hoặc nhiều Thẻ Xem Trước (`AIPreviewCard`)**:
  - Mỗi thẻ hiển thị đầy đủ trường có thể **chạm sửa inline ngay trên thẻ**:
    - Pill chọn loại: `Chi quỹ` / `Nạp quỹ` / `Ứng (Hoàn quỹ)` / `Ứng (Chia riêng)`
    - Ô số tiền có thể chạm sửa nhanh (`35.000 ₫`)
    - Pill người thực hiện (`An` / `Bình`)
    - Chip danh mục gợi ý (tự match với danh mục hiện có của người dùng trong SQLite)
    - Ô ghi chú & ngày giờ (mặc định `hiện tại`, hỗ trợ AI nhận diện *"hôm qua"*)
  - Nút trên từng thẻ: **`Xác nhận lưu`** (lưu xong thẻ chuyển thành trạng thái `Đã lưu ✓` màu xanh lá, khóa chỉnh sửa để tránh lưu trùng) và **`Bỏ qua`**.
  - Thanh hành động nhóm dưới tin nhắn (khi có `>= 2` thẻ chưa lưu): **`Lưu tất cả (N khoản)`**.
- Nếu mất mạng hoặc API lỗi (rate limit / key sai): hiển thị thẻ lỗi màu `amber` / `expense` rõ nguyên nhân + nút **`Thử lại`** và không làm mất đoạn văn bản người dùng vừa gõ.

---

### 3.5. Tab 4 — Thống kê, Chốt sổ & Xuất dữ liệu (`(tabs)/stats.tsx`)

```text
+--------------------------------------------------+
| Thống kê                     [Xuất / Chia sẻ ^]  |
|                                                  |
| Bộ lọc kỳ:  [   Tuần   |   Tháng   ]             |
|             <   Tháng 12 / 2026   >              |
|                                                  |
| +----------------------+ +---------------------+ |
| | TỔNG NẠP QUỸ         | | TỔNG CHI SINH HOẠT  | |
| | +4.000.000 ₫         | | -2.450.000 ₫        | |
| +----------------------+ +---------------------+ |
| +----------------------+ +---------------------+ |
| | SỐ DƯ CUỐI KỲ / QUỸ  | | CÔNG NỢ / BÙ TRỪ    | |
| | 3.450.000 ₫          | | Quỹ nợ An: 250k     | |
| +----------------------+ +---------------------+ |
|                                                  |
| SO SÁNH ĐÓNG GÓP NẠP QUỸ                         |
| An   [==================        ] 2.500.000 (62%)|
| Bình [===========               ] 1.500.000 (38%)|
|                                                  |
| TỶ TRỌNG CHI THEO DANH MỤC (Donut Chart)         |
|  (  Donut  )   * Ăn uống       48%  1.176.000 ₫  |
|  (  2.45M  )   * Đi chợ        32%    784.000 ₫  |
|                * Điện nước     20%    490.000 ₫  |
|                                                  |
| XU HƯỚNG CHI THEO THỜI GIAN (Bar/Line Chart)     |
|  T2  T3  T4  T5  T6  T7  CN (hoặc Tuần 1..4)     |
|                                                  |
| +----------------------------------------------+ |
| | [  CHỐT SỔ THÁNG 12/2026  ]                  | |
| | Xem lịch sử các tháng đã chốt (3 kỳ)      >  | |
| +----------------------------------------------+ |
+--------------------------------------------------+
```

**Tính năng Chốt sổ tháng (`monthly-closing.tsx`) & Xuất dữ liệu:**
- Khi bấm **`Chốt sổ tháng`**, mở màn hình xem trước bảng tổng kết tháng:
  - Số dư đầu kỳ mang sang, Tổng nạp (An / Bình), Tổng chi quỹ, Tổng đã hoàn từ quỹ, **Số dư cuối kỳ chuyển sang tháng mới**.
  - Các khoản ứng chưa hoàn / chưa thanh toán còn tồn (ghi chú rõ sẽ tiếp tục theo dõi ở tháng sau).
  - Nút **`Xác nhận chốt sổ`** -> lưu snapshot vào `monthly_closings`, khóa chỉnh sửa giao dịch trong tháng đó, tự động đặt `opening_balance` cho tháng mới.
- **Lịch sử tháng đã chốt:** Danh sách `Tháng 11/2026`, `Tháng 10/2026`... chạm vào để xem lại nguyên bản báo cáo đã chốt và xuất lại CSV/tóm tắt của tháng đó bất kỳ lúc nào.
- **Nút `Xuất / Chia sẻ` (Action Sheet):**
  1. **Xuất tệp CSV / Excel:** Tạo tệp `.csv` có UTF-8 BOM (`\uFEFF`), mở bảng Share Sheet gốc iOS (`expo-sharing`) để lưu vào Tệp (Files), gửi qua AirDrop/Zalo/Email hoặc mở bằng Excel/Numbers trên iPhone.
  2. **Sao chép tóm tắt Zalo / Messenger:** Tạo đoạn văn bản định dạng sạch sẽ kèm emoji nhẹ dễ đọc, tự copy vào clipboard (`expo-clipboard`) và hiển thị toast `"Đã sao chép bản tóm tắt!"`.

---

### 3.6. Tab 5 — Cài đặt (`(tabs)/settings.tsx`)

1. **Hồ sơ 2 thành viên:**
   - Ô nhập tên/biệt danh **Người A** (mặc định `Người A`) và **Người B** (mặc định `Người B`). Nút Lưu cập nhật toàn app ngay lập tức.
2. **Giao diện (Light / Dark Mode):**
   - Segmented switcher 3 tùy chọn mượt mà: `Theo hệ thống` | `Sáng (Light)` | `Tối (Dark)` — đổi theme ngay lập tức không cần khởi động lại app.
3. **Cảnh báo số dư quỹ thấp:**
   - Nhập ngưỡng cảnh báo (VD `500.000 ₫`) kèm chip chọn nhanh `300k`, `500k`, `1 triệu`, `2 triệu`, `Tắt (0 ₫)`.
4. **Trợ lý AI (Gemini API):**
   - Ô nhập `Gemini API Key` dạng che ký tự (`secureTextEntry` + nút ẩn/hiện mắt).
   - Chọn model (mặc định `gemini-2.5-flash`, tùy chọn `gemini-2.0-flash`).
   - Nút **`Kiểm tra kết nối`** (gửi prompt ping tối giản để xác thực key hoạt động) và nút **`Xóa Key`**.
   - Link/hướng dẫn 2 dòng cách lấy key miễn phí tại Google AI Studio.
5. **Quản lý danh mục chi tiêu:**
   - Danh sách các danh mục hiện hành kèm icon, chấm màu, số giao dịch đang dùng.
   - Nút **`+ Thêm danh mục`**: nhập tên, chọn icon từ bộ 20+ icon sinh hoạt (`utensils`, `shopping-cart`, `home`, `zap`, `droplets`, `wifi`, `car`, `coffee`, `heart-pulse`, `shirt`, `gift`, `dog`, `gamepad-2`, `package`, `tag`...), chọn màu.
   - Vuốt hoặc chạm để **Sửa** tên/icon/màu hoặc **Xóa** (soft-archive nếu đã có giao dịch gắn với danh mục đó).
6. **An toàn dữ liệu cục bộ (Bổ sung tiện ích):**
   - Sao lưu toàn bộ database & cấu hình (trừ API key) thành file JSON xuất qua Share Sheet, giúp người dùng khi đổi iPhone không bị mất dữ liệu.
