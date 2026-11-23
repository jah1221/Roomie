import { useEffect, useId, useState, type ComponentRef, type RefObject } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { radii, spacing, typography, useRoomieTheme } from '@/theme';

export function OtpInput({ value, onChange, disabled, error, inputRef }: {
  value: string; onChange: (value: string) => void; disabled: boolean; error: string;
  inputRef: RefObject<ComponentRef<typeof TextInput> | null>;
}) {
  const { colors } = useRoomieTheme();
  const id = useId();
  const [focused, setFocused] = useState(false);
  const [selection, setSelection] = useState(0);
  const active = Math.min(selection, 5);
  useEffect(() => { if (error && !disabled) inputRef.current?.focus(); }, [error, disabled, inputRef]);

  return <View style={styles.field}>
    <Text style={[typography.label, { color: colors.text }]}>Six-digit demo code</Text>
    <View style={styles.entry}>
      <View testID="otp-boxes" style={styles.boxes} pointerEvents="none"
        accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 6 }, (_, index) => <View key={index} testID={`otp-box-${index}`}
          style={[styles.box, {
            borderColor: error ? colors.error : focused && active === index ? colors.focus : colors.inputBorder,
            backgroundColor: disabled ? colors.disabled : colors.card,
            borderWidth: focused && active === index ? 2 : 1,
          }]}>
          <Text style={[typography.title, { color: colors.text }]}>{value[index] ?? ''}</Text>
        </View>)}
      </View>
      <TextInput ref={inputRef} value={value} onChangeText={(next) => {
        const digits = next.replace(/[^0-9]/g, '').slice(0, 6);
        setSelection(digits.length); onChange(digits);
      }}
        testID="otp-input" accessibilityLabel="Six-digit demo code"
        accessibilityHint={error || 'Type or paste six digits. Verification starts automatically. Demo code: 123456.'}
        accessibilityState={{ disabled, busy: disabled }} aria-invalid={Boolean(error)}
        aria-describedby={`${id}-message`} editable={!disabled}
        inputMode="numeric" keyboardType="number-pad" autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
        textContentType={Platform.OS === 'ios' ? 'oneTimeCode' : undefined}
        autoCorrect={false} autoCapitalize="none" maxLength={32} caretHidden
        selectionColor="transparent" underlineColorAndroid="transparent"
        onSelectionChange={(event) => setSelection(event.nativeEvent.selection.start)}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={styles.input} />
    </View>
    <Text nativeID={`${id}-message`} accessibilityLiveRegion={error ? 'polite' : 'none'}
      style={[typography.supporting, { color: error ? colors.error : colors.textSecondary }]}>
      {error || 'Type or paste all six digits. We will check the demo code automatically.'}
    </Text>
  </View>;
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  entry: { position: 'relative' },
  boxes: { flexDirection: 'row', gap: spacing.xs },
  box: { flex: 1, minWidth: 0, minHeight: 56, borderRadius: radii.control, alignItems: 'center', justifyContent: 'center' },
  input: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', color: 'transparent', backgroundColor: 'transparent', fontSize: 1, padding: 0 },
});
