import { useEffect, useId, useState, type ComponentRef, type RefObject } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

const webInsetBox =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          'inset 0 2px 5px rgba(139, 115, 85, 0.09), inset 0 -1px 2px rgba(255, 255, 255, 0.92)',
      } as object)
    : undefined;

const webFocusedBox =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 0 0 3px rgba(244, 197, 66, 0.30), inset 0 2px 4px rgba(139, 115, 85, 0.05)',
      } as object)
    : undefined;

export function OtpInput({
  value,
  onChange,
  disabled,
  error,
  inputRef,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  error: string;
  inputRef: RefObject<ComponentRef<typeof TextInput> | null>;
}) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  const id = useId();
  const [focused, setFocused] = useState(false);
  const [selection, setSelection] = useState(0);
  const active = Math.min(selection, 5);

  useEffect(() => {
    if (error && !disabled) inputRef.current?.focus();
  }, [error, disabled, inputRef]);

  return (
    <View style={styles.field}>
      <Text style={[typography.label, { color: colors.text }]}>Verification code</Text>
      <View style={styles.entry}>
        <View
          testID="otp-boxes"
          style={styles.boxes}
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {Array.from({ length: 6 }, (_, index) => {
            const isCurrent = focused && active === index;
            const hasDigit = Boolean(value[index]);
            return (
              <View
                key={index}
                testID={`otp-box-${index}`}
                style={[
                  styles.box,
                  !isDark && (isCurrent ? webFocusedBox : webInsetBox),
                  {
                    borderColor: error
                      ? colors.error
                      : isCurrent
                        ? palette.yellow
                        : hasDigit
                          ? colors.clayBorder
                          : colors.border,
                    backgroundColor: disabled
                      ? colors.disabled
                      : isCurrent || hasDigit
                        ? colors.card
                        : colors.surfaceSubtle,
                    borderWidth: isCurrent ? 2 : 1.5,
                  },
                ]}>
                <Text style={[typography.title, styles.digit, { color: colors.text }]}>
                  {value[index] ?? ''}
                </Text>
              </View>
            );
          })}
        </View>
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={(next) => {
            const digits = next.replace(/[^0-9]/g, '').slice(0, 6);
            setSelection(digits.length);
            onChange(digits);
          }}
          testID="otp-input"
          accessibilityLabel="Six-digit verification code"
          accessibilityHint={error || 'Type or paste six digits. Verification starts automatically.'}
          accessibilityState={{ disabled, busy: disabled }}
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-message`}
          editable={!disabled}
          inputMode="numeric"
          keyboardType="number-pad"
          autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
          textContentType={Platform.OS === 'ios' ? 'oneTimeCode' : undefined}
          autoCorrect={false}
          autoCapitalize="none"
          maxLength={32}
          caretHidden
          selectionColor="transparent"
          underlineColorAndroid="transparent"
          onSelectionChange={(event) => setSelection(event.nativeEvent.selection.start)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.input,
            Platform.OS === 'web' && ({ outlineStyle: 'none', outlineWidth: 0 } as object),
          ]}
        />
      </View>
      <Text
        nativeID={`${id}-message`}
        accessibilityLiveRegion={error ? 'polite' : 'none'}
        style={[typography.caption, styles.helper, { color: error ? colors.error : colors.textSecondary }]}>
        {error || 'Type or paste the 6-digit code sent to your email.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm + 2 },
  entry: { position: 'relative' },
  boxes: { flexDirection: 'row', gap: spacing.sm },
  box: {
    flex: 1,
    minWidth: 0,
    minHeight: 58,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  helper: {
    lineHeight: 18,
    fontWeight: '500',
  },
  input: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: 1,
    padding: 0,
  },
});
