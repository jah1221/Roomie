import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps } from 'react-native';

import { layout, radii, spacing, typography, useRoomieTheme } from '@/theme';

export type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  loading?: boolean;
  loadingLabel?: string;
};

function Button({
  label, loading = false, loadingLabel = label, disabled = false, style,
  onFocus, onBlur, onHoverIn, onHoverOut, accessibilityState, accessibilityLabel,
  variant, ...props
}: ButtonProps & { variant: 'primary' | 'secondary' | 'text' }) {
  const { colors } = useRoomieTheme();
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const blocked = disabled || loading;
  const foreground = blocked ? colors.onDisabled : variant === 'primary' ? colors.onPrimary : colors.text;

  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (loading ? loadingLabel : label)}
      accessibilityState={{ ...accessibilityState, disabled: blocked, busy: loading }}
      disabled={blocked}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      onHoverIn={(event) => { setHovered(true); onHoverIn?.(event); }}
      onHoverOut={(event) => { setHovered(false); onHoverOut?.(event); }}
      style={(state) => [
        styles.button,
        {
          backgroundColor: blocked ? colors.disabled : variant === 'primary'
            ? (state.pressed || hovered ? colors.primaryPressed : colors.primary)
            : (state.pressed || hovered ? colors.secondaryPressed : variant === 'text' ? 'transparent' : colors.card),
          borderColor: focused && !blocked
            ? (variant === 'primary' ? colors.onPrimary : colors.focus)
            : variant === 'secondary' ? colors.inputBorder : 'transparent',
        },
        typeof style === 'function' ? style(state) : style,
      ]}>
      {loading && <ActivityIndicator color={foreground} accessible={false} />}
      <Text style={[styles.label, { color: foreground }]}>{loading ? loadingLabel : label}</Text>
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
    minHeight: layout.touchTarget, minWidth: layout.touchTarget,
    paddingHorizontal: spacing.xl, paddingVertical: spacing.md,
    borderRadius: radii.control, borderWidth: 2,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
  },
  label: { ...typography.label, flexShrink: 1, textAlign: 'center' },
});
