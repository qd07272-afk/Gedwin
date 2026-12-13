# TÀI LIỆU THIẾT KẾ HỆ THỐNG — ỨNG DỤNG QUẢN LÝ TIỀN QUỸ 2 NGƯỜI (iOS / EXPO)

Tài liệu này là bộ đặc tả kỹ thuật, cơ sở dữ liệu, giao diện người dùng (UI/UX), mã nguồn tham chiếu hoàn chỉnh và hướng dẫn triển khai cho ứng dụng di động quản lý tiền quỹ chi tiêu sinh hoạt và ăn uống hằng ngày dành cho 2 người trên iPhone (iOS), thiết kế dựa trên toàn bộ yêu cầu tại `prompt_app_qu_n_l_qu_2_ng_i.txt`.

---

## 1. DANH MỤC TÀI LIỆU TRONG DỰ ÁN

| STT | Tệp | Nội dung chính |
| --- | --- | --- |
| 00 | `00_README_INDEX.md` | Tổng quan bộ tài liệu, ma trận truy vết yêu cầu (RTM), quyết định kiến trúc cốt lõi |
| 01 | `01_TECHNICAL_ARCHITECTURE.md` | Kiến trúc tổng thể React Native (Expo), luồng dữ liệu offline-first, bảo mật API Key, cấu trúc thư mục |
| 02 | `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` | Thiết kế SQLite DDL hoàn chỉnh, công thức kế toán 50/50 & quỹ chung, state machine ứng trước, Audit Log, Chốt sổ tháng |
| 03 | `03_UI_UX_AND_SCREEN_SPECS.md` | Design System (Modern Banking iOS, Light/Dark Mode), bảng màu ngữ nghĩa, typography, wireframe & đặc tả 5 tab + modal |
| 04 | `04_SOURCE_CODE_STRUCTURE_AND_CORE_MODULES.md` | Cấu hình Expo (`package.json`, `app.json`), kiểu miền, SQLite schema, `accountingEngine`, `transactionRepository`, `geminiParser`, `exportService`, `QuickAddSheet`, `AIPreviewCard` |
| 04B | `04B_UI_STORE_AND_REPOSITORY_MODULES.md` | Quản lý danh mục (`categoryRepository`), cài đặt (`settingsRepository`), `useAppStore`, phóng to hóa đơn (`ReceiptViewerModal`), `AuditDiffCard`, biểu đồ SVG |
| 05 | `05_AI_PROMPT_SPEC_AND_TEST_CASES.md` | Đặc tả prompt Gemini API, JSON Schema parser tiếng Việt, bộ test nghiệp vụ & edge cases toàn diện |
| 06 | `06_IOS_EXPO_DEPLOYMENT_GUIDE.txt` | Hướng dẫn khởi tạo dự án Expo, lấy Gemini API Key miễn phí, chạy trên iPhone qua Expo Go và build IPA qua EAS |
| 07 | `07_SCHEMA_AND_SPEC_VERIFICATION.txt` | Biên bản kiểm tra chéo (cross-check) toàn bộ bảng, enum, công thức, giao diện và độ phủ 100% yêu cầu |

---

## 2. QUYẾT ĐỊNH KIẾN TRÚC TỐI ƯU (SUMMARY)

| Hạng mục | Lựa chọn kỹ thuật | Lý do tối ưu cho iPhone & yêu cầu 2 người |
| --- | --- | --- |
| Framework di động | **React Native (Expo SDK 52+) + TypeScript (Strict)** | Chạy thử tức thì trên iPhone qua Expo Go không cần Mac ngay lập tức; build `.ipa` sạch qua EAS Build |
| Điều hướng | **Expo Router v4** (Bottom Tabs + Modal Sheet) | Hỗ trợ chuẩn native iOS transitions, deep-link nội bộ, 5 tab + nút Quick-Add nổi bật |
| Lưu trữ cục bộ | **SQLite (`expo-sqlite`)** + WAL mode | Đảm bảo ACID transaction cho công thức quỹ + bù trừ + audit log + chốt sổ tháng |
| Lưu trữ nhạy cảm | **`expo-secure-store`** (iOS Keychain) | Lưu Gemini API Key an toàn bằng Keychain gốc iOS, không lưu plain text trong SQLite/AsyncStorage |
| Tệp ảnh hóa đơn | **`expo-image-picker` + `expo-image-manipulator` + `expo-file-system`** | Chụp/chọn ảnh, nén JPEG tối ưu dung lượng (max width 1280px, quality 0.75), lưu ổn định trong `documentDirectory/receipts/` |
| Biểu đồ thống kê | **`react-native-svg`** (Custom Lightweight Chart Components) | Nhẹ, ổn định tuyệt đối trên Expo Go iOS, kiểm soát hoàn toàn Dark Mode và touch tooltip |
| Trợ lý Chat AI | **Google Gemini REST API (`gemini-2.5-flash`)** (`responseMimeType: application/json`) | Miễn phí trong hạn mức Free Tier, không cần backend trung gian, parse đa giao dịch tiếng Việt chuẩn JSON |
| Xuất báo cáo | **`expo-file-system` + `expo-sharing` + `expo-clipboard`** | Xuất CSV chuẩn UTF-8 BOM (mở đúng tiếng Việt trên Excel iOS/Windows), Share Sheet gốc iOS, sao chép tóm tắt Zalo/Messenger |
| Kiểm thử logic | **Vitest / Jest** trên tầng thuần TypeScript (`accountingEngine`, `geminiParser`, `exportService`) | Tách rời logic tính tiền khỏi React UI và SQLite driver để test tự động 100% nghiệp vụ |

