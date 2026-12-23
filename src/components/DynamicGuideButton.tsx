import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GUIDES, getGuideAvatar, type GuideProfile } from '../data/guides';
import { PAPER_COLORS, PAPER_FONTS } from '../theme/paperMap';

interface DynamicGuideButtonProps {
  selectedGuide: GuideProfile;
  includeSecret?: boolean;
  onPress: () => void;
}

export function DynamicGuideButton({
  selectedGuide,
  includeSecret = false,
  onPress,
}: DynamicGuideButtonProps) {
  const visibleGuides = GUIDES.filter((g) => !g.secret || includeSecret);
  const [cycleIndex, setCycleIndex] = useState(0);
  const bgFade = useRef(new Animated.Value(0)).current;
  const bgX = useRef(new Animated.Value(0)).current;
  const bgY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const animateNext = () => {
      if (!mounted) return;
      const angle = Math.random() * Math.PI * 2;
      const startX = Math.cos(angle) * 28;
      const startY = Math.sin(angle) * 18;
      const endX = -Math.cos(angle) * 26;
      const endY = -Math.sin(angle) * 16;

      bgFade.setValue(0);
      bgX.setValue(startX);
      bgY.setValue(startY);

      Animated.sequence([
        Animated.parallel([
          Animated.timing(bgFade, {
            toValue: 0.85,
            duration: 1200,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(bgX, {
            toValue: 0,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(bgY, {
            toValue: 0,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(bgFade, {
            toValue: 0,
            duration: 1200,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(bgX, {
            toValue: endX,
            duration: 1400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(bgY, {
            toValue: endY,
            duration: 1400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ]).start(({ finished }) => {
        if (!finished || !mounted) return;
        setCycleIndex((prev) => (prev + 1) % visibleGuides.length);
        timeoutId = setTimeout(animateNext, 80);
      });
    };

    animateNext();

    return () => {
      mounted = false;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [bgFade, bgX, bgY]);

  const previewGuide = visibleGuides[cycleIndex % visibleGuides.length] ?? selectedGuide;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.heroCard, pressed && styles.heroCardPressed]}
    >
      <View style={styles.heroImageWrap}>
        <Animated.View
          style={[
            styles.bgLayer,
            {
              opacity: bgFade,
              transform: [{ translateX: bgX }, { translateY: bgY }, { scale: 1.28 }],
            },
          ]}
        >
          <ImageBackground
            source={getGuideAvatar(previewGuide.avatarKey)}
            style={styles.bgImage}
            resizeMode="cover"
          />
        </Animated.View>

        <View style={styles.heroOverlayWarm}>
          <View style={styles.guideBtnHeader}>
            <View style={styles.avatarFrame}>
              <Image
                source={getGuideAvatar(selectedGuide.avatarKey)}
                style={styles.guideBtnAvatar}
                resizeMode="contain"
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.heroBadge}>
                [ ACTIVE: {selectedGuide.name.toUpperCase()} ]
              </Text>
              <Text style={styles.heroTitle}>SELECT GUIDE</Text>
            </View>
          </View>
          <Text style={styles.heroSubtitle}>
            Choose who narrates your walk and what places appear on your route
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderWidth: 3,
    borderColor: PAPER_COLORS.ink,
    borderRadius: 0,
    marginBottom: 18,
    overflow: 'hidden',
    backgroundColor: PAPER_COLORS.paperSheet,
    shadowColor: PAPER_COLORS.ink,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 4, height: 4 },
    elevation: 4,
  },
  heroCardPressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
    shadowOffset: { width: 2, height: 2 },
  },
  heroImageWrap: {
    width: '100%',
    minHeight: 155,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  bgLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  bgImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlayWarm: {
    backgroundColor: 'rgba(42, 33, 27, 0.74)',
    padding: 16,
    borderTopWidth: 2,
    borderTopColor: PAPER_COLORS.ink,
  },
  guideBtnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarFrame: {
    borderWidth: 2,
    borderColor: PAPER_COLORS.paperSheet,
    backgroundColor: PAPER_COLORS.parchment,
  },
  guideBtnAvatar: {
    width: 48,
    height: 48,
  },
  heroBadge: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: PAPER_COLORS.brassLight,
    letterSpacing: 1,
    marginBottom: 2,
  },
  heroTitle: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 22,
    fontWeight: '700',
    color: '#FFF8E7',
    letterSpacing: 1,
  },
  cyclingName: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: '#8CE99A',
    marginTop: 2,
  },
  heroSubtitle: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    color: '#E6DEC3',
    marginTop: 6,
    lineHeight: 17,
  },
});
