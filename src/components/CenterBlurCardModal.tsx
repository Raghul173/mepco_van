import React, { useEffect, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { OverlayPortal, useBlurOverlay } from '../context/BlurOverlayContext';
import { useTheme } from '../context/ThemeContext';

interface CenterBlurCardModalProps {
  visible: boolean;
  onClose: () => void;
  maxWidth?: number;
  maxHeightRatio?: number;
  children: React.ReactNode;
}

/**
 * Reusable frosted-glass centered pop-up card with smooth animated Gaussian
 * backdrop blur and spring entrance/exit transitions.
 */
export function CenterBlurCardModal({
  visible,
  onClose,
  maxWidth = 390,
  maxHeightRatio = 0.86,
  children,
}: CenterBlurCardModalProps) {
  const { isDark } = useTheme();
  const { blurTargetRef } = useBlurOverlay();
  const { height: windowHeight } = useWindowDimensions();

  const [isVisible, setIsVisible] = useState(visible);
  if (visible && !isVisible) {
    setIsVisible(true);
  }

  const [backdropAnim] = useState(() => new Animated.Value(0));
  const [cardScaleAnim] = useState(() => new Animated.Value(0.9));
  const [cardOpacityAnim] = useState(() => new Animated.Value(0));
  const [cardTranslateYAnim] = useState(() => new Animated.Value(16));

  useEffect(() => {
    if (visible) {
      backdropAnim.stopAnimation();
      cardScaleAnim.stopAnimation();
      cardOpacityAnim.stopAnimation();
      cardTranslateYAnim.stopAnimation();

      backdropAnim.setValue(0);
      cardScaleAnim.setValue(0.9);
      cardOpacityAnim.setValue(0);
      cardTranslateYAnim.setValue(16);

      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardOpacityAnim, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(cardScaleAnim, {
          toValue: 1,
          tension: 78,
          friction: 9.5,
          useNativeDriver: true,
        }),
        Animated.spring(cardTranslateYAnim, {
          toValue: 0,
          tension: 78,
          friction: 10,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (isVisible) {
      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardOpacityAnim, {
          toValue: 0,
          duration: 160,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardScaleAnim, {
          toValue: 0.94,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardTranslateYAnim, {
          toValue: 10,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setIsVisible(false);
        }
      });
    }
  }, [
    visible,
    isVisible,
    backdropAnim,
    cardOpacityAnim,
    cardScaleAnim,
    cardTranslateYAnim,
  ]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!isVisible) {
    return null;
  }

  const maxCardHeight = Math.min(windowHeight * maxHeightRatio, 720);

  const gradientColors: readonly [string, string, string] = isDark
    ? ['rgba(26, 48, 82, 0.97)', 'rgba(18, 37, 65, 0.97)', 'rgba(14, 58, 96, 0.96)']
    : ['rgba(255, 255, 255, 0.97)', 'rgba(244, 250, 255, 0.96)', 'rgba(208, 240, 253, 0.96)'];

  return (
    <OverlayPortal>
      <View
        style={[StyleSheet.absoluteFill, styles.overlayRoot]}
        pointerEvents={visible ? 'auto' : 'none'}
      >
        {/* Smooth Animated Gaussian Blur Backdrop */}
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity: backdropAnim }]}
        >
          <BlurView
            intensity={Platform.OS === 'ios' ? 42 : 34}
            tint={isDark ? 'dark' : 'light'}
            blurMethod="dimezisBlurViewSdk31Plus"
            blurReductionFactor={4}
            blurTarget={blurTargetRef}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: isDark
                  ? 'rgba(4, 10, 22, 0.48)'
                  : 'rgba(148, 163, 184, 0.24)',
              },
            ]}
          />
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        {/* Keyboard-Aware Centered Frosted Pop Card */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          pointerEvents="box-none"
          style={styles.keyboardWrap}
        >
          <Animated.View
            style={[
              styles.cardShadowWrap,
              {
                maxWidth,
                maxHeight: maxCardHeight,
                shadowColor: isDark ? '#000000' : '#0EA5E9',
                shadowOpacity: isDark ? 0.5 : 0.18,
                opacity: cardOpacityAnim,
                transform: [
                  { scale: cardScaleAnim },
                  { translateY: cardTranslateYAnim },
                ],
              },
            ]}
          >
            <LinearGradient
              colors={gradientColors}
              locations={[0, 0.48, 1]}
              start={{ x: 0.2, y: 0 }}
              end={{ x: 0.8, y: 1 }}
              style={[
                styles.cardSurface,
                {
                  maxHeight: maxCardHeight,
                  borderColor: isDark
                    ? 'rgba(186, 230, 253, 0.22)'
                    : 'rgba(255, 255, 255, 0.96)',
                },
              ]}
            >
              {/* Subtle bottom atmospheric glow */}
              <View
                pointerEvents="none"
                style={[
                  styles.bottomGlowOrb,
                  {
                    backgroundColor: isDark
                      ? 'rgba(56, 189, 248, 0.14)'
                      : 'rgba(125, 211, 252, 0.24)',
                  },
                ]}
              />
              {children}
            </LinearGradient>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </OverlayPortal>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 24,
    zIndex: 1000,
  },
  keyboardWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardShadowWrap: {
    width: '100%',
    borderRadius: 34,
    shadowOffset: { width: 0, height: 18 },
    shadowRadius: 32,
    elevation: 16,
  },
  cardSurface: {
    borderRadius: 34,
    borderWidth: 1.5,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 20,
    overflow: 'hidden',
  },
  bottomGlowOrb: {
    position: 'absolute',
    width: 280,
    height: 180,
    borderRadius: 140,
    bottom: -70,
    alignSelf: 'center',
  },
});