---

## 3. MA TRẬN TRUY VẾT YÊU CẦU (REQUIREMENT TRACEABILITY MATRIX)

| Mã | Yêu cầu từ đặc tả (`prompt_app_qu_n_l_qu_2_ng_i.txt`) | Thiết kế & Triển khai tại |
| --- | --- | --- |
| R1.1 | App iOS React Native (Expo), mở vào thẳng màn hình chính, không đăng nhập | `01_TECHNICAL_ARCHITECTURE.md` §1–3; `03_UI_UX_AND_SCREEN_SPECS.md` §3 |
| R1.2 | Lưu cục bộ 100% (SQLite), chỉ cần mạng khi dùng Chat AI | `01_TECHNICAL_ARCHITECTURE.md` §2, §5; `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` §1 |
| R2.1 | Chia đều mặc định 50/50 giữa 2 người (tên tùy chỉnh, mặc định "Người A", "Người B") | `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` §2.1, §3; `04_SOURCE_CODE...md` (`accountingEngine.ts`) |
| R2.2 | Giao dịch 1: Nạp tiền vào quỹ chung (người nạp, tiền, ngày giờ, ghi chú -> cộng quỹ) | `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` §3.1; `04_SOURCE_CODE...md` (`transactionRepository.ts`) |
| R2.3 | Giao dịch 2: Chi trực tiếp từ quỹ chung (tiền, danh mục, người chi, ngày giờ, ghi chú, ảnh hóa đơn -> trừ quỹ) | `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` §3.2; `03_UI_UX_AND_SCREEN_SPECS.md` §4.2 |
| R2.4 | Giao dịch 3a: Ứng trước - Hoàn lại từ quỹ ("Quỹ đang nợ [Người ứng] [Số tiền]", nút "Đã hoàn" -> trừ quỹ) | `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` §3.3, §4; `03_UI_UX_AND_SCREEN_SPECS.md` §4.1 |
| R2.5 | Giao dịch 3b: Ứng trước - Chia riêng 50/50 ("[Người còn lại] cần trả [Người ứng] [50%]", bù trừ ròng, "Đã thanh toán") | `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` §3.4, §4; `04_SOURCE_CODE...md` (`accountingEngine.ts`) |
| R3.1 | Nhập thủ công siêu nhanh: nút mệnh giá `20k`–`500k` + `000`, format `150.000 ₫`, camera/thư viện & phóng to hóa đơn | `03_UI_UX_AND_SCREEN_SPECS.md` §4.2; `04_SOURCE_CODE...md` (`QuickAddSheet.tsx`, `currency.ts`) |
| R3.2 | Khung Chat AI (Gemini API Key miễn phí, hướng dẫn khi chưa có key, đa khoản tự nhiên -> Preview Cards sửa nhanh & "Xác nhận lưu") | `01_TECHNICAL_ARCHITECTURE.md` §5; `04_SOURCE_CODE...md` (`geminiParser.ts`, `AIPreviewCard.tsx`); `05_AI_PROMPT_SPEC_AND_TEST_CASES.md` |
| R3.3 | Quản lý danh mục chi tiêu (mặc định 6+ danh mục có icon, thêm/sửa/xóa danh mục) | `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` §2.2; `03_UI_UX_AND_SCREEN_SPECS.md` §4.6 |
| R3.4 | Thống kê & Biểu đồ: lọc Tuần/Tháng, KPI tổng quan, Pie/Donut danh mục, Bar/Line theo thời gian, so sánh nạp quỹ A vs B | `03_UI_UX_AND_SCREEN_SPECS.md` §4.4; `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` §6 |
| R3.5 | Nhật ký hoạt động (Audit Log): lưu mọi sửa/xóa kèm thời gian, nội dung trước và sau | `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` §2.4, §5; `03_UI_UX_AND_SCREEN_SPECS.md` §4.3 |
| R3.6 | Cảnh báo số dư quỹ thấp: cài đặt ngưỡng (VD `500.000 ₫`), banner nổi bật tại màn hình chính | `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` §2.1, §3.5; `03_UI_UX_AND_SCREEN_SPECS.md` §4.1 |
| R3.7 | Chốt sổ cuối tháng (tổng hợp + chuyển số dư đầu kỳ tháng mới + lưu lịch sử tháng cũ) & Xuất CSV/Excel + Tóm tắt Zalo/Messenger | `02_DATABASE_SCHEMA_AND_ACCOUNTING.md` §6; `04_SOURCE_CODE...md` (`exportService.ts`) |
| R3.8 | Cài đặt: tên 2 người, Light/Dark Mode, ngưỡng cảnh báo, Gemini API Key, quản lý danh mục | `03_UI_UX_AND_SCREEN_SPECS.md` §4.6 |
| R4.1 | UI/UX Modern Banking iOS, Light/Dark Mode mượt mà, màu ngữ nghĩa Xanh lá / Đỏ-Cam / Hổ phách, 5 tab + thao tác 1 tay | `03_UI_UX_AND_SCREEN_SPECS.md` §1–3; `04_SOURCE_CODE...md` (`tokens.ts`) |
