import * as React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { NEUTRALS, ROLE_PALETTES } from '../../constants/palette';
import { getDevBypassRole } from '../../lib/devAuth';

function usePalette() {
  const role = getDevBypassRole() ?? 'recipient';
  return ROLE_PALETTES[role];
}

// ----------------------------------------------------------------------------
// Button
// ----------------------------------------------------------------------------
export interface ButtonProps extends PressableProps {
  variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  label?: string;
  children?: React.ReactNode;
  className?: string;
  textClassName?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Button({
  variant = 'default',
  size = 'default',
  label,
  children,
  disabled,
  style,
  textStyle,
  ...props
}: ButtonProps) {
  const palette = usePalette();

  const containerStyle: ViewStyle = {
    backgroundColor:
      variant === 'default'
        ? palette.primary
        : variant === 'secondary'
        ? palette.secondary
        : variant === 'destructive'
        ? NEUTRALS.destructive
        : variant === 'outline'
        ? NEUTRALS.background
        : 'transparent',
    borderColor: variant === 'outline' ? palette.border : 'transparent',
    borderWidth: variant === 'outline' ? 1 : 0,
    minHeight: size === 'sm' ? 36 : size === 'lg' ? 52 : size === 'icon' ? 40 : 44,
    paddingHorizontal: size === 'sm' ? 12 : size === 'lg' ? 24 : size === 'icon' ? 0 : 16,
    paddingVertical: size === 'sm' ? 6 : size === 'lg' ? 12 : size === 'icon' ? 0 : 10,
    width: size === 'icon' ? 40 : undefined,
    opacity: disabled ? 0.5 : 1,
  };

  const labelColor =
    variant === 'default'
      ? palette.primaryForeground
      : variant === 'secondary'
      ? palette.secondaryForeground
      : variant === 'destructive'
      ? NEUTRALS.destructiveForeground
      : NEUTRALS.foreground;

  return (
    <Pressable
      disabled={disabled}
      style={({ pressed }) => [
        styles.buttonBase,
        containerStyle,
        pressed && !disabled ? { opacity: 0.85 } : null,
        style,
      ]}
      {...props}
    >
      {children ?? (
        <Text style={[styles.buttonText, { color: labelColor }, textStyle]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

// ----------------------------------------------------------------------------
// Card
// ----------------------------------------------------------------------------
export function Card({
  style,
  ...props
}: ViewProps & { className?: string; style?: StyleProp<ViewStyle> }) {
  const palette = usePalette();
  return (
    <View
      style={[
        styles.card,
        {
          borderColor: palette.border,
          backgroundColor: NEUTRALS.card,
        },
        style,
      ]}
      {...props}
    />
  );
}

// ----------------------------------------------------------------------------
// Badge
// ----------------------------------------------------------------------------
export function Badge({
  label,
  variant = 'secondary',
  style,
}: {
  label: string;
  variant?: 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'danger';
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = usePalette();
  const bg =
    variant === 'default'
      ? palette.primary
      : variant === 'secondary'
      ? palette.secondary
      : variant === 'success'
      ? NEUTRALS.successBg
      : variant === 'warning'
      ? NEUTRALS.warningBg
      : variant === 'danger'
      ? NEUTRALS.dangerBg
      : 'transparent';
  const border =
    variant === 'outline'
      ? palette.border
      : variant === 'success'
      ? NEUTRALS.successBorder
      : variant === 'warning'
      ? NEUTRALS.warningBorder
      : variant === 'danger'
      ? NEUTRALS.dangerBorder
      : 'transparent';
  const fg =
    variant === 'default'
      ? palette.primaryForeground
      : variant === 'secondary'
      ? palette.secondaryForeground
      : variant === 'success'
      ? NEUTRALS.success
      : variant === 'warning'
      ? NEUTRALS.warning
      : variant === 'danger'
      ? NEUTRALS.danger
      : NEUTRALS.foreground;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: bg, borderColor: border },
        style,
      ]}
    >
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

// ----------------------------------------------------------------------------
// Input
// ----------------------------------------------------------------------------
export function Input({
  style,
  ...props
}: TextInputProps & { className?: string; style?: StyleProp<TextStyle> }) {
  const palette = usePalette();
  return (
    <TextInput
      placeholderTextColor={palette.mutedForeground}
      style={[
        styles.input,
        {
          borderColor: palette.input,
          backgroundColor: NEUTRALS.background,
          color: NEUTRALS.foreground,
        },
        style,
      ]}
      {...props}
    />
  );
}

// ----------------------------------------------------------------------------
// SegmentedControl
// ----------------------------------------------------------------------------
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = usePalette();
  return (
    <View
      style={[
        styles.segmentedOuter,
        { borderColor: palette.border, backgroundColor: palette.muted },
        style,
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[
              styles.segmentedItem,
              active
                ? {
                    backgroundColor: NEUTRALS.card,
                    boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.08)',
                  }
                : null,
            ]}
          >
            <Text
              style={[
                styles.segmentedText,
                { color: active ? NEUTRALS.foreground : palette.mutedForeground },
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

// ----------------------------------------------------------------------------
// ProgressBar
// ----------------------------------------------------------------------------
export function ProgressBar({
  value,
  max,
  colorClass,
  color,
  style,
}: {
  value: number;
  max: number;
  colorClass?: string;
  color?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = usePalette();
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const fill =
    color ??
    (colorClass?.includes('emerald')
      ? NEUTRALS.success
      : colorClass?.includes('amber')
      ? NEUTRALS.warning
      : colorClass?.includes('sky')
      ? NEUTRALS.fluid
      : palette.primary);

  return (
    <View
      style={[
        styles.progressTrack,
        { backgroundColor: palette.secondary },
        style,
      ]}
    >
      <View
        style={[
          styles.progressFill,
          { backgroundColor: fill, width: `${pct}%` },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  buttonBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    gap: 8,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    boxShadow: '0px 1px 4px rgba(15, 23, 42, 0.05)',
  },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  segmentedOuter: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentedItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingVertical: 8,
  },
  segmentedText: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressTrack: {
    height: 10,
    width: '100%',
    overflow: 'hidden',
    borderRadius: 999,
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
});
