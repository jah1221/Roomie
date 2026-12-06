import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { layout, palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

export type TextFieldProps = ComponentProps<typeof TextInput> & {
  label: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  trailingAccessory?: ReactNode;
};

const webInsetClay =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          'inset 0 2px 6px rgba(139, 115, 85, 0.09), inset 0 -1px 2px rgba(255, 255, 255, 0.9)',
        outlineStyle: 'none',
      } as object)
    : undefined;

const webFocusedClay =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 0 0 3px rgba(244, 197, 66, 0.28), inset 0 2px 4px rgba(139, 115, 85, 0.06)',
        outlineStyle: 'none',
      } as object)
    : undefined;

export function TextField({
  label,
  hint,
  error,
  disabled = false,
  editable = true,
  style,
  onFocus,
  onBlur,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  nativeID,
  ref,
  trailingAccessory,
  ...props
}: TextFieldProps) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  const [focused, setFocused] = useState(false);
  const id = useId();
  const blocked = disabled || !editable;
  const message = error || hint;

  return (
    <View style={styles.field}>
      <Text style={[typography.label, { color: colors.text }]} nativeID={`${id}-label`}>
        {label}
      </Text>
      <View style={styles.controlRow}>
        <TextInput
          {...props}
          ref={ref}
          nativeID={nativeID ?? id}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={
            [accessibilityHint, error ? `Error: ${error}` : hint].filter(Boolean).join('. ') ||
            undefined
          }
          accessibilityState={{ ...accessibilityState, disabled: blocked }}
          aria-invalid={Boolean(error)}
          aria-describedby={message ? `${id}-message` : undefined}
          editable={!blocked}
          placeholderTextColor={colors.textSecondary}
          selectionColor={colors.focus}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            styles.flexibleInput,
            !isDark && (focused ? webFocusedClay : webInsetClay),
            {
              color: blocked ? colors.onDisabled : colors.text,
              backgroundColor: blocked
                ? colors.disabled
                : focused
                  ? colors.card
                  : colors.surfaceSubtle,
              borderColor: error ? colors.error : focused ? palette.yellow : colors.border,
            },
            style,
          ]}
        />
        {trailingAccessory}
      </View>
      {Boolean(message) && (
        <Text
          nativeID={`${id}-message`}
          accessibilityLiveRegion={error ? 'polite' : 'none'}
          style={[typography.supporting, { color: error ? colors.error : colors.textSecondary }]}>
          {error ? `Error: ${error}` : hint}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs + 2 },
  controlRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flexibleInput: { flex: 1, minWidth: 0 },
  input: {
    ...typography.body,
    minHeight: layout.touchTarget + 2,
    borderWidth: 1.5,
    borderRadius: radii.control,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
});
