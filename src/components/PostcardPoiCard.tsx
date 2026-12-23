import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { LinearGradient } from 'expo-linear-gradient';
import { PAPER_FONTS, type ThemeColors } from '../theme/paperMap';
import type { Restaurant } from '../types/restaurant';

function buildGlitterField(count: number, seed: number, colors: string[]) {
  const items: Array<{
    top: number;
    left: number;
    tx: number;
    ty: number;
    size: number;
    color: string;
  }> = [];
  let s = seed;
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    items.push({
      top: 6 + Math.floor(nextRand() * 88),
      left: 10 + Math.floor(nextRand() * 270),
      tx: 0.12 + nextRand() * 0.76,
      ty: 0.12 + nextRand() * 0.76,
      size: nextRand() > 0.65 ? 4 : nextRand() > 0.3 ? 3 : 2,
      color: colors[i % colors.length],
    });
  }
  return items;
}

export type SheenStyle = 'curve-snap-center';

export type BatteryStyle =
  | 'rb-neon'
  | 'rb-pastel'
  | 'rb-sunset'
  | 'rb-cyber'
  | 'rb-static';

export const BATTERY_OPTIONS: Array<{ id: BatteryStyle; name: string; desc: string }> = [
  { id: 'rb-neon', name: 'Rainbow 1 • Neon Cycle', desc: 'Full-spectrum neon rainbow backing card' },
  { id: 'rb-pastel', name: 'Rainbow 2 • Pastel Prism', desc: 'Soft pastel rainbow backing card' },
  { id: 'rb-sunset', name: 'Rainbow 3 • Sunset Gold', desc: 'Magenta → coral → gold → amber backing' },
  { id: 'rb-cyber', name: 'Rainbow 4 • Cyber Teal', desc: 'Cyan → mint → indigo → violet backing' },
  { id: 'rb-static', name: 'Rainbow 5 • Static Gradient', desc: 'Zero-loop multi-stop rainbow gradient' },
];

const SNAP_CENTER_CONFIG = {
  inputRange: [0, 0.4, 0.48, 0.52, 0.6, 1],
  outputRange: [-450, -120, 20, 200, 360, 680],
};

const SNAP_GLITTER = buildGlitterField(95, 304, ['#FFFFFF', '#F8FAFC', '#FFD400', '#00D9F5']);

const RAINBOW_PALETTES: Record<BatteryStyle, string[]> = {
  'rb-neon': ['#FF007F', '#FF7A00', '#FFD400', '#00F5A0', '#00D9F5', '#9D4EDD', '#FF007F'],
  'rb-pastel': ['#FDA4AF', '#FDE047', '#A7F3D0', '#93C5FD', '#E9D5FF', '#FBCFE8', '#FDA4AF'],
  'rb-sunset': ['#F72585', '#FF5400', '#FFBD00', '#FFD166', '#FF5400', '#B5179E', '#F72585'],
  'rb-cyber': ['#00F5D4', '#00BBF9', '#4361EE', '#9B5DE5', '#00BBF9', '#00F5D4', '#00F5D4'],
  'rb-static': ['#FF007F', '#FF7A00', '#FFD400', '#00F5A0', '#00D9F5', '#9D4EDD'],
};

const BASE_TILT_X = 0.01;
const BASE_TILT_Y = 0.75;

interface PostcardPoiCardProps {
  poi: Restaurant;
  index: number;
  active: boolean;
  theme: ThemeColors;
  sheenStyle?: SheenStyle;
  batterySave?: boolean;
  batteryStyle?: BatteryStyle;
  onToggle: () => void;
  onInspect: () => void;
  onDiscard: () => void;
}

