import React from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';
import { Tabs } from 'expo-router';
import { Clock, PieChart, SlidersHorizontal, Sparkles, Wallet } from 'lucide-react-native';
import { useAppStore } from '@/store/useAppStore';
import { resolveTheme } from '@/theme/tokens';

export default function TabsLayout() {
  const themeMode = useAppStore((s) => s.settings.themeMode);
  const systemScheme = useColorScheme();
  const theme = resolveTheme(themeMode, systemScheme);

  const renderTabIcon = (
    focused: boolean,
    iconNode: React.ReactNode
  ) => (
    <View
      style={
        focused
          ? [
              styles.activeGlow,
              {
                shadowColor: theme.neonGlowPrimary,
                shadowOpacity: theme.isDark ? 0.75 : 0.35,
              },
            ]
          : undefined
      }
    >
      {iconNode}
    </View>
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.neonGlowPrimary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: {
          backgroundColor: theme.bgSurface,
          borderTopColor: theme.borderSubtle,
          height: 82,
          paddingTop: 6,
          paddingBottom: 22,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tổng quan',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon(focused, <Wallet size={size} color={color} />),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Lịch sử',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon(focused, <Clock size={size} color={color} />),
        }}
      />
      <Tabs.Screen
        name="ai-chat"
        options={{
          title: 'Chat AI',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon(focused, <Sparkles size={size} color={color} />),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Thống kê',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon(focused, <PieChart size={size} color={color} />),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Cài đặt',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon(focused, <SlidersHorizontal size={size} color={color} />),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  activeGlow: {
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 8,
  },
});
