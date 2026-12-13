import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { AppThemeTokens } from '@/theme/tokens';

export type NeonVariant = 'primary' | 'positive' | 'expense' | 'amber' | 'violet';
export type NeonSize = 'xs' | 'sm' | 'md' | 'lg';

interface NeonButtonProps {
  theme: AppThemeTokens;
  title?: string;
  icon?: React.ReactNode;
  variant?: NeonVariant;
  size?: NeonSize;
  circleSize?: number;
  disabled?: boolean;
  haptic?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

function getPalette(theme: AppThemeTokens, variant: NeonVariant): {
  colors: [string, string];
  glow: string;
} {
  switch (variant) {
    case 'positive':
      return { colors: theme.neonPositive, glow: theme.neonGlowPositive };
    case 'expense':
      return { colors: theme.neonExpense, glow: theme.neonGlowExpense };
    case 'amber':
      return { colors: theme.neonAmber, glow: theme.neonGlowAmber };
    case 'violet':
      return { colors: theme.neonViolet, glow: theme.neonGlowViolet };
    default:
      return { colors: theme.neonPrimary, glow: theme.neonGlowPrimary };
  }
}

const SIZE_STYLES: Record<NeonSize, { py: number; px: number; radius: number; font: number }> = {
  xs: { py: 6, px: 11, radius: 999, font: 12 },
  sm: { py: 9, px: 13, radius: 12, font: 13 },
  md: { py: 13, px: 16, radius: 14, font: 14 },
  lg: { py: 16, px: 20, radius: 16, font: 16 },
};

export function NeonButton({
  theme,
  title,
  icon,
  variant = 'primary',
  size = 'md',
  circleSize,
  disabled = false,
  haptic = true,
  onPress,
  style,
  textStyle,
  accessibilityLabel,
}: NeonButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const { colors, glow } = getPalette(theme, variant);
  const sz = SIZE_STYLES[size];
  const radius = circleSize ? circleSize / 2 : sz.radius;

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: 0.94,
      useNativeDriver: true,
      speed: 40,
      bounciness: 6,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 28,
      bounciness: 10,
    }).start();
  };

  const handlePress = () => {
    if (disabled) return;
    if (haptic) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress();
  };

  return (
    <Animated.View
      style={[
        {
          transform: [{ scale }],
          shadowColor: glow,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: disabled ? 0 : theme.isDark ? 0.65 : 0.36,
          shadowRadius: theme.isDark ? 14 : 9,
          elevation: disabled ? 0 : 8,
          borderRadius: radius,
          opacity: disabled ? 0.55 : 1,
        },
        circleSize ? { width: circleSize, height: circleSize } : undefined,
        style,
      ]}
    >
      <Pressable
        disabled={disabled}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        accessibilityLabel={accessibilityLabel ?? title}
        style={[
          { borderRadius: radius, overflow: 'hidden' },
          circleSize ? { width: circleSize, height: circleSize } : undefined,
        ]}
      >
        <LinearGradient
          colors={colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.gradient,
            circleSize
              ? { width: circleSize, height: circleSize, borderRadius: radius }
              : { paddingVertical: sz.py, paddingHorizontal: sz.px, borderRadius: radius },
          ]}
        >
          <View style={styles.innerGloss} pointerEvents="none" />
          <View style={styles.content}>
            {icon}
            {title !== undefined && (
              <Text style={[styles.text, { fontSize: sz.font }, textStyle]}>{title}</Text>
            )}
          </View>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  gradient: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.34)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  innerGloss: {
    position: 'absolute',
    top: 1,
    left: 6,
    right: 6,
    height: '42%',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  text: {
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.2,
    textShadowColor: 'rgba(0,0,0,0.22)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