export function PostcardPoiCard({
  poi,
  index,
  active,
  theme,
  batterySave = false,
  batteryStyle = 'rb-neon',
  onToggle,
  onInspect,
  onDiscard,
}: PostcardPoiCardProps) {
  const rainbowAnim = useRef(new Animated.Value(0)).current;
  const tiltX = useRef(new Animated.Value(0.5)).current;
  const tiltY = useRef(new Animated.Value(0.5)).current;
  const jewelGlint = useRef(new Animated.Value(0)).current;
  const gbaSweep = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (batterySave) {
    tiltX.setValue(0.5);
    tiltY.setValue(0.5);
    const glintLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(2200),
        Animated.timing(gbaSweep, {
          toValue: 1,
          duration: 620,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(jewelGlint, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(jewelGlint, {
          toValue: 0,
          duration: 280,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(gbaSweep, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.delay(900),
      ])
    );
    glintLoop.start();
    return () => glintLoop.stop();
    }

    const rainbowLoop = Animated.loop(
    Animated.timing(rainbowAnim, {
      toValue: 1,
      duration: 2800,
      easing: Easing.linear,
      useNativeDriver: false,
    })
    );
    rainbowLoop.start();

    let sub: { remove: () => void } | null = null;
    if (Platform.OS !== 'web') {
    try {
      Accelerometer.setUpdateInterval(60);
      sub = Accelerometer.addListener(({ x, y }) => {
        const normX = Math.max(0, Math.min(1, ((x - BASE_TILT_X) + 0.5) / 1.0));
        const normY = Math.max(0, Math.min(1, ((y - BASE_TILT_Y) + 0.45) / 0.9));
        Animated.spring(tiltX, {
          toValue: normX,
          speed: 36,
          bounciness: 0,
          useNativeDriver: true,
        }).start();
        Animated.spring(tiltY, {
          toValue: normY,
          speed: 36,
          bounciness: 0,
          useNativeDriver: true,
        }).start();
      });
    } catch {
      // Sensor unavailable on simulator
    }
    }

    return () => {
    rainbowLoop.stop();
    sub?.remove();
    };
  }, [batterySave, rainbowAnim, tiltX, tiltY, jewelGlint, gbaSweep]);

  const palette = RAINBOW_PALETTES[batteryStyle] ?? RAINBOW_PALETTES['rb-neon'];
  const rainbowBorderColor = rainbowAnim.interpolate({
    inputRange: [0, 0.16, 0.33, 0.5, 0.66, 0.83, 1],
    outputRange: palette.length >= 7 ? palette : [...palette, palette[0]],
  });
  const getStaticColor = (offset: number) => palette[offset % palette.length];

  const shineTranslateX = tiltX.interpolate({
    inputRange: SNAP_CENTER_CONFIG.inputRange,
    outputRange: SNAP_CENTER_CONFIG.outputRange,
  });
  const cardRotateY = tiltX.interpolate({
    inputRange: [0, 1],
    outputRange: ['-16deg', '16deg'],
  });
  const cardRotateX = tiltY.interpolate({
    inputRange: [0, 1],
    outputRange: ['12deg', '-12deg'],
  });

  const renderSheenLayers = () => {
    if (batterySave) {
    const gbaSweepX = gbaSweep.interpolate({
      inputRange: [0, 1],
      outputRange: [-110, 340],
    });
    return (
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -12,
          bottom: -12,
          flexDirection: 'row',
          transform: [{ translateX: gbaSweepX }, { skewX: '-22deg' }],
        }}
      >
        {[
          'rgba(255,255,255,0.12)',
          'rgba(255,255,255,0.42)',
          'rgba(255,255,255,0.72)',
          'rgba(255,255,255,0.42)',
          'rgba(255,255,255,0.12)',
        ].map((c, idx) => (
          <View key={idx} style={{ width: 6, height: '100%', backgroundColor: c }} />
        ))}
      </Animated.View>
    );
    }

    return (
    <>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -12,
          bottom: -12,
          flexDirection: 'row',
          transform: [{ translateX: shineTranslateX }, { skewX: '-18deg' }],
        }}
      >
        {[
          'rgba(255,255,255,0.08)',
          'rgba(255,255,255,0.22)',
          'rgba(255,255,255,0.45)',
          'rgba(255,255,255,0.22)',
          'rgba(255,255,255,0.08)',
        ].map((c, idx) => (
          <View key={idx} style={{ width: 7, height: '100%', backgroundColor: c }} />
        ))}
      </Animated.View>
      {SNAP_GLITTER.map((g, i) => {
        const xMin = Math.max(0, g.tx - 0.12);
        const xMax = Math.min(1, g.tx + 0.12);
        const yMin = Math.max(0, g.ty - 0.12);
        const yMax = Math.min(1, g.ty + 0.12);
        const opX = tiltX.interpolate({
          inputRange: [xMin, g.tx, xMax],
          outputRange: [0, 0.95, 0],
          extrapolate: 'clamp',
        });
        const opY = tiltY.interpolate({
          inputRange: [yMin, g.ty, yMax],
          outputRange: [0, 1, 0],
          extrapolate: 'clamp',
        });
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: g.top,
              left: g.left,
              width: g.size,
              height: g.size,
              backgroundColor: g.color,
              opacity: Animated.multiply(opX, opY),
            }}
          />
        );
      })}
    </>
    );
  };

  const glintScale = jewelGlint.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 1.3],
  });

  const cardBody = (
    <>
    <LinearGradient
      colors={active ? ['#E2E8F0', '#F8FAFC', '#CBD5E1'] : ['#CBD5E1', '#E2E8F0', '#94A3B8']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
    {renderSheenLayers()}

    <Pressable
      onPress={onToggle}
      onLongPress={onInspect}
      delayLongPress={300}
      style={styles.mainPress}
    >
      <View style={[styles.numberBadge, active && styles.numberBadgeActive]}>
        <Text style={[styles.numberText, active && styles.numberTextActive]}>
          {index + 1}
        </Text>
      </View>

      {poi.photoUrl ? (
        <Image source={{ uri: poi.photoUrl }} style={styles.thumb} resizeMode="cover" />
      ) : null}

      <View style={styles.body}>
        <View style={styles.postcardBadge}>
          <Text style={styles.postcardBadgeText}>★ WORM POSTCARD</Text>
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {active ? '✓ ' : ''}
          {poi.name}
        </Text>
        {typeof poi.rating === 'number' ? (
          <Text style={styles.rating}>
            ★ {poi.rating.toFixed(1)} ({poi.userRatingCount ?? 0} reviews)
          </Text>
        ) : null}
        {poi.description ? (
          <Text style={styles.desc} numberOfLines={2}>
            {poi.description}
          </Text>
        ) : null}
        <Text style={styles.hint}>Hold for details</Text>
      </View>
    </Pressable>
    </>
  );

  const renderPixelRainbowStrip = () => {
    const hBlocks = 14;
    const vBlocks = 6;
    return (
    <View pointerEvents="none" style={styles.pixelRainbowFrame}>
      {/* Top strip */}
      <View style={styles.pixelStripTop}>
        {Array.from({ length: hBlocks }).map((_, i) => (
          <View key={i} style={{ flex: 1, height: '100%', backgroundColor: getStaticColor(i) }} />
        ))}
      </View>
      {/* Bottom strip */}
      <View style={styles.pixelStripBottom}>
        {Array.from({ length: hBlocks }).map((_, i) => (
          <View
            key={i}
            style={{ flex: 1, height: '100%', backgroundColor: getStaticColor(hBlocks - i) }}
          />
        ))}
      </View>
      {/* Left strip */}
      <View style={styles.pixelStripLeft}>
        {Array.from({ length: vBlocks }).map((_, i) => (
          <View key={i} style={{ width: '100%', flex: 1, backgroundColor: getStaticColor(i + 2) }} />
        ))}
      </View>
      {/* Right strip */}
      <View style={styles.pixelStripRight}>
        {Array.from({ length: vBlocks }).map((_, i) => (
          <View
            key={i}
            style={{ width: '100%', flex: 1, backgroundColor: getStaticColor(vBlocks - i + 3) }}
          />
        ))}
      </View>
    </View>
    );
  };

  return (
    <View style={styles.cardRow}>
    {batterySave ? (
      <View
        style={[
          styles.outerFrameBattery,
          {
            flex: 1,
            shadowColor: theme.shadow,
          },
        ]}
      >
        {renderPixelRainbowStrip()}
        <View style={[styles.silverSurface, active && styles.silverSurfaceActive]}>
          {cardBody}
        </View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.jewelGlintWrap,
            {
              opacity: jewelGlint,
              transform: [{ scale: glintScale }],
            },
          ]}
        >
          <View style={styles.jewelV} />
          <View style={styles.jewelH} />
          <View style={styles.jewelCore} />
        </Animated.View>
      </View>
    ) : (
      <Animated.View
        style={[
          styles.outerFrameThick,
          {
            flex: 1,
            borderColor: rainbowBorderColor,
            shadowColor: theme.shadow,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.silverSurface,
            active && styles.silverSurfaceActive,
            {
              transform: [
                { perspective: 520 },
                { rotateX: cardRotateX },
                { rotateY: cardRotateY },
              ],
            },
          ]}
        >
          {cardBody}
        </Animated.View>
      </Animated.View>
    )}

    <Pressable
      onPress={onDiscard}
      accessibilityLabel={`Discard ${poi.name}`}
      style={[styles.discardBtn, { shadowColor: theme.shadow }]}
    >
      <Text style={styles.discardText}>✕</Text>
    </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cardRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
    marginBottom: 16,
  },
  outerFrameBattery: {
    padding: 5,
    backgroundColor: '#1A1817',
    borderWidth: 2,
    borderColor: '#1A1817',
    borderRadius: 0,
    transform: [{ translateY: -2 }],
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 4, height: 5 },
    elevation: 8,
    position: 'relative',
  },
  outerFrameThick: {
    borderWidth: 4.5,
    borderBottomWidth: 8,
    borderRightWidth: 8,
    borderRadius: 0,
    transform: [{ translateY: -2 }],
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 7, height: 9 },
    elevation: 10,
  },
  pixelRainbowFrame: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  pixelStripTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    flexDirection: 'row',
  },
  pixelStripBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 5,
    flexDirection: 'row',
  },
  pixelStripLeft: {
    position: 'absolute',
    top: 5,
    bottom: 5,
    left: 0,
    width: 5,
    flexDirection: 'column',
  },
  pixelStripRight: {
    position: 'absolute',
    top: 5,
    bottom: 5,
    right: 0,
    width: 5,
    flexDirection: 'column',
  },
  silverSurface: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#E2E8F0',
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    overflow: 'hidden',
  },
  silverSurfaceActive: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  gradWrap: {
    position: 'absolute',
    top: -12,
    bottom: -12,
  },
  jewelGlintWrap: {
    position: 'absolute',
    top: -11,
    right: -11,
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  jewelV: {
    position: 'absolute',
    width: 3,
    height: 22,
    backgroundColor: '#FFFFFF',
  },
  jewelH: {
    position: 'absolute',
    width: 22,
    height: 3,
    backgroundColor: '#FFFFFF',
  },
  jewelCore: {
    width: 8,
    height: 8,
    backgroundColor: '#FFFFFF',
  },
  sparklePixel: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderWidth: 1,
    borderColor: '#1A1817',
  },
  mainPress: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    padding: 10,
  },
  numberBadge: {
    width: 26,
    height: 26,
    borderWidth: 2,
    borderColor: '#1A1817',
    backgroundColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  numberBadgeActive: {
    backgroundColor: '#3A7D44',
  },
  numberText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    color: '#1A1817',
  },
  numberTextActive: {
    color: '#FFF8E7',
  },
  thumb: {
    width: 68,
    height: 68,
    borderRadius: 0,
    borderWidth: 2,
    borderColor: '#1A1817',
    backgroundColor: '#CBD5E1',
  },
  body: {
    flex: 1,
    justifyContent: 'center',
  },
  postcardBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#1A1817',
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginBottom: 3,
  },
  postcardBadgeText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 9,
    fontWeight: '700',
    color: '#F8FAFC',
    letterSpacing: 0.6,
  },
  title: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  rating: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
    marginTop: 2,
  },
  desc: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    color: '#334155',
    marginTop: 3,
    lineHeight: 15,
  },
  hint: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 9,
    color: '#64748B',
    marginTop: 4,
  },
  discardBtn: {
    width: 34,
    borderWidth: 2.5,
    borderColor: '#1A1817',
    backgroundColor: '#F9D6CE',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateY: -2 }],
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 4, height: 5 },
    elevation: 5,
  },
  discardText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 13,
    fontWeight: '700',
    color: '#C84630',
  },
});
