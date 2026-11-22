import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { layout, radii, spacing, typography, useRoomieTheme } from '@/theme';

export type TextFieldProps = ComponentProps<typeof TextInput> & {
  label: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  trailingAccessory?: ReactNode;
};

export function TextField({
  label, hint, error, disabled = false, editable = true, style, onFocus, onBlur,
  accessibilityLabel, accessibilityHint, accessibilityState, nativeID, ref, trailingAccessory, ...props
}: TextFieldProps) {
  const { colors } = useRoomieTheme();
  const [focused, setFocused] = useState(false);
  const id = useId();
  const blocked = disabled || !editable;
  const message = error || hint;
  return (
    <View style={styles.field}>
      <Text style={[typography.label, { color: colors.text }]} nativeID={`${id}-label`}>{label}</Text>
      <View style={styles.controlRow}>
      <TextInput
        {...props}
        ref={ref}
        nativeID={nativeID ?? id}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={[accessibilityHint, error ? `Error: ${error}` : hint].filter(Boolean).join('. ') || undefined}
        accessibilityState={{ ...accessibilityState, disabled: blocked }}
        aria-invalid={Boolean(error)}
        aria-describedby={message ? `${id}-message` : undefined}
        editable={!blocked}
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.focus}
        onFocus={(event) => { setFocused(true); onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        style={[
          styles.input,
          styles.flexibleInput,
          {
            color: blocked ? colors.onDisabled : colors.text,
            backgroundColor: blocked ? colors.disabled : colors.card,
            borderColor: error ? colors.error : focused ? colors.focus : colors.inputBorder,
          },
          style,
        ]}
      />
      {trailingAccessory}
      </View>
      {Boolean(message) && (
        <Text nativeID={`${id}-message`} accessibilityLiveRegion={error ? 'polite' : 'none'}
          style={[typography.supporting, { color: error ? colors.error : colors.textSecondary }]}>
          {error ? `Error: ${error}` : hint}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  controlRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flexibleInput: { flex: 1, minWidth: 0 },
  input: {
    ...typography.body, minHeight: layout.touchTarget,
    borderWidth: 2, borderRadius: radii.control,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
});
