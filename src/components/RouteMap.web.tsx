import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PAPER_COLORS, PAPER_FONTS, type ThemeColors } from '../theme/paperMap';
import type { Coordinates } from '../types/restaurant';

export interface RouteWaypoint {
  id: string;
  name: string;
  number: number;
  selected?: boolean;
  location: Coordinates;
}

interface RouteMapProps {
  origin: Coordinates | null;
  destination: Coordinates | null;
  debugPointC?: Coordinates | null;
  path: Coordinates[];
  waypoints?: RouteWaypoint[];
  initialCenter?: Coordinates | null;
  userLocation?: Coordinates | null;
  followUser?: boolean;
  isDisco?: boolean;
  isOwl?: boolean;
  theme?: ThemeColors;
  onMapPress?: (coords: Coordinates) => void;
}

export function RouteMap({ origin, destination, path, waypoints = [] }: RouteMapProps) {
  return (
    <View style={styles.fallback}>
      <Text style={styles.title}>Map preview is available on iOS & Android</Text>
      <Text style={styles.meta}>
        {origin ? `${origin.latitude.toFixed(4)}, ${origin.longitude.toFixed(4)}` : 'No Origin'} →{' '}
        {destination
          ? `${destination.latitude.toFixed(4)}, ${destination.longitude.toFixed(4)}`
          : 'No Destination'}{' '}
        ({path.length} points{waypoints.length > 0 ? `, ${waypoints.length} stops` : ''})
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    padding: 16,
    borderRadius: 0,
    borderWidth: 2.5,
    borderColor: PAPER_COLORS.ink,
    backgroundColor: PAPER_COLORS.paperFold,
    marginBottom: 14,
    alignItems: 'center',
    shadowColor: PAPER_COLORS.ink,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
  },
  title: {
    fontFamily: PAPER_FONTS.serif,
    fontSize: 14,
    fontWeight: '700',
    color: PAPER_COLORS.ink,
  },
  meta: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    color: PAPER_COLORS.inkMuted,
    marginTop: 4,
  },
});
