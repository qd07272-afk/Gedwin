# 01. KIẾN TRÚC KỸ THUẬT TỔNG THỂ (TECHNICAL ARCHITECTURE)

## 1. MỤC TIÊU & NGUYÊN TẮC THIẾT KẾ

Ứng dụng quản lý tiền quỹ cho 2 người được thiết kế theo mô hình **Local-First Mobile Architecture** trên nền tảng **iOS (React Native + Expo)** với 5 nguyên tắc cốt lõi:

1. **Zero-Friction Startup (Vào thẳng màn hình chính):** Không có màn hình Login/Onboarding bắt buộc. Khi khởi chạy lần đầu, ứng dụng tự chạy migration SQLite v1, seed 6 danh mục mặc định và cấu hình 2 thành viên (`Người A`, `Người B`), sau đó mở ngay tab **Tổng quan**.
2. **Offline-First & Deterministic Ledger (Sổ cái tất định cục bộ):** Mọi phép tính số dư quỹ chung, công nợ chờ hoàn và bù trừ ròng 50/50 chạy 100% trên máy bằng số nguyên `INTEGER` (đơn vị VNĐ đồng, không dùng số thực dấu phẩy động) bên trong transaction ACID của SQLite.
3. **Strict Auditability (Minh bạch tuyệt đối):** Không có thao tác `UPDATE` hay `DELETE` giao dịch nào được phép chạy trực tiếp từ UI mà bỏ qua lớp `transactionRepository`. Mọi sửa/xóa đều ghi nguyên trạng `before_json` và `after_json` vào bảng `audit_logs` trong cùng một SQLite transaction.
4. **Thin AI Boundary (Ranh giới AI tách biệt):** Tính năng Chat AI gọi trực tiếp Gemini REST API từ máy khách bằng khóa miễn phí của chính người dùng. Mạng chỉ cần khi gửi tin nhắn AI; kết quả AI trả về **chỉ là bản nháp (Preview Cards)** trong bộ nhớ tạm UI, tuyệt đối không tự động ghi vào SQLite nếu chưa bấm **"Xác nhận lưu"**.
5. **One-Handed iOS Ergonomics (Tối ưu thao tác một tay trên iPhone):** Bộ điều hướng đáy 5 vị trí, nút thêm nhanh nằm ở vùng ngón tay cái dưới màn hình, bàn phím nhập mệnh giá nhanh VNĐ (`20k`–`500k`, `000`) đặt sát cạnh dưới.

---

## 2. STACK CÔNG NGHỆ ĐỀ XUẤT & PHƯƠNG ÁN THAY THẾ

| Tầng | Thư viện / Công nghệ | Phiên bản khuyến nghị (Expo SDK 52/53) | Vai trò |
| --- | --- | --- | --- |
| Runtime & Build | **Expo + React Native + TypeScript** | Expo `~52.0` / React Native `0.76+` / TS `~5.3` | Đa nền tảng iOS-first, chạy ngay bằng Expo Go, đóng gói IPA bằng EAS Build |
| Routing | **`expo-router`** | `~4.0` | Định tuyến dựa trên file (`app/(tabs)/...`, modal sheet `quick-add`, lightbox `receipt/[id]`) |
| Cơ sở dữ liệu | **`expo-sqlite`** | `~15.0` | SQLite đồng bộ/bất đồng bộ hiệu năng cao, hỗ trợ `withTransactionAsync`, `PRAGMA foreign_keys = ON`, `WAL` |
| State Management | **`zustand`** | `^5.0` | Lưu state reactive trên RAM (theme, settings cache, current period filter, draft AI cards) và đồng bộ sau mỗi commit SQLite |
| Lưu trữ Secret | **`expo-secure-store`** | `~14.0` | Mã hóa & lưu `gemini_api_key` vào iOS Keychain |
| Ảnh hóa đơn | **`expo-image-picker`** + **`expo-image-manipulator`** | `~16.0` / `~13.0` | Chụp từ camera hoặc chọn từ Photos; nén ảnh trước khi lưu cục bộ |
| File & Chia sẻ | **`expo-file-system`** + **`expo-sharing`** + **`expo-clipboard`** | `~18.0` / `~13.0` / `~13.0` | Lưu ảnh nội bộ (`documentDirectory/receipts/`), tạo tệp `.csv` UTF-8 BOM, mở iOS Share Sheet, sao chép Zalo/Messenger |
| UI & Icon & Biểu đồ | **`lucide-react-native`** + **`react-native-svg`** + **`react-native-safe-area-context`** + **`expo-haptics`** | Tương thích Expo SDK 52 | Icon vector sắc nét giống app ngân hàng iOS; biểu đồ Donut/Bar SVG nhẹ; phản hồi xúc giác (Haptics) khi bấm phím tiền |
| Chọn ngày giờ | **`@react-native-community/datetimepicker`** | Tương thích Expo SDK 52 | Bộ chọn ngày giờ chuẩn iOS (`spinner` / `compact`) |
| Kiểm thử đơn vị | **`vitest`** (chạy trên Node dev machine) | `^2.1` | Kiểm thử 100% logic kế toán, parser AI và xuất CSV độc lập với thiết bị iOS |

