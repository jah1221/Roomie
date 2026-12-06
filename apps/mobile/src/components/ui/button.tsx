import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
} from 'react-native';

import { layout, radii, spacing, typography, useRoomieTheme } from '@/theme';

export type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  loading?: boolean;
  loadingLabel?: string;
  size?: 'md' | 'sm';
};

const webPrimaryClay =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 8px 18px rgba(221, 176, 47, 0.34), inset 0 2px 3px rgba(255, 255, 255, 0.55), inset 0 -3px 5px rgba(168, 124, 10, 0.18)',
      } as object)
    : undefined;

const webSecondaryClay =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 6px 14px rgba(139, 115, 85, 0.08), inset 0 2px 3px rgba(255, 255, 255, 0.95), inset 0 -2px 4px rgba(139, 115, 85, 0.06)',
      } as object)
    : undefined;

function Button({
  label,
  loading = false,
  loadingLabel = label,
  disabled = false,
  size = 'md',
  style,
  onFocus,
  onBlur,
  onHoverIn,
  onHoverOut,
  accessibilityState,
  accessibilityLabel,
  variant,
  ...props
}: ButtonProps & { variant: 'primary' | 'secondary' | 'text' }) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const blocked = disabled || loading;
  const foreground = blocked
    ? colors.onDisabled
    : variant === 'primary'
      ? colors.onPrimary
      : colors.text;

  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (loading ? loadingLabel : label)}
      accessibilityState={{ ...accessibilityState, disabled: blocked, busy: loading }}
      disabled={blocked}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      onHoverIn={(event) => {
        setHovered(true);
        onHoverIn?.(event);
      }}
      onHoverOut={(event) => {
        setHovered(false);
        onHoverOut?.(event);
      }}
      style={(state) => [
        styles.button,
        size === 'sm' && styles.buttonSm,
        !isDark && variant === 'primary' && !blocked && styles.primaryShadow,
        !isDark && variant === 'primary' && !blocked && webPrimaryClay,
        !isDark && variant === 'secondary' && !blocked && styles.secondaryShadow,
        !isDark && variant === 'secondary' && !blocked && webSecondaryClay,
        {
          backgroundColor: blocked
            ? colors.disabled
            : variant === 'primary'
              ? state.pressed || hovered
                ? colors.primaryPressed
                : colors.primary
              : state.pressed || hovered
                ? colors.secondaryPressed
                : variant === 'text'
                  ? 'transparent'
                  : colors.card,
          borderColor:
            focused && !blocked
              ? variant === 'primary'
                ? colors.onPrimary
                : colors.focus
              : variant === 'secondary'
                ? colors.pillBorder
                : 'transparent',
          transform: state.pressed && !blocked ? [{ scale: 0.97 }] : undefined,
        },
        typeof style === 'function' ? style(state) : style,
      ]}>
      {loading && <ActivityIndicator size="small" color={foreground} accessible={false} />}
      <Text
        numberOfLines={size === 'sm' ? 1 : undefined}
        style={[
          size === 'sm' ? styles.labelSm : styles.label,
          { color: foreground },
        ]}>
        {loading ? loadingLabel : label}
      </Text>
    </Pressable>
  );
}

export function PrimaryButton(props: ButtonProps) {
  return <Button {...props} variant="primary" />;
}

export function SecondaryButton(props: ButtonProps) {
  return <Button {...props} variant="secondary" />;
}

export function TextButton(props: ButtonProps) {
  return <Button {...props} variant="text" />;
}

const styles = StyleSheet.create({
  button: {
    minHeight: layout.touchTarget + 2,
    minWidth: layout.touchTarget,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonSm: {
    minHeight: 40,
    minWidth: 40,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
  primaryShadow: {
    shadowColor: '#C59A1D',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  secondaryShadow: {
    shadowColor: '#8B7355',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  label: { ...typography.label, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  labelSm: { ...typography.supporting, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
});
