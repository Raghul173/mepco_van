import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';

export function CenterCardHeader({
  icon,
  title,
  subtitle,
  tone = 'primary',
  onClose,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  tone?: 'primary' | 'danger';
  onClose: () => void;
}) {
  const { colors, isDark } = useTheme();
  const badgeBg =
    tone === 'danger'
      ? isDark
        ? 'rgba(239, 68, 68, 0.2)'
        : '#FEE2E2'
      : isDark
        ? 'rgba(14, 165, 233, 0.22)'
        : '#DDF1FE';
  const badgeBorder =
    tone === 'danger'
      ? isDark
        ? 'rgba(248, 113, 113, 0.35)'
        : 'rgba(255, 255, 255, 0.9)'
      : isDark
        ? 'rgba(125, 211, 252, 0.3)'
        : 'rgba(255, 255, 255, 0.9)';

  return (
    <View style={styles.headerRow}>
      <View
        style={[
          styles.headerBadge,
          { backgroundColor: badgeBg, borderColor: badgeBorder },
        ]}
      >
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[styles.headerSub, { color: colors.textMuted }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <TouchableOpacity
        onPress={onClose}
        activeOpacity={0.7}
        hitSlop={10}
        accessibilityLabel={`Close ${title}`}
        style={[
          styles.closeBtn,
          {
            backgroundColor: isDark
              ? 'rgba(255, 255, 255, 0.1)'
              : 'rgba(15, 23, 42, 0.05)',
            borderColor: isDark
              ? 'rgba(255, 255, 255, 0.14)'
              : 'rgba(255, 255, 255, 0.7)',
          },
        ]}
      >
        <X size={18} color={isDark ? '#E2E8F0' : '#334155'} strokeWidth={2.2} />
      </TouchableOpacity>
    </View>
  );
}

export function PillInput({
  label,
  variant = 'full',
  surface = 'glass',
  rightElement,
  containerStyle,
  ...inputProps
}: TextInputProps & {
  label?: string;
  variant?: 'full' | 'left' | 'right';
  surface?: 'glass' | 'solid';
  rightElement?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const { colors, isDark } = useTheme();

  const bg =
    surface === 'glass'
      ? isDark
        ? 'rgba(255, 255, 255, 0.08)'
        : 'rgba(255, 255, 255, 0.78)'
      : isDark
        ? colors.card
        : '#EFF5FA';

  const border =
    surface === 'glass'
      ? isDark
        ? 'rgba(255, 255, 255, 0.14)'
        : 'rgba(255, 255, 255, 0.95)'
      : isDark
        ? colors.border
        : 'rgba(186, 230, 253, 0.45)';

  const shapeStyle =
    variant === 'left'
      ? styles.pillLeft
      : variant === 'right'
        ? styles.pillRight
        : styles.pillFull;

  const isMultiline = Boolean(inputProps.multiline);

  return (
    <View
      style={[
        styles.pillBase,
        shapeStyle,
        { backgroundColor: bg, borderColor: border },
        isMultiline && styles.pillMultiline,
        containerStyle,
      ]}
    >
      <View style={styles.pillInnerRow}>
        <View style={{ flex: 1 }}>
          {label ? (
            <Text
              style={[styles.microLabel, { color: colors.textMuted }]}
              numberOfLines={1}
            >
              {label}
            </Text>
          ) : null}
          <TextInput
            placeholderTextColor={isDark ? '#94A3B8' : '#64748B'}
            {...inputProps}
            style={[
              styles.inputText,
              { color: colors.text },
              isMultiline && { minHeight: 54, textAlignVertical: 'top', paddingTop: 2 },
              inputProps.style,
            ]}
          />
        </View>
        {rightElement}
      </View>
    </View>
  );
}

export function PillActionButton({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'glass' | 'danger';
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, isDark } = useTheme();

  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'danger'
        ? colors.danger
        : isDark
          ? 'rgba(255, 255, 255, 0.12)'
          : 'rgba(255, 255, 255, 0.65)';

  const borderColor =
    variant === 'glass'
      ? isDark
        ? 'rgba(255, 255, 255, 0.24)'
        : 'rgba(255, 255, 255, 0.95)'
      : 'transparent';

  const textColor = variant === 'glass' ? colors.text : '#FFFFFF';

  return (
    <TouchableOpacity
      activeOpacity={0.84}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.pillBtn,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'glass' ? 1.5 : 0,
          opacity: disabled || loading ? 0.6 : 1,
          shadowColor: variant === 'primary' ? colors.primary : '#0284C7',
          shadowOpacity: variant === 'glass' ? 0.08 : 0.2,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <View style={styles.pillBtnInner}>
          {icon}
          <Text style={[styles.pillBtnText, { color: textColor }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
    flexShrink: 0,
  },
  headerBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18.5,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillBase: {
    minHeight: 52,
    borderWidth: 1,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  pillMultiline: {
    minHeight: 88,
    borderRadius: 22,
    paddingVertical: 12,
    justifyContent: 'flex-start',
  },
  pillFull: {
    borderRadius: 26,
  },
  pillLeft: {
    flex: 1,
    borderTopLeftRadius: 26,
    borderBottomLeftRadius: 26,
    borderTopRightRadius: 7,
    borderBottomRightRadius: 7,
    paddingHorizontal: 16,
  },
  pillRight: {
    flex: 1,
    borderTopLeftRadius: 7,
    borderBottomLeftRadius: 7,
    borderTopRightRadius: 26,
    borderBottomRightRadius: 26,
    paddingHorizontal: 16,
  },
  pillInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  microLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 1,
  },
  inputText: {
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 0,
  },
  pillBtn: {
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 12,
    elevation: 3,
  },
  pillBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  pillBtnText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
});