> **Lưu ý triển khai trên iPhone (Không cần Mac):** Cài ứng dụng **Expo Go** miễn phí từ App Store trên iPhone, quét mã QR từ `npx expo start` để sử dụng trực tiếp dữ liệu lưu lâu dài trên SQLite của máy, hoặc dùng **EAS Build Free Tier** (30 builds/tháng trên cloud của Expo) nếu muốn cài bản độc lập qua TestFlight / Ad-Hoc.

---

## 3. SƠ ĐỒ KIẾN TRÚC PHÂN TẦNG (LAYERED ARCHITECTURE)

```mermaid
flowchart TB
    subgraph UI["Tầng Giao diện (Expo Router Screens & Components)"]
        T1["Tổng quan (index.tsx)"]
        T2["Lịch sử & Audit Log (history.tsx)"]
        T3["Chat AI (ai-chat.tsx)"]
        T4["Thống kê & Chốt sổ (stats.tsx)"]
        T5["Cài đặt (settings.tsx)"]
        M1["Modal Nhập Nhanh (quick-add.tsx)"]
        M2["Modal Phóng To Hóa Đơn"]
    end

    subgraph STATE["Tầng Trạng thái (Zustand Store)"]
        ST["useAppStore: settings, categories, activePeriod, summarySnapshot, refreshVersion"]
    end

    subgraph DOMAIN["Tầng Nghiệp vụ & Dịch vụ (Services)"]
        ACC["accountingEngine.ts (Thuần túy - Tính số dư, 50/50, Bù trừ ròng, Chốt tháng)"]
        REPO["transactionRepository.ts (SQLite Transactions + Audit Log + Closing)"]
        AI["geminiParser.ts (Prompt + REST Call + JSON Validation)"]
        EXP["exportService.ts (CSV UTF-8 BOM + Tóm tắt Zalo/Messenger)"]
        IMG["receiptStorage.ts (Nén ảnh + Lưu/Xóa documentDirectory)"]
    end

    subgraph INFRA["Tầng Hạ tầng iOS / Expo"]
        SQL["expo-sqlite (fund_app.db - WAL + FK)"]
        KEY["expo-secure-store (iOS Keychain: gemini_api_key)"]
        FS["expo-file-system (receipts/*.jpg, exports/*.csv)"]
        NET["HTTPS -> generativelanguage.googleapis.com"]
    end

    UI --> STATE
    UI --> REPO
    UI --> AI
    UI --> EXP
    STATE --> REPO
    REPO --> ACC
    REPO --> SQL
    REPO --> IMG
    AI --> KEY
    AI --> NET
    IMG --> FS
    EXP --> FS
```

---

## 4. LUỒNG DỮ LIỆU & PHẢN HỒI GIAO DIỆN (REACTIVE REFRESH FLOW)

Để tránh lỗi dữ liệu lệch giữa 5 tab (ví dụ: bấm **"Đã hoàn"** ở tab Tổng quan thì tab Lịch sử và tab Thống kê phải cập nhật ngay lập tức):

