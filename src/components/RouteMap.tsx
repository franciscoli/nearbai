import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline, type MapPressEvent } from 'react-native-maps';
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

const DEFAULT_CENTER: Coordinates = { latitude: 38.7223, longitude: -9.1393 };

const PAPER_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#f3ece0' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#5c4f42' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#faf6ec' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#dde4d7' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#e6decb' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#d8ccb4' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#c8d6d5' }] },
];

const DISCO_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#160e29' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#e9d5ff' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0c0718' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#192a38' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2b1b4d' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#5b216e' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0b182e' }] },
];

const OWL_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#11241e' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#f4efe0' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#07120e' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#1b4332' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#24493d' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#6b4c1e' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0d2633' }] },
];

export function RouteMap({
  origin,
  destination,
  debugPointC,
  path,
  waypoints = [],
  initialCenter,
  userLocation,
  followUser = false,
  isDisco = false,
  isOwl = false,
  theme = PAPER_COLORS,
  onMapPress,
}: RouteMapProps) {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const mapRef = useRef<MapView | null>(null);

  const fitRoute = () => {
    if (followUser) return;
    const coords: Coordinates[] = [];
    if (path.length > 1) {
      coords.push(...path);
    } else {
      if (origin) coords.push(origin);
      if (destination) coords.push(destination);
    }
    coords.push(...waypoints.map((w) => w.location));

    if (coords.length >= 2) {
      mapRef.current?.fitToCoordinates(coords, {
        edgePadding: { top: 44, right: 44, bottom: 44, left: 44 },
        animated: true,
      });
    } else if (coords.length === 1) {
      mapRef.current?.animateToRegion(
        {
          latitude: coords[0].latitude,
          longitude: coords[0].longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        },
        300
      );
    }
  };

  useEffect(() => {
    if (followUser && userLocation) {
      mapRef.current?.animateCamera(
        {
          center: userLocation,
          zoom: 17,
          pitch: 30,
        },
        { duration: 600 }
      );
      return;
    }
    const timer = setTimeout(fitRoute, 150);
    return () => clearTimeout(timer);
  }, [
    origin?.latitude,
    origin?.longitude,
    destination?.latitude,
    destination?.longitude,
    path,
    waypoints,
    followUser,
    userLocation?.latitude,
    userLocation?.longitude,
  ]);

  const fallback = origin ?? destination ?? initialCenter ?? DEFAULT_CENTER;
  const initialRegion = {
    latitude: fallback.latitude,
    longitude: fallback.longitude,
    latitudeDelta: 0.025,
    longitudeDelta: 0.025,
  };

  const handlePress = (event: MapPressEvent) => {
    if (!onMapPress) return;
    const { latitude, longitude } = event.nativeEvent.coordinate;
    onMapPress({ latitude, longitude });
  };

  return (
    <View style={styles.frame}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={initialRegion}
        customMapStyle={isDisco ? DISCO_MAP_STYLE : isOwl ? OWL_MAP_STYLE : PAPER_MAP_STYLE}
        userInterfaceStyle={isDisco || isOwl ? 'dark' : 'light'}
        showsUserLocation
        showsCompass={false}
        onPress={handlePress}
        onMapReady={fitRoute}
      >
        {origin ? (
          <Marker
            coordinate={origin}
            title="Origin (Point A)"
            pinColor={theme.forest}
          />
        ) : null}
        {destination ? (
          <Marker
            coordinate={destination}
            title="Destination (Point B)"
            pinColor={theme.terracotta}
          />
        ) : null}
        {debugPointC ? (
          <Marker
            coordinate={debugPointC}
            title="Simulated Position (Point C)"
            pinColor="#4CC9F0"
          />
        ) : null}
        {waypoints.map((wp) => (
          <Marker
            key={`${wp.id}-${wp.selected ? 'sel' : 'unsel'}`}
            coordinate={wp.location}
            title={`#${wp.number} ${wp.name}`}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View
              style={[
                styles.waypointPin,
                wp.selected ? styles.waypointPinSelected : styles.waypointPinUnselected,
              ]}
            >
              <Text
                style={[
                  styles.waypointPinText,
                  wp.selected ? styles.waypointPinTextSelected : styles.waypointPinTextUnselected,
                ]}
              >
                {wp.number}
              </Text>
            </View>
          </Marker>
        ))}
        {path.length > 1 ? (
          <Polyline
            key={`route-${path.length}-${waypoints.length}-${isDisco ? 'd' : isOwl ? 'o' : 'p'}`}
            coordinates={path}
            strokeColor={theme.terracotta}
            strokeWidth={4}
          />
        ) : null}
      </MapView>
    </View>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    frame: {
      height: 260,
      borderRadius: 0,
      overflow: 'hidden',
      borderWidth: 3,
      borderColor: theme.rule,
      marginBottom: 14,
      backgroundColor: theme.paperFold,
      shadowColor: theme.shadow,
      shadowOpacity: 1,
      shadowRadius: 0,
      shadowOffset: { width: 3, height: 3 },
      elevation: 3,
    },
    map: {
      flex: 1,
    },
    waypointPin: {
      minWidth: 24,
      height: 24,
      paddingHorizontal: 5,
      borderWidth: 2,
      borderColor: theme.rule,
      alignItems: 'center',
      justifyContent: 'center',
    },
    waypointPinSelected: {
      backgroundColor: theme.forest,
    },
    waypointPinUnselected: {
      backgroundColor: theme.brassLight,
    },
    waypointPinText: {
      fontFamily: PAPER_FONTS.mono,
      fontSize: 11,
      fontWeight: '700',
    },
    waypointPinTextSelected: {
      color: theme.onAccent,
    },
    waypointPinTextUnselected: {
      color: theme.ink,
    },
  });
}
