import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { RADIUS, SPACING } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { TactilePressable } from './TactilePressable';

export function FieldLabel({
  label,
  hint,
}: {
  label: string;
  hint?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.labelRow}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>
        {label}
      </Text>
      {hint ? (
        <Text style={[styles.hint, { color: colors.textTertiary }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function StyledInput({
  style,
  multiline,
  ...props
}: TextInputProps) {
  const { colors } = useTheme();
  return (
    <TextInput
      placeholderTextColor={colors.textTertiary}
      multiline={multiline}
      style={[
        styles.input,
        {
          backgroundColor: colors.inputBackground,
          color: colors.text,
          borderColor: colors.border,
          minHeight: multiline ? 88 : 48,
          textAlignVertical: multiline ? 'top' : 'center',
          paddingTop: multiline ? SPACING.md : 0,
        },
        style,
      ]}
      {...props}
    />
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  destructive,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const bg = destructive ? colors.overdue : colors.primary;
  const fg = destructive ? colors.onDestructive : colors.onPrimary;

  return (
    <TactilePressable
      onPress={onPress}
      disabled={disabled}
      pressScale={0.97}
      haptic="light"
      accessibilityRole="button"
      style={[
        styles.primaryBtn,
        {
          backgroundColor: disabled ? colors.surfaceSecondary : bg,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.primaryBtnText,
          { color: disabled ? colors.textTertiary : fg },
        ]}
      >
        {label}
      </Text>
    </TactilePressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  destructive,
  style,
}: {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <TactilePressable
      onPress={onPress}
      pressScale={0.97}
      haptic="selection"
      accessibilityRole="button"
      style={[
        styles.secondaryBtn,
        {
          backgroundColor: destructive
            ? colors.overdueSoft
            : colors.inputBackground,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.secondaryBtnText,
          { color: destructive ? colors.overdue : colors.text },
        ]}
      >
        {label}
      </Text>
    </TactilePressable>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (val: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.segmentTrack,
        { backgroundColor: colors.inputBackground },
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[
              styles.segmentItem,
              active && {
                backgroundColor: colors.surface,
                shadowColor: colors.shadow,
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.1,
                shadowRadius: 3,
                elevation: 2,
              },
            ]}
          >
            <Text
              style={[
                styles.segmentLabel,
                {
                  color: active ? colors.text : colors.textSecondary,
                  fontWeight: active ? '700' : '500',
                },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  hint: {
    fontSize: 12,
  },
  input: {
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACING.md + 2,
    fontSize: 16,
  },
  primaryBtn: {
    minHeight: 52,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: RADIUS.md,
    padding: 3,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  segmentLabel: {
    fontSize: 14,
  },
});