1. Mọi thao tác ghi (tạo/sửa/xóa giao dịch, xác nhận hoàn/thanh toán, chốt sổ tháng, sửa danh mục, đổi tên Người A/B) đều thực thi xong qua `transactionRepository` trong một `withTransactionAsync`.
2. Sau khi commit SQLite thành công, store tăng `dataRevision` (`set((s) => ({ dataRevision: s.dataRevision + 1 }))`) và tính lại ngay `DashboardSummary` cho màn hình chính.
3. Các tab **Lịch sử**, **Thống kê**, **Tổng quan** lắng nghe `dataRevision` (và `activePeriod`) để tải lại snapshot nhẹ từ SQLite (< 10ms với dữ liệu hộ gia đình 2 người vài nghìn giao dịch).
4. **Chính sách xóa ảnh hóa đơn an toàn:** Khi sửa ảnh hóa đơn hoặc xóa giao dịch, tuyệt đối **không** xóa ngay tệp ảnh gốc khỏi đĩa nếu cần phục hồi thông tin hiển thị trong Nhật ký hoạt động, hoặc chỉ đánh dấu tham chiếu; đối với bản thiết kế này:
   - Khi giao dịch bị xóa: ghi đầy đủ thông tin giao dịch vào `audit_logs.before_json`, đồng thời xóa tệp ảnh trên đĩa *chỉ khi* không còn tham chiếu nào (và lưu `had_receipt: true` trong `audit_logs` để tránh rò rỉ dung lượng iPhone).

---

## 5. KIẾN TRÚC BẢO MẬT & QUYỀN RIÊNG TƯ TRÊN iOS

1. **Không Backend, Không Telemetry:** Toàn bộ lịch sử chi tiêu, hóa đơn và tên riêng nằm trọn trong vùng sandbox ứng dụng trên iPhone (`FileSystem.documentDirectory` và thư mục SQLite).
2. **Bảo vệ Gemini API Key:**
   - API Key nhập từ màn hình Cài đặt được lưu bằng `SecureStore.setItemAsync('gemini_api_key', key.trim(), { keychainAccessible: SecureStore.WHEN_UNLOCKED })`.
   - Không ghi API Key vào `settings` trong SQLite, không log API Key ra `console.log`, và không gửi API Key vào file CSV/JSON xuất dữ liệu.
   - URL gọi Gemini truyền key qua header `x-goog-api-key` thay vì query string `?key=...` để tránh lộ key trong log mạng/proxy nội bộ.
3. **Quyền iOS tối thiểu (`app.json`):**
   - `NSCameraUsageDescription`: *"Ứng dụng cần quyền máy ảnh để chụp ảnh hóa đơn chi tiêu đính kèm vào giao dịch."*
   - `NSPhotoLibraryUsageDescription`: *"Ứng dụng cần quyền thư viện ảnh để chọn ảnh hóa đơn chi tiêu hoặc lưu báo cáo."*
   - Không yêu cầu quyền Vị trí, Danh bạ, Microphone hay Theo dõi quảng cáo (IDFA).
4. **An toàn dữ liệu nhập & CSV Injection:**
   - Bộ tạo CSV tự động bọc dấu nháy kép `"..."` với mọi chuỗi có dấu phẩy, xuống dòng hoặc nháy kép, và trung hòa ký tự đầu ô `=`, `+`, `-`, `@` bằng dấu nháy đơn hoặc prefix an toàn khi xuất chuỗi ghi chú người dùng nhập.

---

## 6. CẤU TRÚC THƯ MỤC MÃ NGUỒN ĐỀ XUẤT

