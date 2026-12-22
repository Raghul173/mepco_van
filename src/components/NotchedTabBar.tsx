import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';

const BAR_HEIGHT = 64;
const CORNER_RADIUS = 20;
const CIRCLE_SIZE = 48;
const CIRCLE_TOP = -14;
const HORIZONTAL_MARGIN = 20;
const MAX_BAR_WIDTH = 460;

function buildNotchedBarPath(
  width: number,
  height: number,
  cornerRadius: number,
  centerX: number,
  tabCount: number
): string {
  if (width <= 0 || tabCount <= 0) return '';

  const tabWidth = width / tabCount;
  const notchHalf = Math.min(46, tabWidth * 0.46);
  const k = notchHalf / 46;

  const x0 = Math.max(4, centerX - notchHalf);
  const x4 = Math.min(width - 4, centerX + notchHalf);

  const rightGap = width - x4;
  const topRightX = width - Math.min(cornerRadius, Math.max(4, rightGap));
  const topRightY = Math.min(cornerRadius, Math.max(10, rightGap * 2));

  const leftGap = x0;
  const topLeftX = Math.min(cornerRadius, Math.max(4, leftGap));
  const topLeftY = Math.min(cornerRadius, Math.max(10, leftGap * 2));

  const deepY = 41;
  const midY = 20;

  return [
    `M ${cornerRadius},${height}`,
    `L ${width - cornerRadius},${height}`,
    `Q ${width},${height} ${width},${height - cornerRadius}`,
    `L ${width},${topRightY}`,
    `Q ${width},0 ${topRightX},0`,
    `L ${x4},0`,
    `C ${centerX + 35 * k},0 ${centerX + 34 * k},10 ${centerX + 31 * k},${midY}`,
    `C ${centerX + 27 * k},33 ${centerX + 15 * k},${deepY} ${centerX},${deepY}`,
    `C ${centerX - 15 * k},${deepY} ${centerX - 27 * k},33 ${centerX - 31 * k},${midY}`,
    `C ${centerX - 34 * k},10 ${centerX - 35 * k},0 ${x0},0`,
    `L ${topLeftX},0`,
    `Q 0,0 0,${topLeftY}`,
    `L 0,${height - cornerRadius}`,
    `Q 0,${height} ${cornerRadius},${height}`,
    'Z',
  ].join(' ');
}

/**
 * Floating bottom navigation bar with an animated concave curved notch and
 * floating active circle, styled using the app's sky-blue/card theme colors.
 */
