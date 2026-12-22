import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { PAPER_COLORS, type ThemeColors } from '../theme/paperMap';

interface CloudRevealOverlayProps {
  visible: boolean;
  onComplete: () => void;
  theme?: ThemeColors;
}

const CLOUD_BLOCKS = [
  { id: 'l1', side: 'left', top: '0%', offset: -20, width: 230, height: 74 },
  { id: 'l2', side: 'left', top: '9%', offset: 35, width: 220, height: 76 },
  { id: 'l3', side: 'left', top: '18%', offset: -12, width: 235, height: 78 },
  { id: 'l4', side: 'left', top: '28%', offset: 48, width: 225, height: 76 },
  { id: 'l5', side: 'left', top: '37%', offset: -16, width: 240, height: 80 },
  { id: 'l6', side: 'left', top: '47%', offset: 42, width: 225, height: 78 },
  { id: 'l7', side: 'left', top: '56%', offset: -14, width: 235, height: 78 },
  { id: 'l8', side: 'left', top: '66%', offset: 36, width: 225, height: 76 },
  { id: 'l9', side: 'left', top: '75%', offset: -18, width: 240, height: 80 },
  { id: 'l10', side: 'left', top: '85%', offset: 28, width: 225, height: 76 },
  { id: 'l11', side: 'left', top: '93%', offset: -10, width: 230, height: 74 },
  { id: 'r1', side: 'right', top: '3%', offset: -14, width: 230, height: 74 },
  { id: 'r2', side: 'right', top: '12%', offset: 34, width: 225, height: 78 },
  { id: 'r3', side: 'right', top: '22%', offset: -20, width: 240, height: 78 },
  { id: 'r4', side: 'right', top: '32%', offset: 40, width: 220, height: 76 },
  { id: 'r5', side: 'right', top: '41%', offset: -14, width: 235, height: 80 },
  { id: 'r6', side: 'right', top: '51%', offset: 46, width: 225, height: 76 },
  { id: 'r7', side: 'right', top: '60%', offset: -16, width: 240, height: 80 },
  { id: 'r8', side: 'right', top: '70%', offset: 38, width: 220, height: 76 },
  { id: 'r9', side: 'right', top: '79%', offset: -14, width: 235, height: 78 },
  { id: 'r10', side: 'right', top: '88%', offset: 30, width: 225, height: 76 },
  { id: 'c1', side: 'left', top: '6%', offset: 110, width: 195, height: 70 },
  { id: 'c2', side: 'right', top: '16%', offset: 105, width: 195, height: 72 },
  { id: 'c3', side: 'left', top: '26%', offset: 115, width: 200, height: 72 },
  { id: 'c4', side: 'right', top: '36%', offset: 108, width: 195, height: 74 },
  { id: 'c5', side: 'left', top: '46%', offset: 112, width: 205, height: 74 },
  { id: 'c6', side: 'right', top: '55%', offset: 102, width: 200, height: 72 },
  { id: 'c7', side: 'left', top: '65%', offset: 114, width: 195, height: 72 },
  { id: 'c8', side: 'right', top: '74%', offset: 106, width: 200, height: 74 },
  { id: 'c9', side: 'left', top: '84%', offset: 108, width: 195, height: 72 },
] as const;

export function CloudRevealOverlay({
  visible,
  onComplete,
  theme = PAPER_COLORS,
}: CloudRevealOverlayProps) {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 1300,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onComplete();
    });
  }, [visible, progress, onComplete]);

  if (!visible) return null;

  const leftTranslateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -300],
  });
  const rightTranslateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 300],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.45, 1],
    outputRange: [1, 0.92, 0],
  });

  return (
    <View style={styles.overlay} pointerEvents="none">
      <Animated.View style={[styles.mistBackdrop, { opacity }]} />
      {CLOUD_BLOCKS.map((cloud) => {
        const isLeft = cloud.side === 'left';
        return (
          <Animated.View
            key={cloud.id}
            style={[
              styles.cloud,
              {
                top: cloud.top,
                width: cloud.width,
                height: cloud.height,
                ...(isLeft ? { left: cloud.offset } : { right: cloud.offset }),
                opacity,
                transform: [{ translateX: isLeft ? leftTranslateX : rightTranslateX }],
              },
            ]}
          >
            <View style={styles.cloudTopPuff} />
            <View style={styles.cloudShadowBand} />
          </Animated.View>
        );
      })}
    </View>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    overlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      zIndex: 50,
      overflow: 'hidden',
    },
    mistBackdrop: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor:
        theme.parchment === '#120B22'
          ? 'rgba(18, 11, 34, 0.78)'
          : 'rgba(230, 222, 195, 0.72)',
    },
    cloud: {
      position: 'absolute',
      backgroundColor: theme.paperSheet,
      borderWidth: 3,
      borderColor: theme.rule,
      shadowColor: theme.shadow,
      shadowOpacity: 1,
      shadowRadius: 0,
      shadowOffset: { width: 4, height: 4 },
      justifyContent: 'space-between',
    },
    cloudTopPuff: {
      position: 'absolute',
      top: -16,
      left: 24,
      width: 76,
      height: 18,
      backgroundColor: theme.paperSheet,
      borderTopWidth: 3,
      borderLeftWidth: 3,
      borderRightWidth: 3,
      borderColor: theme.rule,
    },
    cloudShadowBand: {
      marginTop: 'auto',
      height: 14,
      backgroundColor: theme.paperFold,
      borderTopWidth: 2,
      borderTopColor: theme.rule,
    },
  });
}