```text
two-person-fund-app/
├── app.json                          # Cấu hình Expo iOS, bundleId, quyền camera/photos, UI mode automatic
├── package.json                      # Dependencies tối giản tương thích Expo SDK 52+
├── tsconfig.json                     # TypeScript strict: true, path alias @/*
├── app/                              # Expo Router screens
│   ├── _layout.tsx                   # Root layout: SQLite init, ThemeProvider, SafeAreaProvider
│   ├── quick-add.tsx                 # Modal nhập giao dịch nhanh (Chi quỹ / Nạp quỹ / Ứng trước)
│   ├── transaction/[id].tsx          # Chi tiết giao dịch, sửa, xóa, xem phóng to hóa đơn
│   ├── audit-log.tsx                 # Nhật ký hoạt động (hoặc tích hợp sub-tab trong Lịch sử)
│   ├── monthly-closing.tsx           # Màn hình xem trước & xác nhận Chốt sổ tháng + lịch sử kỳ đã chốt
│   └── (tabs)/
│       ├── _layout.tsx               # Bottom Tab Bar 5 tab + nút Quick-Add nổi bật
│       ├── index.tsx                 # Tab 1: Tổng quan (Số dư, cảnh báo thấp, công nợ A/B, giao dịch gần đây)
│       ├── history.tsx               # Tab 2: Lịch sử giao dịch + Chuyển nhanh Nhật ký minh bạch
│       ├── ai-chat.tsx               # Tab 3: Khung Chat AI (Gemini NLP -> Preview Cards)
│       ├── stats.tsx                 # Tab 4: Thống kê & Biểu đồ + Chốt sổ + Xuất CSV/Zalo
│       └── settings.tsx              # Tab 5: Cài đặt (Tên A/B, Dark Mode, Ngưỡng cảnh báo, API Key, Danh mục)
├── src/
│   ├── types/
│   │   └── domain.ts                 # Enum, Entity, DTO, Accounting Summary, AI Preview Card types
│   ├── db/
│   │   ├── client.ts                 # Singleton SQLite connection + PRAGMA WAL & FK
│   │   ├── schema.ts                 # DDL SQLite bảng, index, seed dữ liệu mặc định
│   │   └── migrations.ts             # Quản lý version schema (`PRAGMA user_version`)
│   ├── services/
│   │   ├── accountingEngine.ts       # Hàm thuần tính toán số dư, 50/50, chờ hoàn, bù trừ ròng, chốt tháng
│   │   ├── transactionRepository.ts  # CRUD giao dịch + Audit Log + Hoàn/Thanh toán + Chốt sổ (ACID)
│   │   ├── categoryRepository.ts     # CRUD danh mục chi tiêu
│   │   ├── settingsRepository.ts     # Đọc/ghi cấu hình app + SecureStore API Key
│   │   ├── geminiParser.ts           # Tạo prompt + gọi Gemini API + parse & validate JSON
│   │   ├── exportService.ts          # Tạo CSV UTF-8 BOM + Bản tóm tắt văn bản Zalo/Messenger
│   │   └── receiptStorage.ts         # Chụp/chọn ảnh, nén JPEG, lưu & dọn file trong documentDirectory
│   ├── store/
│   │   └── useAppStore.ts            # Zustand global reactive state
│   ├── theme/
│   │   └── tokens.ts                 # Bảng màu Light/Dark Modern Banking, typography, spacing
│   ├── utils/
│   │   ├── currency.ts               # Định dạng `150.000 ₫`, parse `35k`/`1 triệu`, thao tác bàn phím 000
│   │   └── date.ts                   # Tính tuần (Thứ 2–CN), tháng (`YYYY-MM`), format giờ VN
│   └── components/
│       ├── BalanceHeroCard.tsx       # Thẻ số dư quỹ lớn phong cách banking
│       ├── LowBalanceBanner.tsx      # Banner cảnh báo dưới ngưỡng
│       ├── SettlementCard.tsx        # Thẻ Quỹ nợ A/B & Bù trừ ròng A <-> B với nút 1 chạm
│       ├── QuickAddSheet.tsx         # Form nhập liệu một tay + phím mệnh giá nhanh
│       ├── AIPreviewCard.tsx         # Thẻ giao dịch xem trước từ AI cho phép sửa inline & Xác nhận lưu
│       ├── ReceiptViewerModal.tsx    # Xem phóng to ảnh hóa đơn (pinch-to-zoom)
│       ├── DonutChartSvg.tsx         # Biểu đồ tỷ trọng chi tiêu danh mục (SVG)
│       ├── TrendBarChartSvg.tsx      # Biểu đồ cột chi tiêu theo ngày/tuần (SVG)
│       └── AuditDiffCard.tsx         # Hiển thị trực quan nội dung trước -> sau trong Audit Log
└── tests/
    ├── accountingEngine.test.ts      # Test 100% logic quỹ, ứng trước, bù trừ ròng, chốt sổ
    ├── geminiParser.test.ts          # Test chuẩn hóa tiếng Việt & schema validation
    └── exportService.test.ts         # Test CSV escaping & mẫu tin nhắn Zalo
```
