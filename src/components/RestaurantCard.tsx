import React, { useMemo } from 'react';
import { Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { PAPER_COLORS, PAPER_FONTS, type ThemeColors } from '../theme/paperMap';
import type { Restaurant } from '../types/restaurant';
import { formatDistance } from '../utils/distance';

interface RestaurantCardProps {
  restaurant: Restaurant;
  theme?: ThemeColors;
  onRouteThere?: () => void;
}

const PRICE_MAP: Record<string, string> = {
  PRICE_LEVEL_FREE: 'Free',
  PRICE_LEVEL_INEXPENSIVE: '$',
  PRICE_LEVEL_MODERATE: '$$',
  PRICE_LEVEL_EXPENSIVE: '$$$',
  PRICE_LEVEL_VERY_EXPENSIVE: '$$$$',
};

export function RestaurantCard({
  restaurant,
  theme = PAPER_COLORS,
  onRouteThere,
}: RestaurantCardProps) {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const openInMaps = () => {
    if (restaurant.googleMapsUri) {
      Linking.openURL(restaurant.googleMapsUri);
      return;
    }
    const { latitude, longitude } = restaurant.location;
    const label = encodeURIComponent(restaurant.name);
    const url =
      Platform.OS === 'ios'
        ? `maps:0,0?q=${label}@${latitude},${longitude}`
        : `geo:${latitude},${longitude}?q=${latitude},${longitude}(${label})`;
    Linking.openURL(url);
  };

  const price = restaurant.priceLevel ? PRICE_MAP[restaurant.priceLevel] : undefined;

  return (
    <Pressable
      onPress={openInMaps}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      {restaurant.photoUrl ? (
        <Image source={{ uri: restaurant.photoUrl }} style={styles.photo} resizeMode="cover" />
      ) : null}

      <View style={styles.headerRow}>
        <Text style={styles.name} numberOfLines={1}>
          {restaurant.name}
        </Text>
        <View style={styles.distanceBadge}>
          <Text style={styles.distanceText}>{formatDistance(restaurant.distanceKm)}</Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        {restaurant.cuisine ? <Text style={styles.cuisine}>{restaurant.cuisine}</Text> : null}
        {typeof restaurant.rating === 'number' ? (
          <Text style={styles.rating}>
            ★ {restaurant.rating.toFixed(1)}
            {restaurant.userRatingCount ? ` (${restaurant.userRatingCount})` : ''}
          </Text>
        ) : null}
        {price ? <Text style={styles.price}>{price}</Text> : null}
        {typeof restaurant.openNow === 'boolean' ? (
          <View style={[styles.statusBadge, restaurant.openNow ? styles.openBadge : styles.closedBadge]}>
            <Text style={[styles.statusText, restaurant.openNow ? styles.openText : styles.closedText]}>
              {restaurant.openNow ? 'Open' : 'Closed'}
            </Text>
          </View>
        ) : null}
      </View>

      {restaurant.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {restaurant.description}
        </Text>
      ) : null}

      <Text style={styles.address} numberOfLines={2}>
        ⌖ {restaurant.address}
      </Text>

      {onRouteThere ? (
        <Pressable onPress={onRouteThere} style={styles.routeBtn}>
          <Text style={styles.routeBtnText}>ROUTE ME THERE →</Text>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: theme.paperSheet,
      borderRadius: 0,
      padding: 14,
      marginBottom: 14,
      borderWidth: 2.5,
      borderColor: theme.rule,
      borderLeftWidth: 6,
      borderLeftColor: theme.forest,
      shadowColor: theme.shadow,
      shadowOpacity: 1,
      shadowRadius: 0,
      shadowOffset: { width: 3, height: 3 },
      elevation: 3,
    },
    cardPressed: {
      backgroundColor: theme.paperFold,
      transform: [{ translateX: 2 }, { translateY: 2 }],
      shadowOffset: { width: 1, height: 1 },
    },
    photo: {
      width: '100%',
      height: 130,
      borderRadius: 0,
      marginBottom: 10,
      borderWidth: 2,
      borderColor: theme.rule,
      backgroundColor: theme.paperFold,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      paddingBottom: 6,
      borderBottomWidth: 2,
      borderBottomColor: theme.paperFold,
    },
    name: {
      flex: 1,
      fontFamily: PAPER_FONTS.mono,
      fontSize: 15,
      fontWeight: '700',
      color: theme.ink,
    },
    distanceBadge: {
      backgroundColor: theme.forestLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 0,
      borderWidth: 2,
      borderColor: theme.rule,
    },
    distanceText: {
      fontFamily: PAPER_FONTS.mono,
      fontSize: 11,
      fontWeight: '700',
      color: theme.forest,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 8,
      marginTop: 8,
    },
    cuisine: {
      fontFamily: PAPER_FONTS.mono,
      fontSize: 12,
      color: theme.inkMuted,
    },
    rating: {
      fontFamily: PAPER_FONTS.mono,
      fontSize: 12,
      color: theme.brass,
      fontWeight: '700',
    },
    price: {
      fontFamily: PAPER_FONTS.mono,
      fontSize: 12,
      color: theme.forest,
      fontWeight: '700',
    },
    statusBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 0,
      borderWidth: 1.5,
    },
    openBadge: {
      backgroundColor: theme.forestLight,
      borderColor: theme.forest,
    },
    closedBadge: {
      backgroundColor: theme.terracottaLight,
      borderColor: theme.terracotta,
    },
    statusText: {
      fontFamily: PAPER_FONTS.mono,
      fontSize: 10,
      fontWeight: '700',
      textTransform: 'uppercase',
    },
    openText: {
      color: theme.forest,
    },
    closedText: {
      color: theme.terracotta,
    },
    description: {
      marginTop: 7,
      fontFamily: PAPER_FONTS.serif,
      fontSize: 13,
      color: theme.ink,
      lineHeight: 18,
    },
    address: {
      marginTop: 8,
      fontFamily: PAPER_FONTS.mono,
      fontSize: 11,
      color: theme.inkLight,
      lineHeight: 16,
    },
    routeBtn: {
      marginTop: 10,
      backgroundColor: theme.terracotta,
      borderWidth: 2,
      borderColor: theme.rule,
      paddingVertical: 8,
      paddingHorizontal: 12,
      alignItems: 'center',
    },
    routeBtnText: {
      fontFamily: PAPER_FONTS.mono,
      fontSize: 11,
      fontWeight: '700',
      color: theme.onAccent,
      letterSpacing: 0.6,
    },
  });
}