export function NotchedTabBar({
  state,
  descriptors,
  navigation,
  insets,
}: BottomTabBarProps) {
  const { colors, isDark } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const [measuredWidth, setMeasuredWidth] = useState(
    Math.min(MAX_BAR_WIDTH, Math.max(280, windowWidth - HORIZONTAL_MARGIN * 2))
  );
  const tabCount = state.routes.length;
  const tabWidth = measuredWidth / Math.max(1, tabCount);

  const [animIndex] = useState(() => new Animated.Value(state.index));
  const currentValRef = useRef(state.index);
  const pathRef = useRef<React.ComponentRef<typeof Path> | null>(null);

  const [notchPath, setNotchPath] = useState(() =>
    buildNotchedBarPath(
      measuredWidth,
      BAR_HEIGHT,
      CORNER_RADIUS,
      tabWidth * (state.index + 0.5),
      tabCount
    )
  );

  useEffect(() => {
    const computeD = (val: number) =>
      buildNotchedBarPath(
        measuredWidth,
        BAR_HEIGHT,
        CORNER_RADIUS,
        tabWidth * (val + 0.5),
        tabCount
      );

    const applyPath = (val: number) => {
      const nextD = computeD(val);
      if (Platform.OS === 'web') {
        setNotchPath(nextD);
      } else {
        pathRef.current?.setNativeProps({ d: nextD });
      }
    };

    applyPath(currentValRef.current);

    const listenerId = animIndex.addListener(({ value }) => {
      currentValRef.current = value;
      applyPath(value);
    });

    return () => {
      animIndex.removeListener(listenerId);
    };
  }, [animIndex, measuredWidth, tabWidth, tabCount]);

  useEffect(() => {
    Animated.spring(animIndex, {
      toValue: state.index,
      tension: 76,
      friction: 10,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) {
        currentValRef.current = state.index;
        setNotchPath(
          buildNotchedBarPath(
            measuredWidth,
            BAR_HEIGHT,
            CORNER_RADIUS,
            tabWidth * (state.index + 0.5),
            tabCount
          )
        );
      }
    });
  }, [animIndex, state.index, measuredWidth, tabWidth, tabCount]);

  const inputRange = state.routes.map((_, i) => i);
  const outputRange = state.routes.map(
    (_, i) => tabWidth * (i + 0.5) - CIRCLE_SIZE / 2
  );
  const circleTranslateX =
    tabCount > 1
      ? animIndex.interpolate({
          inputRange,
          outputRange,
        })
      : tabWidth * 0.5 - CIRCLE_SIZE / 2;

  const activeRoute = state.routes[state.index];
  const activeDescriptor = activeRoute ? descriptors[activeRoute.key] : undefined;
  const activeIcon = activeDescriptor?.options.tabBarIcon?.({
    focused: true,
    color: colors.white,
    size: 21,
  });

  const bottomOffset = Math.max(14, insets.bottom + 8);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.outerWrap, { bottom: bottomOffset }]}
    >
      <View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - measuredWidth) > 0.5) {
            setMeasuredWidth(w);
          }
        }}
        style={[
          styles.barContainer,
          {
            shadowColor: isDark ? '#000000' : '#0EA5E9',
            shadowOpacity: isDark ? 0.35 : 0.16,
          },
        ]}
      >
        {/* SVG Notched Bar */}
        <Svg
          width={measuredWidth + 2}
          height={BAR_HEIGHT + 2}
          viewBox={`-1 -1 ${measuredWidth + 2} ${BAR_HEIGHT + 2}`}
          style={styles.svgOverlay}
        >
          <Path
            ref={pathRef}
            d={notchPath}
            fill={colors.card}
            stroke={colors.border}
            strokeWidth={1.1}
          />
        </Svg>

        {/* Floating Active Circle */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.floatingCircle,
            {
              backgroundColor: colors.primary,
              shadowColor: colors.primary,
              transform: [{ translateX: circleTranslateX }],
            },
          ]}
        >
          {activeIcon}
        </Animated.View>

        {/* Interactive Tab Slots */}
        <View style={styles.tabsRow}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const isFocused = state.index === index;

            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : options.title ?? route.name;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name, route.params);
              }
            };

            const onLongPress = () => {
              navigation.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                testID={options.tabBarButtonTestID}
                activeOpacity={0.75}
                onPress={onPress}
                onLongPress={onLongPress}
                style={styles.tabSlot}
              >
                <View style={{ opacity: isFocused ? 0 : 1 }}>
                  {options.tabBarIcon?.({
                    focused: false,
                    color: colors.textMuted,
                    size: 21,
                  })}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    position: 'absolute',
    left: HORIZONTAL_MARGIN,
    right: HORIZONTAL_MARGIN,
    alignItems: 'center',
  },
  barContainer: {
    width: '100%',
    maxWidth: MAX_BAR_WIDTH,
    height: BAR_HEIGHT,
    position: 'relative',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
  },
  svgOverlay: {
    position: 'absolute',
    top: -1,
    left: -1,
  },
  floatingCircle: {
    position: 'absolute',
    top: CIRCLE_TOP,
    left: 0,
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.34,
    shadowRadius: 10,
    elevation: 6,
  },
  tabsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabSlot: {
    flex: 1,
    height: BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    outlineWidth: 0,
  },
});
