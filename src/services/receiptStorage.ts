import { Directory, File, Paths } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const RECEIPTS_SUBDIR = 'receipts';

/** Ghép thư mục Documents của thiết bị với đường dẫn tương đối lưu trong SQLite */
export function resolveReceiptUri(receiptUri: string | null): string | null {
  if (!receiptUri) return null;
  const trimmed = receiptUri.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }

  const segments = trimmed.replace(/^\/+/, '').split('/').filter(Boolean);
  if (segments.length === 0) return null;
  return new File(Paths.document, ...segments).uri;
}

/** Nén ảnh hóa đơn JPEG và trả về đường dẫn tương đối `receipts/<filename>.jpg` */
export async function saveReceiptImage(sourceUri: string): Promise<string> {
  const receiptsDir = new Directory(Paths.document, RECEIPTS_SUBDIR);
  receiptsDir.create({ intermediates: true, idempotent: true });

  const manipulated = await ImageManipulator.manipulateAsync(
    sourceUri,
    [{ resize: { width: 1280 } }],
    { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG }
  );

  const suffix = Math.floor(Math.random() * 10_000)
    .toString()
    .padStart(4, '0');
  const filename = `receipt_${Date.now()}_${suffix}.jpg`;
  const relativePath = `${RECEIPTS_SUBDIR}/${filename}`;

  const sourceFile = new File(manipulated.uri);
  const destFile = new File(receiptsDir, filename);
  await sourceFile.copy(destFile, { overwrite: true });

  return relativePath;
}

/** Xóa tệp ảnh cục bộ an toàn khi gỡ ảnh hoặc xóa giao dịch */
export async function deleteReceiptFile(receiptUri: string | null): Promise<void> {
  if (!receiptUri || !receiptUri.startsWith(`${RECEIPTS_SUBDIR}/`)) {
    return;
  }
  const fullUri = resolveReceiptUri(receiptUri);
  if (!fullUri) return;
  try {
    const file = new File(fullUri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Bỏ qua lỗi xóa tệp đã không còn tồn tại
  }
}

export async function pickAndSaveReceipt(fromCamera: boolean): Promise<string | null> {
  const permission = fromCamera
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    throw new Error('PERMISSION_DENIED');
  }

  const result = fromCamera
    ? await ImagePicker.launchCameraAsync({ quality: 0.85 })
    : await ImagePicker.launchImageLibraryAsync({ quality: 0.85 });

  if (result.canceled || !result.assets[0]) {
    return null;
  }

  return saveReceiptImage(result.assets[0].uri);
}
