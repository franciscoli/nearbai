import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { PAPER_FONTS, type ThemeColors } from '../theme/paperMap';

interface RadarRevealOverlayProps {
  visible: boolean;
  onComplete: () => void;
  theme: ThemeColors;
}

export function RadarRevealOverlay({ visible, onComplete, theme }: RadarRevealOverlayProps) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 1850,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onComplete();
    });
  }, [visible, progress, onComplete]);

  if (!visible) return null;

  const backdropOpacity = progress.interpolate({
    inputRange: [0, 0.55, 1],
    outputRange: [1, 0.85, 0],
  });
  const ring1Scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.25, 2.2],
  });
  const ring2Scale = progress.interpolate({
    inputRange: [0, 0.15, 1],
    outputRange: [0.15, 0.15, 1.65],
  });
  const sweepRotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          opacity: backdropOpacity,
          backgroundColor:
            theme.parchment === '#120B22'
              ? 'rgba(18, 11, 34, 0.9)'
              : 'rgba(19, 42, 30, 0.9)',
        },
      ]}
    >
      <View style={styles.radarCenter}>
        <Animated.View
          style={[
            styles.ring,
            styles.ringOuter,
            { transform: [{ scale: ring1Scale }] },
          ]}
        />
        <Animated.View
          style={[
            styles.ring,
            styles.ringInner,
            { transform: [{ scale: ring2Scale }] },
          ]}
        />
        <View style={styles.crosshairH} />
        <View style={styles.crosshairV} />
        <Animated.View
          style={[
            styles.sweepPivot,
            { transform: [{ rotate: sweepRotate }] },
          ]}
        >
          <View style={styles.sweepArm} />
        </Animated.View>
        <View style={styles.centerDot} />
        <View style={[styles.blip, { top: 44, left: 158, backgroundColor: '#D99B26' }]} />
        <View style={[styles.blip, { top: 146, left: 62, backgroundColor: '#8CE99A' }]} />
        <View style={[styles.blip, { top: 162, left: 170, backgroundColor: '#C84630' }]} />
      </View>
      <Text style={styles.scanLabel}>SCANNING SECTOR...</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  radarCenter: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ring: {
    position: 'absolute',
    borderWidth: 4,
    borderRadius: 0,
    borderStyle: 'dashed',
  },
  ringOuter: {
    width: 192,
    height: 192,
    borderColor: '#51CF66',
  },
  ringInner: {
    width: 116,
    height: 116,
    borderColor: '#8CE99A',
  },
  crosshairH: {
    position: 'absolute',
    width: 216,
    height: 4,
    backgroundColor: 'rgba(140, 233, 154, 0.35)',
  },
  crosshairV: {
    position: 'absolute',
    width: 4,
    height: 216,
    backgroundColor: 'rgba(140, 233, 154, 0.35)',
  },
  sweepPivot: {
    position: 'absolute',
    width: 200,
    height: 200,
    alignItems: 'center',
  },
  sweepArm: {
    width: 6,
    height: 100,
    backgroundColor: '#8CE99A',
  },
  centerDot: {
    width: 12,
    height: 12,
    backgroundColor: '#FFF8E7',
    borderWidth: 2,
    borderColor: '#1A1817',
  },
  blip: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderWidth: 2,
    borderColor: '#1A1817',
  },
  scanLabel: {
    marginTop: 22,
    fontFamily: PAPER_FONTS.mono,
    fontSize: 13,
    fontWeight: '700',
    color: '#8CE99A',
    letterSpacing: 1.5,
  },
});
