import { randomUUID } from 'node:crypto';
import { vi } from 'vitest';

vi.mock('expo-crypto', () => ({
  randomUUID: () => randomUUID(),
}));

vi.mock('expo-clipboard', () => ({
  setStringAsync: vi.fn(async () => true),
}));

vi.mock('expo-file-system', () => {
  function joinUri(...parts: Array<string | { uri: string }>): string {
    const resolved = parts.map((p) => (typeof p === 'string' ? p : p.uri));
    const first = resolved[0] ?? '';
    const rest = resolved.slice(1).map((s) => s.replace(/^\/+|\/+$/g, '')).filter(Boolean);
    if (rest.length === 0) return first;
    const base = first.replace(/\/+$/, '');
    return `${base}/${rest.join('/')}`;
  }

  class MockDirectory {
    uri: string;
    exists = true;
    constructor(...uris: Array<string | { uri: string }>) {
      this.uri = joinUri(...uris);
    }
    create(): void {}
    delete(): void {}
  }

  class MockFile {
    uri: string;
    exists = false;
    constructor(...uris: Array<string | { uri: string }>) {
      this.uri = joinUri(...uris);
    }
    create(): void {
      this.exists = true;
    }
    async write(): Promise<void> {}
    async copy(): Promise<void> {}
    delete(): void {
      this.exists = false;
    }
  }

  return {
    Directory: MockDirectory,
    File: MockFile,
    Paths: {
      document: new MockDirectory('file:///mock-documents/'),
      cache: new MockDirectory('file:///mock-cache/'),
    },
  };
});

vi.mock('expo-sharing', () => ({
  isAvailableAsync: vi.fn(async () => false),
  shareAsync: vi.fn(async () => undefined),
}));

vi.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    WHEN_UNLOCKED: 'WHEN_UNLOCKED',
    getItemAsync: vi.fn(async (k: string) => store.get(k) ?? null),
    setItemAsync: vi.fn(async (k: string, v: string) => {
      store.set(k, v);
    }),
    deleteItemAsync: vi.fn(async (k: string) => {
      store.delete(k);
    }),
  };
});

vi.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  manipulateAsync: vi.fn(async (uri: string) => ({ uri })),
}));

vi.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: vi.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: vi.fn(async () => ({ granted: true })),
  launchCameraAsync: vi.fn(async () => ({ canceled: true, assets: [] })),
  launchImageLibraryAsync: vi.fn(async () => ({ canceled: true, assets: [] })),
}));
