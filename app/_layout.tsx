import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAppStore } from '@/store/useAppStore';
import { resolveTheme } from '@/theme/tokens';

export default function RootLayout() {
  const initialized = useAppStore((s) => s.initialized);
  const initError = useAppStore((s) => s.initError);
  const themeMode = useAppStore((s) => s.settings.themeMode);
  const bootstrap = useAppStore((s) => s.bootstrap);

  const systemScheme = useColorScheme();
  const theme = resolveTheme(themeMode, systemScheme);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  if (!initialized) {
    return (
      <SafeAreaProvider>
        <StatusBar style={theme.isDark ? 'light' : 'dark'} />
        <View style={[styles.loaderWrap, { backgroundColor: theme.bgCanvas }]}>
          {initError ? (
            <>
              <Text style={[styles.errorText, { color: theme.expense }]}>{initError}</Text>
              <Pressable
                onPress={() => {
                  void bootstrap();
                }}
                style={[styles.retryBtn, { backgroundColor: theme.brandPrimary }]}
              >
                <Text style={styles.retryText}>Thử lại</Text>
              </Pressable>
            </>
          ) : (
            <>
              <ActivityIndicator size="large" color={theme.brandPrimary} />
              <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
                Đang mở sổ quỹ...
              </Text>
            </>
          )}
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.bgCanvas },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="quick-add"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen name="transaction/[id]" />
        <Stack.Screen name="monthly-closing" />
      </Stack>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loaderWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  loadingText: { fontSize: 14, fontWeight: '500' },
  errorText: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  retryBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
});
