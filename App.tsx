import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Easing,
  FlatList,
  Image,
  ImageBackground,
  Linking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  Vibration,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Location from 'expo-location';
import { NavigationBar } from 'expo-navigation-bar';
import * as Speech from 'expo-speech';
import appConfig from './app.json';
import { CloudRevealOverlay } from './src/components/CloudRevealOverlay';
import { DynamicGuideButton } from './src/components/DynamicGuideButton';
import { PostcardPoiCard, type BatteryStyle } from './src/components/PostcardPoiCard';
import { RadarRevealOverlay } from './src/components/RadarRevealOverlay';
import { RestaurantCard } from './src/components/RestaurantCard';
import { RouteMap } from './src/components/RouteMap';
import {
  GUIDES,
  getGuideAvatar,
  getGuideBackground,
  getGuideById,
  getGuideIcons,
  getGuideIntroAudio,
  getGuideNearbyTypes,
  getGuideTalkingAvatar,
  getGuideThinkingPhrase,
} from './src/data/guides';
import { synthesizeMonumentSpeech } from './src/services/elevenLabsApi';
import {
  answerMonumentFollowUp,
  curatePostcardMustSees,
  generateMonumentStory,
} from './src/services/geminiApi';
import {
  fetchNearbyRestaurants,
  fetchPlacesAlongRoute,
  PLACE_CATEGORIES,
  resolvePostcardPlaces,
} from './src/services/placesApi';
import { computeRoute, formatDuration, type RouteResult } from './src/services/routesApi';
import { getThemeColors, PAPER_FONTS, type ThemeColors } from './src/theme/paperMap';
import type { Coordinates, Restaurant } from './src/types/restaurant';
import { calculateDistanceKm, formatDistance } from './src/utils/distance';

const PRESET_RADII_KM = [1, 2, 5, 10, 25];
const PRESET_ROUTE_RANGES_KM = [0.2, 0.5, 1, 2, 5];
const MIN_STAR_OPTIONS = [
  { value: 0, label: 'All ★' },
  { value: 3.5, label: '3.5★+' },
  { value: 4.0, label: '4.0★+' },
  { value: 4.5, label: '4.5★+' },
];
const ROUTE_POI_FILTERS = [
  { id: 'guide', label: 'Guide Pick', textQuery: '' },
  { id: 'monuments', label: 'Monuments', textQuery: 'monument OR historical landmark' },
  { id: 'museums', label: 'Museums', textQuery: 'museum OR art gallery' },
  { id: 'food', label: 'Food & Markets', textQuery: 'restaurant OR food market' },
  { id: 'nightlife', label: 'Bars & Cafes', textQuery: 'bar OR nightclub OR coffee shop' },
  { id: 'sightseeing', label: 'Sightseeing', textQuery: 'scenic viewpoint OR lookout' },
];
const ENV_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY ?? '';
const ENV_GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '';
const ENV_ELEVEN_LABS_API_KEY =
  process.env.EXPO_PUBLIC_ELEVEN_LABS_API_KEY ?? process.env.ELEVEN_LABS_API_KEY ?? '';
const MONUMENT_PREFETCH_DISTANCE_METERS = 20;
const MONUMENT_TRIGGER_DISTANCE_METERS = 5;

function parseCoordPair(latRaw: string, lonRaw: string): Coordinates | null {
  const lat = Number(latRaw.trim().replace(',', '.'));
  const lon = Number(lonRaw.trim().replace(',', '.'));
  if (
    !latRaw.trim() ||
    !lonRaw.trim() ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return null;
  }
  return { latitude: lat, longitude: lon };
}

function TalkingGuideAvatar({
  avatarKey,
  isSpeaking,
  theme,
}: {
  avatarKey: string;
  isSpeaking: boolean;
  theme: ThemeColors;
}) {
  const [mouthOpen, setMouthOpen] = useState(false);

  useEffect(() => {
    if (!isSpeaking) {
      setMouthOpen(false);
      return;
    }
    const interval = setInterval(() => {
      setMouthOpen((prev) => !prev);
    }, 170);
    return () => clearInterval(interval);
  }, [isSpeaking]);

  return (
    <View
      style={{
        width: 58,
        height: 58,
        borderWidth: 2,
        borderColor: theme.ink,
        backgroundColor: theme.parchment,
        position: 'relative',
      }}
    >
      <Image
        source={getGuideAvatar(avatarKey)}
        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
        resizeMode="contain"
        fadeDuration={0}
      />
      <Image
        source={getGuideTalkingAvatar(avatarKey)}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          opacity: mouthOpen ? 1 : 0,
        }}
        resizeMode="contain"
        fadeDuration={0}
      />
    </View>
  );
}

function PixelFollowUpLoader({ theme, phrase }: { theme: ThemeColors; phrase: string }) {
  const stepAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(stepAnim, {
        toValue: 3,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [stepAnim]);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 10,
        padding: 8,
        backgroundColor: theme.paperFold,
        borderWidth: 2,
        borderColor: theme.ink,
      }}
    >
      {[0, 1, 2].map((i) => {
        const translateY = stepAnim.interpolate({
          inputRange: [i - 0.5, i, i + 0.5, i + 1],
          outputRange: [0, -5, 0, 0],
          extrapolate: 'clamp',
        });
        return (
          <Animated.View
            key={i}
            style={{
              width: 9,
              height: 9,
              backgroundColor: i === 1 ? theme.terracotta : theme.forest,
              borderWidth: 1.5,
              borderColor: theme.ink,
              transform: [{ translateY }],
            }}
          />
        );
      })}
      <Text
        style={{
          flex: 1,
          fontFamily: PAPER_FONTS.mono,
          fontSize: 10,
          fontWeight: '700',
          color: theme.ink,
          letterSpacing: 0.3,
        }}
        numberOfLines={2}
      >
        {phrase}
      </Text>
    </View>
  );
}

export default function App() {
  const [screen, setScreen] = useState<'home' | 'explore' | 'route' | 'guides'>('home');
  const [guidesReturnTo, setGuidesReturnTo] = useState<'home' | 'route' | 'explore'>('home');
  const [selectedGuideId, setSelectedGuideId] = useState<string>('tour-guide');
  const [routePoiFilterId, setRoutePoiFilterId] = useState<string>('guide');
  const [showClouds, setShowClouds] = useState<boolean>(false);
  const [showRadar, setShowRadar] = useState<boolean>(false);
  const navAnim = useRef(new Animated.Value(1)).current;
  const navDirectionRef = useRef<'forward' | 'back'>('forward');

  const selectedGuide = getGuideById(selectedGuideId);
  const isDisco = selectedGuideId === 'disco-dancer';
  const isOwl = selectedGuideId === 'owl';
  const isDarkTheme = isDisco || isOwl;
  const theme = getThemeColors(selectedGuideId);
  const styles = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    NavigationBar.setStyle(isDarkTheme ? 'light' : 'dark');
    NavigationBar.setHidden(true);
  }, [isDarkTheme]);

  const navigateTo = useCallback(
    (nextScreen: 'home' | 'explore' | 'route' | 'guides', direction?: 'forward' | 'back') => {
      setError(null);
      const resolvedDir = direction ?? (nextScreen === 'home' ? 'back' : 'forward');
      navDirectionRef.current = resolvedDir;
      if (nextScreen === 'route' && resolvedDir === 'forward') {
        setShowClouds(true);
        setShowRadar(false);
      } else if (nextScreen === 'explore' && resolvedDir === 'forward') {
        setShowRadar(true);
        setShowClouds(false);
      } else {
        setShowClouds(false);
        setShowRadar(false);
      }
      setScreen(nextScreen);
      navAnim.setValue(0);
      Animated.timing(navAnim, {
        toValue: 1,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    },
    [navAnim]
  );

  const slideTranslateX = navAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [navDirectionRef.current === 'forward' ? 56 : -56, 0],
  });
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>('Locating...');
  const [useManualCoords, setUseManualCoords] = useState<boolean>(false);
  const [latInput, setLatInput] = useState<string>('');
  const [lonInput, setLonInput] = useState<string>('');
  const [radiusInput, setRadiusInput] = useState<string>('5');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['guide-pick']);
  const [apiKey, setApiKey] = useState<string>(ENV_API_KEY);
  const [geminiApiKey, setGeminiApiKey] = useState<string>(ENV_GEMINI_API_KEY);
  const [elevenLabsApiKey, setElevenLabsApiKey] = useState<string>(ENV_ELEVEN_LABS_API_KEY);
  const [showKeyInput, setShowKeyInput] = useState<boolean>(
    !ENV_API_KEY || ENV_API_KEY === 'your_google_places_api_key_here'
  );
  const [showVersionSignature, setShowVersionSignature] = useState<boolean>(false);
  const [unlockedSecretGuide, setUnlockedSecretGuide] = useState<boolean>(false);
  const [batterySaveMode, setBatterySaveMode] = useState<boolean>(false);
  const [selectedBatteryStyle] = useState<BatteryStyle>('rb-neon');
  const apiKeyTapCountRef = useRef<number>(0);
  const apiKeyTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guideComboRef = useRef<number[]>([]);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loadingLocation, setLoadingLocation] = useState<boolean>(false);
  const [loadingPlaces, setLoadingPlaces] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);
  const [thinkingPhrase, setThinkingPhrase] = useState<string>('Thinking about this place...');

  const [pinnedOrigin, setPinnedOrigin] = useState<Coordinates | null>(null);
  const [pinnedDestination, setPinnedDestination] = useState<Coordinates | null>(null);
  const [debugPointC, setDebugPointC] = useState<Coordinates | null>(null);
  const [activePinTarget, setActivePinTarget] = useState<'origin' | 'destination' | 'debugC'>('origin');
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [routeEndpoints, setRouteEndpoints] = useState<{
    origin: Coordinates;
    destination: Coordinates;
  } | null>(null);
  const [loadingRoute, setLoadingRoute] = useState<boolean>(false);
  const [routeMonuments, setRouteMonuments] = useState<Restaurant[]>([]);
  const [selectedMonumentIds, setSelectedMonumentIds] = useState<string[]>([]);
  const [includeWormPostcards, setIncludeWormPostcards] = useState<boolean>(false);
  const [postcardCity, setPostcardCity] = useState<string | null>(null);
  const [postcardError, setPostcardError] = useState<string | null>(null);
  const [loadingPostcards, setLoadingPostcards] = useState<boolean>(false);
  const [minStars, setMinStars] = useState<number>(0);
  const [poiListTab, setPoiListTab] = useState<'route' | 'postcards'>('route');
  const [inspectedPoi, setInspectedPoi] = useState<Restaurant | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (inspectedPoi) {
        setInspectedPoi(null);
        return true;
      }
      if (screen === 'guides') {
        navigateTo(guidesReturnTo, 'back');
        return true;
      }
      if (screen !== 'home') {
        navigateTo('home', 'back');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [inspectedPoi, screen, guidesReturnTo, navigateTo]);
  const [poiLimit, setPoiLimit] = useState<number>(10);
  const [routeRangeInput, setRouteRangeInput] = useState<string>('0.5');
  const [loadingMonuments, setLoadingMonuments] = useState<boolean>(false);
  const [isTrackingRoute, setIsTrackingRoute] = useState<boolean>(false);
  const [liveUserLocation, setLiveUserLocation] = useState<Coordinates | null>(null);
  const [arrivedBanner, setArrivedBanner] = useState<string | null>(null);
  const [monumentStory, setMonumentStory] = useState<{
    name: string;
    address?: string;
    description?: string;
    text: string;
    isPostcard?: boolean;
  } | null>(null);
  const [followUpInput, setFollowUpInput] = useState<string>('');
  const [loadingFollowUp, setLoadingFollowUp] = useState<boolean>(false);
  const [loadingStory, setLoadingStory] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [nearestMonument, setNearestMonument] = useState<{
    name: string;
    distanceMeters: number;
  } | null>(null);
  const alertedMonumentIdsRef = useRef<Set<string>>(new Set());
  const prefetchedGuidesRef = useRef<
    Map<string, Promise<{ text: string; audioUri?: string }>>
  >(new Map());
  const chimePlayer = useAudioPlayer(require('./assets/chime.wav'));
  const guidePlayer = useAudioPlayer(null);
  const guidePlayerStatus = useAudioPlayerStatus(guidePlayer);
  const introPlayer = useAudioPlayer(null);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  useEffect(() => {
    if (
      guidePlayerStatus.didJustFinish ||
      (isSpeaking &&
        !guidePlayerStatus.playing &&
        guidePlayerStatus.duration > 0 &&
        guidePlayerStatus.currentTime >= guidePlayerStatus.duration - 0.15)
    ) {
      setIsSpeaking(false);
    }
  }, [
    guidePlayerStatus.didJustFinish,
    guidePlayerStatus.playing,
    guidePlayerStatus.currentTime,
    guidePlayerStatus.duration,
    isSpeaking,
  ]);

  const parsedRadiusKm = Number(radiusInput.replace(',', '.'));

  const getIncludedTypes = useCallback(
    (categoryIds: string[]): string[] => {
      const types: string[] = [];
      if (categoryIds.includes('guide-pick')) {
        types.push(...getGuideNearbyTypes(selectedGuideId));
      }
      types.push(
        ...PLACE_CATEGORIES.filter((cat) => categoryIds.includes(cat.id)).flatMap(
          (cat) => cat.includedTypes
        )
      );
      return types.length > 0 ? Array.from(new Set(types)) : getGuideNearbyTypes(selectedGuideId);
    },
    [selectedGuideId]
  );

  const searchRestaurants = useCallback(
    async (coords: Coordinates, radiusKm: number, key: string, categoryIds: string[]) => {
      if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 50) {
        setError('Please enter a radius between 0.1 and 50 km.');
        return;
      }

      setLoadingPlaces(true);
      setError(null);
      try {
        const results = await fetchNearbyRestaurants({
          location: coords,
          radiusKm,
          apiKey: key,
          includedTypes: getIncludedTypes(categoryIds),
        });
        setRestaurants(results);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch nearby places.');
      } finally {
        setLoadingPlaces(false);
      }
    },
    [getIncludedTypes]
  );

  const refreshLocation = useCallback(async (): Promise<Coordinates | null> => {
    setLoadingLocation(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationLabel('Permission denied');
        setError('Location permission is required to find restaurants near you.');
        return null;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const coords: Coordinates = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      setLocation(coords);
      setLatInput(coords.latitude.toFixed(6));
      setLonInput(coords.longitude.toFixed(6));
      setPinnedOrigin((prev) => prev ?? coords);

      try {
        const [place] = await Location.reverseGeocodeAsync(coords);
        if (place) {
          const parts = [place.district || place.street, place.city || place.region].filter(
            Boolean
          );
          setLocationLabel(
            parts.length > 0
              ? parts.join(', ')
              : `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`
          );
        } else {
          setLocationLabel(`${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`);
        }
      } catch {
        setLocationLabel(`${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`);
      }

      return coords;
    } catch (err) {
      setLocationLabel('Unavailable');
      setError(err instanceof Error ? err.message : 'Could not determine your location.');
      return null;
    } finally {
      setLoadingLocation(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const coords = await refreshLocation();
      if (mounted && coords && ENV_API_KEY && ENV_API_KEY !== 'your_google_places_api_key_here') {
        await searchRestaurants(coords, 5, ENV_API_KEY, ['restaurant']);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshLocation, searchRestaurants]);

  const parseManualCoords = useCallback((): Coordinates | null => {
    const lat = Number(latInput.trim().replace(',', '.'));
    const lon = Number(lonInput.trim().replace(',', '.'));
    if (
      !latInput.trim() ||
      !lonInput.trim() ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      setError('Enter valid coordinates: latitude (-90 to 90) and longitude (-180 to 180).');
      return null;
    }
    const coords = { latitude: lat, longitude: lon };
    setLocation(coords);
    setLocationLabel(`Manual: ${lat.toFixed(4)}, ${lon.toFixed(4)}`);
    return coords;
  }, [latInput, lonInput]);

  const handleToggleManual = async () => {
    setError(null);
    if (useManualCoords) {
      setUseManualCoords(false);
      await refreshLocation();
    } else {
      if (location) {
        setLatInput(location.latitude.toFixed(6));
        setLonInput(location.longitude.toFixed(6));
      }
      setUseManualCoords(true);
    }
  };

  const handleSearch = async () => {
    const coords = useManualCoords
      ? parseManualCoords()
      : (location ?? (await refreshLocation()));
    if (!coords) return;
    await searchRestaurants(coords, parsedRadiusKm, apiKey, selectedCategories);
  };

  const handleRouteToPlace = async (place: Restaurant) => {
    const origin = useManualCoords
      ? parseManualCoords()
      : (location ?? (await refreshLocation()));
    if (!origin) return;

    const url = `https://www.google.com/maps/dir/?api=1&origin=${origin.latitude},${origin.longitude}&destination=${place.location.latitude},${place.location.longitude}&travelmode=walking`;
    await Linking.openURL(url);
  };

  const handlePresetPress = async (km: number) => {
    setRadiusInput(String(km));
    const coords = useManualCoords ? parseManualCoords() : location;
    if (coords && apiKey.trim() && apiKey !== 'your_google_places_api_key_here') {
      await searchRestaurants(coords, km, apiKey, selectedCategories);
    }
  };

  const handleToggleCategory = async (categoryId: string) => {
    const exists = selectedCategories.includes(categoryId);
    const next = exists
      ? selectedCategories.length > 1
        ? selectedCategories.filter((id) => id !== categoryId)
        : selectedCategories
      : [...selectedCategories, categoryId];
    setSelectedCategories(next);

    const coords = useManualCoords ? parseManualCoords() : location;
    if (coords && apiKey.trim() && apiKey !== 'your_google_places_api_key_here') {
      await searchRestaurants(coords, parsedRadiusKm, apiKey, next);
    }
  };

  const handleMapPress = (coords: Coordinates) => {
    setError(null);
    if (activePinTarget === 'debugC') {
      setDebugPointC(coords);
      checkMonumentProximity(coords, true);
      return;
    }

    setRouteResult(null);
    setRouteMonuments([]);
    setSelectedMonumentIds([]);
    setIsTrackingRoute(false);

    if (activePinTarget === 'origin') {
      setPinnedOrigin(coords);
      setActivePinTarget('destination');
    } else {
      setPinnedDestination(coords);
    }
  };

  const handleComputeRoute = async () => {
    if (!pinnedOrigin || !pinnedDestination) {
      setError('Tap on the map to place both Origin (Point A) and Destination (Point B) pins.');
      return;
    }

    setLoadingRoute(true);
    setError(null);
    setRouteMonuments([]);
    setSelectedMonumentIds([]);
    try {
      const result = await computeRoute({
        origin: pinnedOrigin,
        destination: pinnedDestination,
        travelMode: 'WALK',
        apiKey,
      });
      setRouteEndpoints({ origin: pinnedOrigin, destination: pinnedDestination });
      setRouteResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to compute route.');
    } finally {
      setLoadingRoute(false);
    }
  };

  const parsedRouteRangeKm = Number(routeRangeInput.replace(',', '.'));

  const handleFindMonumentsAlongRoute = async (
    overrideRangeKm?: number,
    overridePoiFilterId?: string,
    overrideLimit?: number,
    overrideIncludeWorm?: boolean
  ) => {
    if (!routeResult?.encodedPolyline || !routeEndpoints) return;
    const rangeKm = overrideRangeKm ?? parsedRouteRangeKm;
    if (!Number.isFinite(rangeKm) || rangeKm <= 0 || rangeKm > 25) {
      setError('Enter a route lookup range between 0.05 and 25 km.');
      return;
    }

    const activeFilterId = overridePoiFilterId ?? routePoiFilterId;
    const activeFilter = ROUTE_POI_FILTERS.find((f) => f.id === activeFilterId);
    const textQuery =
      activeFilter && activeFilter.id !== 'guide'
        ? activeFilter.textQuery
        : selectedGuide.routeTextQuery;
    const targetLimit = overrideLimit ?? poiLimit;
    const shouldIncludeWorm =
      selectedGuide.id === 'worm' || (overrideIncludeWorm ?? includeWormPostcards);

    setLoadingMonuments(true);
    setLoadingPostcards(shouldIncludeWorm);
    if (!shouldIncludeWorm) {
      setPostcardCity(null);
    }
    setPostcardError(null);
    setError(null);
    try {
      const effectiveGeminiKey =
        geminiApiKey.trim() && geminiApiKey.trim() !== 'your_gemini_api_key_here'
          ? geminiApiKey
          : apiKey;

      const postcardPromise = (async (): Promise<Restaurant[]> => {
        if (!shouldIncludeWorm) return [];
        try {
          let city = '';
          let country = '';
          try {
            const [geo] = await Location.reverseGeocodeAsync(routeEndpoints.origin);
            city = geo?.city || geo?.subregion || geo?.region || '';
            country = geo?.country || '';
          } catch {
            // Device geocoder may fail without GPS permission; fall back to Nominatim
          }

          if (!city) {
            const nomRes = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${routeEndpoints.origin.latitude}&lon=${routeEndpoints.origin.longitude}`,
              { headers: { 'User-Agent': 'nearbai-app/1.0' } }
            );
            if (nomRes.ok) {
              const nomData = (await nomRes.json()) as {
                address?: { city?: string; town?: string; village?: string; county?: string; country?: string };
              };
              city =
                nomData.address?.city ||
                nomData.address?.town ||
                nomData.address?.village ||
                nomData.address?.county ||
                '';
              country = nomData.address?.country || country;
            }
          }

          if (!city) {
            setPostcardError('Could not detect city for postcard spots.');
            return [];
          }

          setPostcardCity(city);
          const names = await curatePostcardMustSees({
            city,
            country,
            apiKey: effectiveGeminiKey,
          });
          return await resolvePostcardPlaces({
            names,
            city,
            center: routeEndpoints.origin,
            routePath: routeResult.path,
            apiKey,
          });
        } catch (err) {
          setPostcardError(
            err instanceof Error ? err.message : 'Worm could not fetch postcard spots.'
          );
          return [];
        } finally {
          setLoadingPostcards(false);
        }
      })();

      const [monuments, postcards] = await Promise.all([
        fetchPlacesAlongRoute({
          encodedPolyline: routeResult.encodedPolyline,
          origin: routeEndpoints.origin,
          routePath: routeResult.path,
          maxDistanceFromRouteKm: rangeKm,
          textQuery,
          limit: targetLimit,
          apiKey,
        }),
        postcardPromise,
      ]);

      const postcardIds = new Set(postcards.map((p) => p.id));
      const merged = [
        ...postcards,
        ...monuments.filter((m) => !postcardIds.has(m.id)),
      ];

      setRouteMonuments(merged);
      const regularDefaults = merged.filter((m) => !m.isPostcardMustSee).slice(0, 5).map((m) => m.id);
      setSelectedMonumentIds((prev) => {
        if (overrideLimit && prev.length > 0) {
          const validIds = new Set(merged.map((m) => m.id));
          const kept = prev.filter((id) => validIds.has(id));
          return kept.length > 0 ? kept : regularDefaults;
        }
        return regularDefaults;
      });
      if (selectedGuide.id === 'worm' && postcards.length > 0) {
        setPoiListTab('postcards');
      } else if (postcards.length === 0) {
        setPoiListTab('route');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to find places along route.');
    } finally {
      setLoadingMonuments(false);
      setLoadingPostcards(false);
    }
  };

  const handleToggleMonument = (id: string) => {
    setSelectedMonumentIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 25) return prev;
      return [...prev, id];
    });
  };

  const handleDiscardPoi = (id: string) => {
    setRouteMonuments((prev) => prev.filter((m) => m.id !== id));
    setSelectedMonumentIds((prev) => prev.filter((item) => item !== id));
    setInspectedPoi((prev) => (prev?.id === id ? null : prev));
  };

  const handleRerouteWithMonuments = async () => {
    if (!routeEndpoints || selectedMonumentIds.length === 0) return;
    const waypoints = routeMonuments
      .filter((m) => selectedMonumentIds.includes(m.id))
      .map((m) => m.location);

    setLoadingRoute(true);
    setError(null);
    try {
      const result = await computeRoute({
        origin: routeEndpoints.origin,
        destination: routeEndpoints.destination,
        travelMode: 'WALK',
        apiKey,
        intermediates: waypoints,
      });
      setRouteResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to re-route through monuments.');
    } finally {
      setLoadingRoute(false);
    }
  };

  const handleFillOriginFromGps = async () => {
    const coords = location ?? (await refreshLocation());
    if (coords) {
      setPinnedOrigin(coords);
      setActivePinTarget('destination');
      setRouteResult(null);
    }
  };

  const handleClearPins = () => {
    setPinnedOrigin(null);
    setPinnedDestination(null);
    setDebugPointC(null);
    setRouteResult(null);
    setRouteEndpoints(null);
    setRouteMonuments([]);
    setSelectedMonumentIds([]);
    setIsTrackingRoute(false);
    setActivePinTarget('origin');
  };

  const starFilteredMonuments = routeMonuments.filter(
    (m) => minStars === 0 || (m.rating ?? 0) >= minStars
  );
  const regularPois = starFilteredMonuments.filter((m) => !m.isPostcardMustSee);
  const postcardPois = starFilteredMonuments.filter((m) => m.isPostcardMustSee);
  const displayedMonuments =
    poiListTab === 'postcards' && postcardPois.length > 0 ? postcardPois : regularPois;

  const getOrderedSelectedMonuments = useCallback(() => {
    const selected = routeMonuments.filter((m) => selectedMonumentIds.includes(m.id));
    const order = routeResult?.optimizedWaypointOrder;
    if (order && order.length === selected.length) {
      return order.map((idx) => selected[idx]).filter(Boolean);
    }
    return selected;
  }, [routeMonuments, selectedMonumentIds, routeResult?.optimizedWaypointOrder]);

  const stopStoryAudio = useCallback(() => {
    Speech.stop();
    try {
      guidePlayer.pause();
    } catch {
      // ignore if player not loaded
    }
    setIsSpeaking(false);
  }, [guidePlayer]);

  useEffect(() => {
    if (screen !== 'home') return;
    setMonumentStory(null);
    setArrivedBanner(null);
    setFollowUpInput('');
    setLoadingStory(false);
    setLoadingFollowUp(false);
    setIsTrackingRoute(false);
    setNearestMonument(null);
    setRetryAction(null);
    alertedMonumentIdsRef.current.clear();
    prefetchedGuidesRef.current.clear();
    stopStoryAudio();
  }, [screen, stopStoryAudio]);

  const speakStory = useCallback(
    async (text: string, preloadedAudioUri?: string, overrideVoiceId?: string) => {
      stopStoryAudio();
      setIsSpeaking(true);

      if (preloadedAudioUri) {
        try {
          guidePlayer.replace({ uri: preloadedAudioUri });
          setTimeout(() => {
            try {
              guidePlayer.play();
            } catch {
              // ignore
            }
          }, 80);
          return;
        } catch {
          // fall through to synthesize or device voice
        }
      }

      const trimmedElevenKey = elevenLabsApiKey.trim();
      if (trimmedElevenKey && trimmedElevenKey !== 'your_eleven_labs_api_key_here') {
        try {
          const audioUri = await synthesizeMonumentSpeech({
            text,
            apiKey: trimmedElevenKey,
            voiceId: overrideVoiceId ?? selectedGuide.voiceId,
          });
          guidePlayer.replace({ uri: audioUri });
          setTimeout(() => {
            try {
              guidePlayer.play();
            } catch {
              // ignore
            }
          }, 80);
          return;
        } catch (err) {
          setError(
            err instanceof Error
              ? `ElevenLabs failed (${err.message}); using device voice.`
              : 'ElevenLabs failed; using device voice.'
          );
        }
      }

      Speech.speak(text, {
        language: 'en',
        rate: 0.98,
        onDone: () => setIsSpeaking(false),
        onStopped: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    },
    [elevenLabsApiKey, guidePlayer, stopStoryAudio, selectedGuide.voiceId]
  );

  const prefetchMonumentGuide = useCallback(
    (monument: Restaurant): Promise<{ text: string; audioUri?: string }> => {
      const existing = prefetchedGuidesRef.current.get(monument.id);
      if (existing) return existing;

      const effectiveGeminiKey =
        geminiApiKey.trim() && geminiApiKey.trim() !== 'your_gemini_api_key_here'
          ? geminiApiKey
          : apiKey;
      const trimmedElevenKey = elevenLabsApiKey.trim();

      const promise = (async () => {
        const persona = monument.isPostcardMustSee
          ? getGuideById('worm').personaPrompt
          : selectedGuide.personaPrompt;
        const voice = monument.isPostcardMustSee
          ? getGuideById('worm').voiceId ?? selectedGuide.voiceId
          : selectedGuide.voiceId;

        const text = await generateMonumentStory({
          monumentName: monument.name,
          address: monument.address,
          description: monument.description,
          personaPrompt: persona,
          apiKey: effectiveGeminiKey,
        });

        let audioUri: string | undefined;
        if (trimmedElevenKey && trimmedElevenKey !== 'your_eleven_labs_api_key_here') {
          try {
            audioUri = await synthesizeMonumentSpeech({
              text,
              apiKey: trimmedElevenKey,
              voiceId: voice,
            });
          } catch {
            // Will fall back to device voice on arrival if needed
          }
        }
        return { text, audioUri };
      })().catch((err) => {
        prefetchedGuidesRef.current.delete(monument.id);
        throw err;
      });

      prefetchedGuidesRef.current.set(monument.id, promise);
      return promise;
    },
    [geminiApiKey, apiKey, elevenLabsApiKey, selectedGuide.personaPrompt, selectedGuide.voiceId]
  );

  const triggerMonumentGuide = useCallback(
    async (monument: Restaurant) => {
      const guide = monument.isPostcardMustSee ? getGuideById('worm') : selectedGuide;
      setThinkingPhrase(getGuideThinkingPhrase(guide));
      setLoadingStory(true);
      setError(null);
      setRetryAction(null);
      try {
        const { text, audioUri } = await prefetchMonumentGuide(monument);
        setMonumentStory({
          name: monument.name,
          address: monument.address,
          description: monument.description,
          text,
          isPostcard: Boolean(monument.isPostcardMustSee),
        });
        setFollowUpInput('');
        void speakStory(text, audioUri, guide.voiceId);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'The guide could not recall this place right now.'
        );
        setRetryAction(() => () => {
          prefetchedGuidesRef.current.delete(monument.id);
          void triggerMonumentGuide(monument);
        });
      } finally {
        setLoadingStory(false);
      }
    },
    [prefetchMonumentGuide, speakStory, selectedGuide]
  );

  const handleAskFollowUp = async () => {
    if (!monumentStory || !followUpInput.trim()) return;
    const effectiveGeminiKey =
      geminiApiKey.trim() && geminiApiKey.trim() !== 'your_gemini_api_key_here'
        ? geminiApiKey
        : apiKey;
    const activeGuideForStory = monumentStory.isPostcard
      ? getGuideById('worm')
      : selectedGuide;

    setThinkingPhrase(getGuideThinkingPhrase(activeGuideForStory));
    setLoadingFollowUp(true);
    setError(null);
    setRetryAction(null);
    try {
      const answer = await answerMonumentFollowUp({
        monumentName: monumentStory.name,
        address: monumentStory.address,
        description: monumentStory.description,
        personaPrompt: activeGuideForStory.personaPrompt,
        previousStory: monumentStory.text,
        question: followUpInput,
        apiKey: effectiveGeminiKey,
      });

      let preloadedAudioUri: string | undefined;
      const trimmedElevenKey = elevenLabsApiKey.trim();
      if (trimmedElevenKey && trimmedElevenKey !== 'your_eleven_labs_api_key_here') {
        try {
          preloadedAudioUri = await synthesizeMonumentSpeech({
            text: answer,
            apiKey: trimmedElevenKey,
            voiceId: activeGuideForStory.voiceId,
          });
        } catch {
          // Will fall back to device voice in speakStory
        }
      }

      setMonumentStory((prev) => (prev ? { ...prev, text: answer } : null));
      setFollowUpInput('');
      void speakStory(answer, preloadedAudioUri, activeGuideForStory.voiceId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not answer your question right now.');
      setRetryAction(() => () => {
        void handleAskFollowUp();
      });
    } finally {
      setLoadingFollowUp(false);
    }
  };

  const checkMonumentProximity = useCallback(
    (current: Coordinates, resetAlerted = false) => {
      if (resetAlerted) {
        alertedMonumentIdsRef.current.clear();
        prefetchedGuidesRef.current.clear();
      }
      setLiveUserLocation(current);
      const targets = routeMonuments.filter(
        (m) => selectedMonumentIds.includes(m.id) || m.isPostcardMustSee
      );
      let closest: { name: string; distanceMeters: number } | null = null;

      for (const monument of targets) {
        const distMeters = calculateDistanceKm(current, monument.location) * 1000;
        if (!alertedMonumentIdsRef.current.has(monument.id)) {
          if (!closest || distMeters < closest.distanceMeters) {
            closest = { name: monument.name, distanceMeters: distMeters };
          }
          if (distMeters <= MONUMENT_PREFETCH_DISTANCE_METERS) {
            void prefetchMonumentGuide(monument).catch(() => {});
          }
          if (distMeters <= MONUMENT_TRIGGER_DISTANCE_METERS) {
            alertedMonumentIdsRef.current.add(monument.id);
            setArrivedBanner(`Within 5 m of ${monument.name}!`);
            Vibration.vibrate([0, 250, 120, 250]);
            try {
              chimePlayer.seekTo(0);
              chimePlayer.play();
            } catch {
              // Audio playback may fail if device is muted
            }
            void triggerMonumentGuide(monument);
          }
        }
      }
      setNearestMonument(closest);
    },
    [routeMonuments, selectedMonumentIds, chimePlayer, prefetchMonumentGuide, triggerMonumentGuide]
  );

  useEffect(() => {
    if (!isTrackingRoute || Platform.OS === 'web') {
      setNearestMonument(null);
      return;
    }

    let subscription: Location.LocationSubscription | null = null;
    let mounted = true;

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || !mounted) {
          setError('Location permission is required for live route tracking.');
          setIsTrackingRoute(false);
          return;
        }

        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            distanceInterval: 3,
            timeInterval: 2000,
          },
          (pos) => {
            if (!mounted) return;
            checkMonumentProximity({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            });
          }
        );
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Unable to start live GPS tracking.');
          setIsTrackingRoute(false);
        }
      }
    })();

    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, [isTrackingRoute, checkMonumentProximity]);

  const handleToggleTracking = () => {
    if (isTrackingRoute) {
      setIsTrackingRoute(false);
      setArrivedBanner(null);
      stopStoryAudio();
    } else {
      alertedMonumentIdsRef.current.clear();
      prefetchedGuidesRef.current.clear();
      setArrivedBanner(null);
      setMonumentStory(null);
      setIsTrackingRoute(true);
    }
  };

  const openRouteInMaps = () => {
    const origin = routeEndpoints?.origin ?? pinnedOrigin;
    const destination = routeEndpoints?.destination ?? pinnedDestination;
    if (!origin || !destination) return;

    const orderedMonuments = getOrderedSelectedMonuments();
    const waypointsQuery =
      orderedMonuments.length > 0
        ? `&waypoints=${encodeURIComponent(
            orderedMonuments.map((m) => `${m.location.latitude},${m.location.longitude}`).join('|')
          )}`
        : '';

    const url = `https://www.google.com/maps/dir/?api=1&origin=${origin.latitude},${origin.longitude}&destination=${destination.latitude},${destination.longitude}&travelmode=walking${waypointsQuery}`;
    Linking.openURL(url);
  };

  const handleApiKeyButtonPress = () => {
    setShowKeyInput((prev) => !prev);
    apiKeyTapCountRef.current += 1;
    if (apiKeyTapTimerRef.current) {
      clearTimeout(apiKeyTapTimerRef.current);
    }
    if (apiKeyTapCountRef.current >= 5) {
      apiKeyTapCountRef.current = 0;
      setShowVersionSignature((prev) => !prev);
      return;
    }
    apiKeyTapTimerRef.current = setTimeout(() => {
      apiKeyTapCountRef.current = 0;
    }, 1500);
  };

  const isLoading = loadingLocation || loadingPlaces || loadingRoute || loadingMonuments;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style={isDarkTheme ? 'light' : 'dark'} />
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.titleLeft}>
              {screen !== 'home' ? (
                <Pressable
                  onPress={() =>
                    navigateTo(screen === 'guides' ? guidesReturnTo : 'home', 'back')
                  }
                  style={styles.backBtn}
                >
                  <Text style={styles.backBtnText}>◀ BACK</Text>
                </Pressable>
              ) : null}
              <Text style={styles.title}>
                {screen === 'home'
                  ? 'FIELD ATLAS'
                  : screen === 'explore'
                    ? 'NEARBY RADAR'
                    : screen === 'guides'
                      ? 'SELECT GUIDE'
                      : 'ROUTE DISCOVERY'}
              </Text>
            </View>
            <Pressable onPress={handleApiKeyButtonPress} style={styles.keyToggle}>
              <Text style={styles.keyToggleText}>{showKeyInput ? 'Hide Key' : 'API Key'}</Text>
            </Pressable>
          </View>

          {showVersionSignature ? (
            <Pressable
              onPress={() => setShowVersionSignature(false)}
              style={styles.versionBanner}
            >
              <Text style={styles.versionBannerText}>
                {appConfig.expo.name} v{appConfig.expo.version} • @{appConfig.expo.owner}
              </Text>
              <Text style={styles.versionBannerSub}>Pixel Atlas • Tap to hide</Text>
            </Pressable>
          ) : null}

          {screen === 'explore' ? (
            <View style={styles.locationRow}>
              <Text style={styles.locationText} numberOfLines={1}>
                📍 {locationLabel}
              </Text>
              <View style={styles.locationActions}>
                {!useManualCoords ? (
                  <Pressable
                    onPress={refreshLocation}
                    disabled={loadingLocation}
                    style={styles.refreshBtn}
                  >
                    <Text style={styles.refreshBtnText}>
                      {loadingLocation ? 'Updating...' : 'Refresh GPS'}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={handleToggleManual} style={styles.manualToggleBtn}>
                  <Text style={styles.manualToggleText}>
                    {useManualCoords ? 'Use GPS' : 'Manual Coords'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>

        {showKeyInput ? (
          <View style={styles.keyBox}>
            <Text style={styles.label}>Google API Key (Places + Routes)</Text>
            <TextInput
              value={apiKey}
              onChangeText={setApiKey}
              placeholder="Paste your Google Cloud API key"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              style={styles.input}
            />
            <Text style={[styles.label, { marginTop: 10 }]}>
              Gemini API Key (optional if same Google key)
            </Text>
            <TextInput
              value={geminiApiKey}
              onChangeText={setGeminiApiKey}
              placeholder="Paste your Gemini API key (AIza...)"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              style={styles.input}
            />
            <Text style={[styles.label, { marginTop: 10 }]}>ElevenLabs API Key (TTS)</Text>
            <TextInput
              value={elevenLabsApiKey}
              onChangeText={setElevenLabsApiKey}
              placeholder="Paste your ElevenLabs API key"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              style={styles.input}
            />
            <View style={[styles.routePointHeader, { marginTop: 12, marginBottom: 0 }]}>
              <Text style={[styles.label, { marginBottom: 0 }]}>
                Battery Save (no tilt/glitter)
              </Text>
              <Pressable
                onPress={() => setBatterySaveMode((prev) => !prev)}
                style={[styles.presetChip, batterySaveMode && styles.presetChipActive]}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    batterySaveMode && styles.presetChipTextActive,
                  ]}
                >
                  {batterySaveMode ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox}>
            <Text style={[styles.errorText, { flex: 1 }]}>{error}</Text>
            {retryAction ? (
              <Pressable
                onPress={() => {
                  const fn = retryAction;
                  setRetryAction(null);
                  setError(null);
                  fn();
                }}
                style={styles.retryBtn}
              >
                <Text style={styles.retryBtnText}>RETRY</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <Animated.View
          style={[
            styles.screenContainer,
            {
              opacity: navAnim,
              transform: [{ translateX: slideTranslateX }],
            },
          ]}
        >
        {screen === 'home' ? (
          <ImageBackground
            source={getGuideBackground(selectedGuide.avatarKey)}
            resizeMode="repeat"
            style={styles.cobbleBg}
          >
          <ScrollView contentContainerStyle={styles.homeContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.homePrompt}>SELECT YOUR EXPEDITION</Text>

            <Pressable
              onPress={() => navigateTo('explore')}
              style={({ pressed }) => [styles.heroCard, pressed && styles.heroCardPressed]}
            >
              <ImageBackground
                source={require('./assets/btn-radar.png')}
                style={styles.heroImage}
                resizeMode="cover"
              >
                <View style={styles.heroOverlayDark}>
                  <Text style={styles.heroBadge}>[ MODE 01 ]</Text>
                  <Text style={styles.heroTitle}>FIND NEARBY</Text>
                  <Text style={styles.heroSubtitle}>
                    Scan top-rated restaurants, monuments & landmarks within X km
                  </Text>
                </View>
              </ImageBackground>
            </Pressable>

            <Pressable
              onPress={() => navigateTo('route')}
              style={({ pressed }) => [styles.heroCard, pressed && styles.heroCardPressed]}
            >
              <ImageBackground
                source={require('./assets/btn-treasure-map.png')}
                style={styles.heroImage}
                resizeMode="cover"
              >
                <View style={styles.heroOverlayWarm}>
                  <Text style={styles.heroBadge}>[ MODE 02 ]</Text>
                  <Text style={styles.heroTitle}>ROUTE DISCOVERY</Text>
                  <Text style={styles.heroSubtitle}>
                    Pin 2 points, discover spots along your walk & hear {selectedGuide.name} at 5 m
                  </Text>
                </View>
              </ImageBackground>
            </Pressable>

            <DynamicGuideButton
              selectedGuide={selectedGuide}
              includeSecret={unlockedSecretGuide}
              onPress={() => {
                setGuidesReturnTo('home');
                navigateTo('guides');
              }}
            />
          </ScrollView>
          </ImageBackground>
        ) : screen === 'guides' ? (
          <ScrollView contentContainerStyle={styles.homeContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.homePrompt}>CHOOSE YOUR WALKING GUIDE</Text>
            {unlockedSecretGuide ? (
              <View style={[styles.versionBanner, { marginTop: 0, marginBottom: 12 }]}>
                <Text style={styles.versionBannerText}>
                  SECRET UNLOCKED: ENERGY VAMPIRE
                </Text>
              </View>
            ) : null}
            {GUIDES.filter((g) => !g.secret || unlockedSecretGuide).map((guide, idx) => {
              const active = guide.id === selectedGuideId;
              return (
                <Pressable
                  key={guide.id}
                  onPress={() => {
                    const nextCombo = [...guideComboRef.current, idx + 1].slice(-4);
                    guideComboRef.current = nextCombo;
                    const justUnlocked =
                      !unlockedSecretGuide &&
                      nextCombo.length === 4 &&
                      nextCombo[0] === 2 &&
                      nextCombo[1] === 5 &&
                      nextCombo[2] === 1 &&
                      nextCombo[3] === 1;

                    if (justUnlocked) {
                      setUnlockedSecretGuide(true);
                      return;
                    }

                    setSelectedGuideId(guide.id);
                    prefetchedGuidesRef.current.clear();
                    setRoutePoiFilterId('guide');
                    setRouteMonuments([]);
                    setSelectedMonumentIds([]);
                    const introAudio = getGuideIntroAudio(guide.avatarKey);
                    if (introAudio) {
                      try {
                        introPlayer.replace(introAudio);
                        introPlayer.play();
                      } catch {
                        // ignore audio playback errors
                      }
                    }
                  }}
                  style={[styles.guideCard, active && styles.guideCardActive]}
                >
                  <Image
                    source={getGuideAvatar(guide.avatarKey)}
                    style={styles.guideAvatar}
                    resizeMode="contain"
                  />
                  <View style={styles.guideCardBody}>
                    <View style={styles.routePointHeader}>
                      <Text style={styles.guideName}>{guide.name}</Text>
                      {active ? (
                        <View style={styles.guideActiveBadge}>
                          <Text style={styles.guideActiveText}>ACTIVE</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.guideTagline}>{guide.tagline}</Text>
                    <Text style={styles.guidePoiLabel}>Finds: {guide.poiLabel}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : screen === 'explore' ? (
          <ImageBackground
            source={getGuideBackground(selectedGuide.avatarKey)}
            resizeMode="repeat"
            style={styles.cobbleBg}
          >
            {useManualCoords ? (
              <View style={styles.coordsBox}>
                <Text style={styles.label}>Manual coordinates</Text>
                <View style={styles.coordsRow}>
                  <View style={styles.coordField}>
                    <Text style={styles.coordFieldLabel}>Latitude</Text>
                    <TextInput
                      value={latInput}
                      onChangeText={setLatInput}
                      keyboardType="numbers-and-punctuation"
                      placeholder="e.g. 38.7223"
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.coordField}>
                    <Text style={styles.coordFieldLabel}>Longitude</Text>
                    <TextInput
                      value={lonInput}
                      onChangeText={setLonInput}
                      keyboardType="numbers-and-punctuation"
                      placeholder="e.g. -9.1393"
                      style={styles.input}
                    />
                  </View>
                </View>
              </View>
            ) : null}

        <View style={styles.controlsCard}>
          <Pressable
            onPress={() => {
              setGuidesReturnTo('explore');
              navigateTo('guides');
            }}
            style={styles.exploreGuideBar}
          >
            <Image
              source={getGuideAvatar(selectedGuide.avatarKey)}
              style={styles.discoveryGuideAvatar}
              resizeMode="contain"
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.exploreGuideName}>GUIDE: {selectedGuide.name.toUpperCase()}</Text>
              <Text style={styles.exploreGuideSub} numberOfLines={1}>
                Tap to switch guide • {selectedGuide.poiLabel}
              </Text>
            </View>
          </Pressable>

          <Text style={styles.label}>Place types</Text>
          <View style={styles.presetRow}>
            <Pressable
              onPress={() => handleToggleCategory('guide-pick')}
              style={[
                styles.presetChip,
                selectedCategories.includes('guide-pick') && styles.presetChipActive,
              ]}
            >
              <Text
                style={[
                  styles.presetChipText,
                  selectedCategories.includes('guide-pick') && styles.presetChipTextActive,
                ]}
              >
                Guide Pick
              </Text>
            </Pressable>
            {PLACE_CATEGORIES.map((category) => {
              const active = selectedCategories.includes(category.id);
              return (
                <Pressable
                  key={category.id}
                  onPress={() => handleToggleCategory(category.id)}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                >
                  <Text style={[styles.presetChipText, active && styles.presetChipTextActive]}>
                    {category.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Search radius (km, max 50)</Text>
          <View style={styles.presetRow}>
            {PRESET_RADII_KM.map((km) => {
              const active = parsedRadiusKm === km;
              return (
                <Pressable
                  key={km}
                  onPress={() => handlePresetPress(km)}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                >
                  <Text style={[styles.presetChipText, active && styles.presetChipTextActive]}>
                    {km} km
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.searchRow}>
            <TextInput
              value={radiusInput}
              onChangeText={setRadiusInput}
              keyboardType="decimal-pad"
              placeholder="Radius (km)"
              style={[styles.input, styles.radiusInput]}
            />
            <Pressable
              onPress={handleSearch}
              disabled={isLoading}
              style={[styles.searchBtn, isLoading && styles.searchBtnDisabled]}
            >
              <Text style={styles.searchBtnText}>
                {loadingPlaces ? 'Searching...' : 'Find Places'}
              </Text>
            </Pressable>
          </View>
        </View>

        {isLoading && restaurants.length === 0 ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={theme.forest} />
            <Text style={styles.loadingText}>
              {loadingLocation ? 'Charting your coordinates...' : 'Surveying nearby places...'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={restaurants}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <RestaurantCard
                restaurant={item}
                theme={theme}
                onRouteThere={() => void handleRouteToPlace(item)}
              />
            )}
            contentContainerStyle={
              restaurants.length === 0 ? styles.emptyContainer : styles.listContent
            }
            refreshing={loadingPlaces}
            onRefresh={handleSearch}
            ListHeaderComponent={
              restaurants.length > 0 ? (
                <Text style={styles.resultsCount}>
                  Found {restaurants.length} place{restaurants.length === 1 ? '' : 's'} within{' '}
                  {parsedRadiusKm} km
                </Text>
              ) : undefined
            }
            ListEmptyComponent={
              !isLoading ? (
                <View style={styles.centered}>
                  <Text style={styles.emptyTitle}>No places loaded yet</Text>
                  <Text style={styles.emptySubtitle}>
                    Choose place types, set a radius in km, and tap "Find Places".
                  </Text>
                </View>
              ) : undefined
            }
          />
        )}
          </ImageBackground>
        ) : (
          <ImageBackground
            source={getGuideBackground(selectedGuide.avatarKey)}
            resizeMode="repeat"
            style={styles.cobbleBg}
          >
          <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            <View style={styles.controlsCard}>
              <View style={styles.routePointHeader}>
                <Text style={styles.label}>Tap map to drop pins</Text>
                <View style={styles.locationActions}>
                  <Pressable onPress={handleFillOriginFromGps} style={styles.refreshBtn}>
                    <Text style={styles.refreshBtnText}>Origin = GPS</Text>
                  </Pressable>
                  <Pressable onPress={handleClearPins} style={styles.manualToggleBtn}>
                    <Text style={styles.manualToggleText}>Clear</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.presetRow}>
                <Pressable
                  onPress={() => setActivePinTarget('origin')}
                  style={[
                    styles.presetChip,
                    activePinTarget === 'origin' && styles.presetChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      activePinTarget === 'origin' && styles.presetChipTextActive,
                    ]}
                  >
                    {pinnedOrigin ? '✓ Pin Origin (A)' : 'Pin Origin (A)'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setActivePinTarget('destination')}
                  style={[
                    styles.presetChip,
                    activePinTarget === 'destination' && styles.presetChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      activePinTarget === 'destination' && styles.presetChipTextActive,
                    ]}
                  >
                    {pinnedDestination ? '✓ Pin Destination (B)' : 'Pin Destination (B)'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setActivePinTarget('debugC')}
                  style={[
                    styles.presetChip,
                    activePinTarget === 'debugC' && styles.debugChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      activePinTarget === 'debugC' && styles.presetChipTextActive,
                    ]}
                  >
                    {debugPointC ? '✓ [DBG] Pin C (Sim)' : '[DBG] Pin C (Sim)'}
                  </Text>
                </Pressable>
                {activePinTarget === 'debugC' &&
                (displayedMonuments.length > 0 || getOrderedSelectedMonuments().length > 0) ? (
                  <Pressable
                    onPress={() => {
                      const target = displayedMonuments[0] ?? getOrderedSelectedMonuments()[0];
                      if (target) {
                        setDebugPointC(target.location);
                        checkMonumentProximity(target.location, true);
                      }
                    }}
                    style={styles.refreshBtn}
                  >
                    <Text style={styles.refreshBtnText}>Snap C → Stop #1</Text>
                  </Pressable>
                ) : null}
              </View>

              <Pressable
                onPress={handleComputeRoute}
                disabled={isLoading || !pinnedOrigin || !pinnedDestination}
                style={[
                  styles.searchBtn,
                  (isLoading || !pinnedOrigin || !pinnedDestination) && styles.searchBtnDisabled,
                ]}
              >
                <Text style={styles.searchBtnText}>
                  {loadingRoute ? 'Charting Walk...' : 'Calculate Walk Path'}
                </Text>
              </Pressable>
            </View>

            <RouteMap
              origin={routeEndpoints?.origin ?? pinnedOrigin}
              destination={routeEndpoints?.destination ?? pinnedDestination}
              debugPointC={debugPointC}
              path={routeResult?.path ?? []}
              initialCenter={location}
              userLocation={debugPointC ?? liveUserLocation ?? location}
              followUser={isTrackingRoute}
              isDisco={isDisco}
              isOwl={isOwl}
              theme={theme}
              onMapPress={
                !isTrackingRoute || activePinTarget === 'debugC' ? handleMapPress : undefined
              }
              waypoints={displayedMonuments.map((m, idx) => ({
                id: m.id,
                name: m.name,
                number: idx + 1,
                selected: selectedMonumentIds.includes(m.id),
                location: m.location,
              }))}
            />

            {loadingRoute ? (
              <View style={styles.centered}>
                <ActivityIndicator size="large" color={theme.forest} />
                <Text style={styles.loadingText}>Charting route between pins...</Text>
              </View>
            ) : routeResult && routeEndpoints ? (
              <>
                {arrivedBanner ? (
                  <Pressable onPress={() => setArrivedBanner(null)} style={styles.arrivalBanner}>
                    <Text style={styles.arrivalBannerText}>{arrivedBanner}</Text>
                    <Text style={styles.arrivalDismiss}>Tap to dismiss</Text>
                  </Pressable>
                ) : null}

                {loadingStory ? (
                  <View style={styles.storyCard}>
                    <Text style={styles.storyHeader}>
                      {selectedGuide.name.toUpperCase()}
                    </Text>
                    <PixelFollowUpLoader theme={theme} phrase={thinkingPhrase} />
                  </View>
                ) : monumentStory ? (
                  <View style={styles.storyCard}>
                    <View style={styles.routePointHeader}>
                      <Text style={styles.storyHeader} numberOfLines={1}>
                        GUIDE: {monumentStory.name}
                      </Text>
                      <View style={styles.locationActions}>
                        <Pressable
                          onPress={() => {
                            if (isSpeaking) {
                              stopStoryAudio();
                            } else {
                              const voice = monumentStory.isPostcard
                                ? getGuideById('worm').voiceId
                                : selectedGuide.voiceId;
                              void speakStory(monumentStory.text, undefined, voice);
                            }
                          }}
                          style={styles.refreshBtn}
                        >
                          <Text style={styles.refreshBtnText}>
                            {isSpeaking ? 'Stop' : 'Read Aloud'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            stopStoryAudio();
                            setMonumentStory(null);
                          }}
                          style={styles.manualToggleBtn}
                        >
                          <Text style={styles.manualToggleText}>Close</Text>
                        </Pressable>
                      </View>
                    </View>
                    <View style={styles.storyBodyRow}>
                      <TalkingGuideAvatar
                        avatarKey={monumentStory.isPostcard ? 'worm' : selectedGuide.avatarKey}
                        isSpeaking={isSpeaking}
                        theme={theme}
                      />
                      <Text style={[styles.storyText, { flex: 1, marginTop: 0 }]}>
                        {monumentStory.text}
                      </Text>
                    </View>
                    {loadingFollowUp ? (
                      <PixelFollowUpLoader theme={theme} phrase={thinkingPhrase} />
                    ) : null}
                    <View style={styles.followUpRow}>
                      <TextInput
                        value={followUpInput}
                        onChangeText={setFollowUpInput}
                        placeholder="Ask a follow-up question..."
                        placeholderTextColor={theme.inkLight}
                        editable={!loadingFollowUp}
                        onSubmitEditing={handleAskFollowUp}
                        returnKeyType="send"
                        style={[styles.input, styles.followUpInput]}
                      />
                      <Pressable
                        onPress={handleAskFollowUp}
                        disabled={loadingFollowUp || !followUpInput.trim()}
                        style={[
                          styles.followUpBtn,
                          (loadingFollowUp || !followUpInput.trim()) && styles.searchBtnDisabled,
                        ]}
                      >
                        <Text style={styles.followUpBtnText}>
                          {loadingFollowUp ? '...' : 'ASK'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                <View style={styles.routeActionRow}>
                  <View style={styles.routeSummaryCompact}>
                    <View style={styles.routeSummaryBar}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.routeMetricTitle} numberOfLines={1}>
                          {formatDistance(routeResult.distanceMeters / 1000)} •{' '}
                          {formatDuration(routeResult.durationSeconds)}
                        </Text>
                        <Text style={styles.routeSubMeta} numberOfLines={1}>
                          {isTrackingRoute && nearestMonument
                            ? `Next: ${nearestMonument.name} (${Math.round(nearestMonument.distanceMeters)} m)`
                            : `Walk • ${selectedMonumentIds.length} stop${
                                selectedMonumentIds.length === 1 ? '' : 's'
                              }`}
                        </Text>
                      </View>
                      <Pressable onPress={openRouteInMaps} style={styles.refreshBtn}>
                        <Text style={styles.refreshBtnText}>Open Maps</Text>
                      </Pressable>
                    </View>
                  </View>

                  <Pressable
                    onPress={handleToggleTracking}
                    accessibilityLabel={
                      isTrackingRoute ? 'Stop follow tracking' : 'Start follow tracking'
                    }
                    style={[
                      styles.trackIconBtn,
                      isTrackingRoute ? styles.trackIconBtnActive : undefined,
                    ]}
                  >
                    <Image
                      source={require('./assets/track-person.png')}
                      style={styles.trackPersonIcon}
                      resizeMode="contain"
                    />
                    <Text
                      style={[
                        styles.trackIconLabel,
                        isTrackingRoute ? styles.trackIconLabelActive : undefined,
                      ]}
                    >
                      {isTrackingRoute ? 'LIVE' : 'FOLLOW'}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.monumentDiscoveryCard}>
                  <View style={styles.routePointHeader}>
                    <Pressable
                      onPress={() => {
                        setGuidesReturnTo('route');
                        navigateTo('guides');
                      }}
                      style={styles.discoveryTitleRow}
                    >
                      <Image
                        source={getGuideAvatar(selectedGuide.avatarKey)}
                        style={styles.discoveryGuideAvatar}
                        resizeMode="contain"
                      />
                      <Text style={styles.discoveryTitle}>POI DISCOVERY</Text>
                    </Pressable>
                    <View style={styles.miniMonumentStrip}>
                      {getGuideIcons(selectedGuide.avatarKey).map((icon) => (
                        <Image
                          key={icon.id}
                          source={icon.src}
                          style={styles.miniMonumentIcon}
                          resizeMode="contain"
                          accessibilityLabel={icon.label}
                        />
                      ))}
                    </View>
                  </View>

                  <Text style={styles.discoverySubtitle}>
                    Guide: {selectedGuide.name} ({selectedGuide.poiLabel})
                  </Text>

                  <Text style={styles.coordFieldLabel}>Place type along route</Text>
                  <View style={[styles.presetRow, { marginTop: 6 }]}>
                    {ROUTE_POI_FILTERS.map((filter) => {
                      const active = routePoiFilterId === filter.id;
                      return (
                        <Pressable
                          key={filter.id}
                          onPress={() => {
                            setRoutePoiFilterId(filter.id);
                            if (routeMonuments.length > 0) {
                              void handleFindMonumentsAlongRoute(undefined, filter.id);
                            }
                          }}
                          style={[styles.presetChip, active && styles.presetChipActive]}
                        >
                          <Text
                            style={[
                              styles.presetChipText,
                              active && styles.presetChipTextActive,
                            ]}
                          >
                            {filter.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                    {selectedGuide.id !== 'worm' ? (
                      <Pressable
                        onPress={() => {
                          const next = !includeWormPostcards;
                          setIncludeWormPostcards(next);
                          if (routeMonuments.length > 0) {
                            void handleFindMonumentsAlongRoute(
                              undefined,
                              undefined,
                              undefined,
                              next
                            );
                          }
                        }}
                        style={[
                          styles.presetChip,
                          styles.wormChip,
                          includeWormPostcards && styles.wormChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.presetChipText,
                            styles.wormChipText,
                            includeWormPostcards && styles.wormChipTextActive,
                          ]}
                        >
                          ★ Worm Postcards
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  <Text style={styles.coordFieldLabel}>Max distance from path (km)</Text>
                  <View style={[styles.presetRow, { marginTop: 6 }]}>
                    {PRESET_ROUTE_RANGES_KM.map((km) => {
                      const active = parsedRouteRangeKm === km;
                      return (
                        <Pressable
                          key={km}
                          onPress={() => {
                            setRouteRangeInput(String(km));
                            if (routeMonuments.length > 0) {
                              handleFindMonumentsAlongRoute(km);
                            }
                          }}
                          style={[styles.presetChip, active && styles.presetChipActive]}
                        >
                          <Text
                            style={[
                              styles.presetChipText,
                              active && styles.presetChipTextActive,
                            ]}
                          >
                            {km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`}
                          </Text>
                        </Pressable>
                      );
                    })}
                    <TextInput
                      value={routeRangeInput}
                      onChangeText={setRouteRangeInput}
                      keyboardType="decimal-pad"
                      placeholder="km"
                      style={[styles.input, { width: 72, paddingVertical: 5 }]}
                    />
                  </View>

                  <Text style={styles.coordFieldLabel}>Minimum rating</Text>
                  <View style={[styles.presetRow, { marginTop: 6 }]}>
                    {MIN_STAR_OPTIONS.map((opt) => {
                      const active = minStars === opt.value;
                      return (
                        <Pressable
                          key={opt.label}
                          onPress={() => setMinStars(opt.value)}
                          style={[styles.presetChip, active && styles.presetChipActive]}
                        >
                          <Text
                            style={[
                              styles.presetChipText,
                              active && styles.presetChipTextActive,
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Pressable
                    onPress={() => {
                      setPoiLimit(10);
                      void handleFindMonumentsAlongRoute(undefined, undefined, 10);
                    }}
                    disabled={loadingMonuments}
                    style={[
                      styles.discoverBtn,
                      loadingMonuments && styles.searchBtnDisabled,
                    ]}
                  >
                    <Text style={styles.searchBtnText}>
                      {loadingMonuments
                        ? 'Scanning Landmarks...'
                        : routeMonuments.length > 0
                          ? 'Refresh Places Along Walk'
                          : 'Discover Places Along Walk'}
                    </Text>
                  </Pressable>

                  {loadingPostcards ||
                  postcardCity ||
                  postcardError ||
                  displayedMonuments.some((m) => m.isPostcardMustSee) ? (
                    <View style={styles.wormBanner}>
                      <Image
                        source={require('./assets/guides/worm.png')}
                        style={styles.wormBannerAvatar}
                        resizeMode="contain"
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.wormBannerTitle}>
                          {loadingPostcards
                            ? 'THE WORM & FIPS ARE CHECKING POSTCARDS...'
                            : `WORM & FIPS'S POSTCARD MUST-SEES${
                                postcardCity ? ` IN ${postcardCity.toUpperCase()}` : ''
                              }`}
                        </Text>
                        <Text style={styles.wormBannerSub}>
                          {loadingPostcards
                            ? 'Asking an old traveller about the city highlights...'
                            : postcardError
                              ? postcardError
                              : 'Shining silver cards hold a past-life story when you get close.'}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {routeMonuments.length > 0 ? (
                    <View style={{ marginTop: 12 }}>
                      {postcardPois.length > 0 ? (
                        <View style={styles.poiTabRow}>
                          <Pressable
                            onPress={() => setPoiListTab('route')}
                            style={[
                              styles.poiTabBtn,
                              poiListTab === 'route' && styles.poiTabBtnActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.poiTabText,
                                poiListTab === 'route' && styles.poiTabTextActive,
                              ]}
                            >
                              Route Places ({regularPois.length})
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => setPoiListTab('postcards')}
                            style={[
                              styles.poiTabBtn,
                              styles.wormChip,
                              poiListTab === 'postcards' && styles.wormChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.poiTabText,
                                styles.wormChipText,
                                poiListTab === 'postcards' && styles.wormChipTextActive,
                              ]}
                            >
                              ★ Postcards ({postcardPois.length})
                            </Text>
                          </Pressable>
                        </View>
                      ) : null}

                      {displayedMonuments.length === 0 ? (
                        <Text style={styles.routeSubMeta}>
                          No places match {minStars}★+. Lower the star filter or load more.
                        </Text>
                      ) : null}
                      {displayedMonuments.map((m, idx) => {
                        const active = selectedMonumentIds.includes(m.id);
                        if (m.isPostcardMustSee) {
                          return (
                            <PostcardPoiCard
                              key={m.id}
                              poi={m}
                              index={idx}
                              active={active}
                              theme={theme}
                              batterySave={batterySaveMode}
                              batteryStyle={selectedBatteryStyle}
                              onToggle={() => handleToggleMonument(m.id)}
                              onInspect={() => setInspectedPoi(m)}
                              onDiscard={() => handleDiscardPoi(m.id)}
                            />
                          );
                        }
                        return (
                          <View
                            key={m.id}
                            style={[
                              styles.monumentPickCard,
                              active && styles.monumentPickCardActive,
                            ]}
                          >
                            <Pressable
                              onPress={() => handleToggleMonument(m.id)}
                              onLongPress={() => setInspectedPoi(m)}
                              delayLongPress={300}
                              style={styles.monumentPickMain}
                            >
                              <View
                                style={[
                                  styles.poiNumberBadge,
                                  active ? styles.poiNumberBadgeActive : undefined,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.poiNumberText,
                                    active ? styles.poiNumberTextActive : undefined,
                                  ]}
                                >
                                  {idx + 1}
                                </Text>
                              </View>
                              {m.photoUrl ? (
                                <Image
                                  source={{ uri: m.photoUrl }}
                                  style={styles.monumentThumb}
                                  resizeMode="cover"
                                />
                              ) : null}
                              <View style={styles.monumentPickBody}>
                                <Text style={styles.monumentPickTitle} numberOfLines={1}>
                                  {active ? '✓ ' : ''}
                                  {m.name}
                                </Text>
                                {typeof m.rating === 'number' ? (
                                  <Text style={styles.monumentPickRating}>
                                    ★ {m.rating.toFixed(1)} ({m.userRatingCount ?? 0} reviews)
                                  </Text>
                                ) : null}
                                {m.description ? (
                                  <Text style={styles.monumentPickDesc} numberOfLines={2}>
                                    {m.description}
                                  </Text>
                                ) : null}
                                <Text style={styles.longPressHint}>Hold for details</Text>
                              </View>
                            </Pressable>
                            <Pressable
                              onPress={() => handleDiscardPoi(m.id)}
                              accessibilityLabel={`Discard ${m.name}`}
                              style={styles.discardPoiBar}
                            >
                              <Text style={styles.discardPoiText}>✕</Text>
                            </Pressable>
                          </View>
                        );
                      })}

                      {poiLimit < 30 ? (
                        <Pressable
                          onPress={() => {
                            const nextLimit = Math.min(poiLimit + 10, 30);
                            setPoiLimit(nextLimit);
                            void handleFindMonumentsAlongRoute(undefined, undefined, nextLimit);
                          }}
                          disabled={loadingMonuments}
                          style={styles.loadMoreBtn}
                        >
                          <Text style={styles.loadMoreBtnText}>
                            {loadingMonuments
                              ? 'Loading More...'
                              : `+ Load More POIs (limit ${poiLimit} → ${Math.min(poiLimit + 10, 30)})`}
                          </Text>
                        </Pressable>
                      ) : null}

                      <Pressable
                        onPress={handleRerouteWithMonuments}
                        disabled={loadingRoute || selectedMonumentIds.length === 0}
                        style={[
                          styles.searchBtn,
                          (loadingRoute || selectedMonumentIds.length === 0) &&
                            styles.searchBtnDisabled,
                        ]}
                      >
                        <Text style={styles.searchBtnText}>
                          {loadingRoute
                            ? 'Re-routing...'
                            : `Re-route Through ${selectedMonumentIds.length} Monument${
                                selectedMonumentIds.length === 1 ? '' : 's'
                              }`}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </>
            ) : (
              <View style={styles.centered}>
                <Text style={styles.emptyTitle}>No route plotted yet</Text>
                <Text style={styles.emptySubtitle}>
                  Tap the map to place Origin & Destination pins, then tap "Calculate Path".
                </Text>
              </View>
            )}
          </ScrollView>
          </ImageBackground>
        )}
        </Animated.View>
      </View>
      <CloudRevealOverlay
        visible={showClouds}
        onComplete={() => setShowClouds(false)}
        theme={theme}
      />
      <RadarRevealOverlay
        visible={showRadar}
        onComplete={() => setShowRadar(false)}
        theme={theme}
      />

      <Modal
        visible={Boolean(inspectedPoi)}
        transparent
        animationType="fade"
        onRequestClose={() => setInspectedPoi(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {inspectedPoi ? (
              <>
                {inspectedPoi.photoUrl ? (
                  <Image
                    source={{ uri: inspectedPoi.photoUrl }}
                    style={styles.modalPhoto}
                    resizeMode="cover"
                  />
                ) : null}

                <Text style={styles.modalTitle}>{inspectedPoi.name}</Text>

                <View style={styles.modalMetaRow}>
                  {inspectedPoi.cuisine ? (
                    <Text style={styles.modalMetaTag}>{inspectedPoi.cuisine}</Text>
                  ) : null}
                  {typeof inspectedPoi.rating === 'number' ? (
                    <Text style={styles.monumentPickRating}>
                      ★ {inspectedPoi.rating.toFixed(1)} ({inspectedPoi.userRatingCount ?? 0} reviews)
                    </Text>
                  ) : null}
                  <Text style={styles.modalMetaTag}>
                    {formatDistance(inspectedPoi.distanceKm)} off route
                  </Text>
                </View>

                {inspectedPoi.description ? (
                  <Text style={styles.modalDesc}>{inspectedPoi.description}</Text>
                ) : null}

                <Text style={styles.modalAddress}>⌖ {inspectedPoi.address}</Text>

                <View style={styles.modalActions}>
                  {inspectedPoi.googleMapsUri ? (
                    <Pressable
                      onPress={() => Linking.openURL(inspectedPoi.googleMapsUri!)}
                      style={styles.refreshBtn}
                    >
                      <Text style={styles.refreshBtnText}>Open Maps</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => {
                      handleToggleMonument(inspectedPoi.id);
                      setInspectedPoi(null);
                    }}
                    style={styles.refreshBtn}
                  >
                    <Text style={styles.refreshBtnText}>
                      {selectedMonumentIds.includes(inspectedPoi.id) ? 'Deselect' : 'Select'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleDiscardPoi(inspectedPoi.id)}
                    style={styles.modalDiscardBtn}
                  >
                    <Text style={styles.modalDiscardText}>Discard</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setInspectedPoi(null)}
                    style={styles.manualToggleBtn}
                  >
                    <Text style={styles.manualToggleText}>Close</Text>
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.parchment,
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight : 0,
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  screenContainer: {
    flex: 1,
  },
  header: {
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 2.5,
    borderBottomColor: theme.ink,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 0,
    backgroundColor: theme.brassLight,
    borderWidth: 2,
    borderColor: theme.ink,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
  },
  backBtnText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.ink,
  },
  title: {
    flex: 1,
    fontFamily: PAPER_FONTS.mono,
    fontSize: 20,
    fontWeight: '700',
    color: theme.ink,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  homeContent: {
    paddingTop: 8,
    paddingBottom: 24,
  },
  homePrompt: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    color: theme.inkMuted,
    marginBottom: 14,
  },
  heroCard: {
    borderWidth: 3,
    borderColor: theme.ink,
    borderRadius: 0,
    marginBottom: 18,
    overflow: 'hidden',
    backgroundColor: theme.paperSheet,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 4, height: 4 },
    elevation: 4,
  },
  heroCardPressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
    shadowOffset: { width: 2, height: 2 },
  },
  heroImage: {
    width: '100%',
    minHeight: 155,
    justifyContent: 'flex-end',
  },
  heroOverlayDark: {
    backgroundColor: 'rgba(19, 42, 30, 0.72)',
    padding: 16,
    borderTopWidth: 2,
    borderTopColor: theme.ink,
  },
  heroOverlayWarm: {
    backgroundColor: 'rgba(42, 33, 27, 0.72)',
    padding: 16,
    borderTopWidth: 2,
    borderTopColor: theme.ink,
  },
  wormChip: {
    backgroundColor: '#CBD5E1',
    borderColor: '#64748B',
  },
  wormChipActive: {
    backgroundColor: '#F1F5F9',
    borderColor: '#00D9F5',
    borderWidth: 2.5,
  },
  wormChipText: {
    color: '#1E293B',
  },
  wormChipTextActive: {
    color: '#0F172A',
  },
  poiTabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  poiTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderWidth: 2,
    borderColor: theme.rule,
    backgroundColor: theme.paperFold,
    alignItems: 'center',
  },
  poiTabBtnActive: {
    backgroundColor: theme.forest,
  },
  poiTabText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.ink,
  },
  poiTabTextActive: {
    color: theme.onAccent,
  },
  heroBadge: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 10,
    fontWeight: '700',
    color: theme.brassLight,
    letterSpacing: 1,
    marginBottom: 4,
  },
  heroTitle: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 22,
    fontWeight: '700',
    color: '#FFF8E7',
    letterSpacing: 1,
  },
  heroSubtitle: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    color: '#E6DEC3',
    marginTop: 4,
    lineHeight: 17,
  },
  keyToggle: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 0,
    backgroundColor: theme.paperFold,
    borderWidth: 2,
    borderColor: theme.ink,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
  },
  keyToggleText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.ink,
  },
  versionBanner: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: theme.brassLight,
    borderWidth: 2,
    borderColor: theme.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  versionBannerText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.ink,
  },
  versionBannerSub: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 9,
    color: theme.inkMuted,
  },
  modeTabs: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 0,
    backgroundColor: theme.paperFold,
    borderWidth: 2,
    borderColor: theme.ink,
    alignItems: 'center',
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
  },
  modeTabActive: {
    backgroundColor: theme.forest,
    borderColor: theme.ink,
  },
  modeTabText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.ink,
  },
  modeTabTextActive: {
    color: theme.paperSheet,
  },
  routePointHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  cobbleBg: {
    flex: 1,
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  routeActionRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
    marginBottom: 14,
  },
  routeSummaryCompact: {
    flex: 1,
    backgroundColor: theme.paperSheet,
    borderRadius: 0,
    padding: 10,
    borderWidth: 2.5,
    borderColor: theme.ink,
    borderLeftWidth: 5,
    borderLeftColor: theme.terracotta,
    justifyContent: 'center',
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
    elevation: 3,
  },
  routeSummaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  trackIconBtn: {
    width: 68,
    backgroundColor: theme.paperSheet,
    borderRadius: 0,
    borderWidth: 2.5,
    borderColor: theme.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
    elevation: 3,
  },
  trackIconBtnActive: {
    backgroundColor: theme.forestLight,
    borderColor: theme.ink,
  },
  trackPersonIcon: {
    width: 28,
    height: 28,
  },
  trackIconLabel: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 9,
    fontWeight: '700',
    color: theme.ink,
    marginTop: 2,
  },
  trackIconLabelActive: {
    color: theme.forest,
  },
  monumentDiscoveryCard: {
    backgroundColor: theme.paperSheet,
    borderRadius: 0,
    padding: 14,
    marginBottom: 14,
    borderWidth: 3,
    borderColor: theme.ink,
    borderLeftWidth: 6,
    borderLeftColor: theme.brass,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 4, height: 4 },
    elevation: 4,
  },
  discoveryTitle: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 13,
    fontWeight: '700',
    color: theme.ink,
    letterSpacing: 0.6,
  },
  discoveryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  discoveryGuideAvatar: {
    width: 24,
    height: 24,
    borderWidth: 1.5,
    borderColor: theme.ink,
  },
  exploreGuideBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 10,
    marginBottom: 10,
    borderBottomWidth: 2,
    borderBottomColor: theme.paperFold,
  },
  exploreGuideName: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.ink,
  },
  exploreGuideSub: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 10,
    color: theme.inkMuted,
    marginTop: 1,
  },
  guideBtnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  guideBtnAvatar: {
    width: 44,
    height: 44,
    borderWidth: 2,
    borderColor: theme.paperSheet,
  },
  guideCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    marginBottom: 14,
    backgroundColor: theme.paperSheet,
    borderWidth: 2.5,
    borderColor: theme.ink,
    borderRadius: 0,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
    elevation: 3,
  },
  guideCardActive: {
    backgroundColor: theme.forestLight,
    borderLeftWidth: 6,
    borderLeftColor: theme.forest,
  },
  guideAvatar: {
    width: 56,
    height: 56,
    borderWidth: 2,
    borderColor: theme.ink,
    backgroundColor: theme.parchment,
  },
  guideCardBody: {
    flex: 1,
    justifyContent: 'center',
  },
  guideName: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 15,
    fontWeight: '700',
    color: theme.ink,
  },
  guideActiveBadge: {
    backgroundColor: theme.forest,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1.5,
    borderColor: theme.ink,
  },
  guideActiveText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 9,
    fontWeight: '700',
    color: theme.onAccent,
  },
  guideTagline: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    color: theme.inkMuted,
    marginTop: 3,
  },
  guidePoiLabel: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.forest,
    marginTop: 4,
  },
  discoverySubtitle: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    color: theme.inkMuted,
    marginTop: 4,
    marginBottom: 10,
    lineHeight: 16,
  },
  miniMonumentStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 5,
  },
  miniMonumentIcon: {
    width: 26,
    height: 26,
  },
  discoverBtn: {
    backgroundColor: theme.forest,
    paddingVertical: 11,
    borderRadius: 0,
    borderWidth: 2.5,
    borderColor: theme.ink,
    alignItems: 'center',
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
  },
  routeMetricTitle: {
    fontFamily: PAPER_FONTS.serif,
    fontSize: 18,
    fontWeight: '700',
    color: theme.ink,
  },
  routeSubMeta: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    color: theme.inkLight,
    marginTop: 2,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.paperFold,
  },
  stepIndex: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    color: theme.terracotta,
    width: 22,
  },
  stepBody: {
    flex: 1,
  },
  stepInstruction: {
    fontFamily: PAPER_FONTS.serif,
    fontSize: 14,
    color: theme.ink,
    lineHeight: 19,
  },
  stepMeta: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    color: theme.inkLight,
    marginTop: 2,
  },
  monumentPickCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    padding: 0,
    borderRadius: 0,
    borderWidth: 2,
    borderColor: theme.ink,
    backgroundColor: theme.parchment,
    marginBottom: 10,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
  },
  monumentPickMain: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    padding: 10,
  },
  monumentPickCardActive: {
    borderColor: theme.ink,
    borderLeftWidth: 5,
    borderLeftColor: theme.forest,
    backgroundColor: theme.forestLight,
  },
  monumentThumb: {
    width: 68,
    height: 68,
    borderRadius: 0,
    borderWidth: 2,
    borderColor: theme.ink,
    backgroundColor: theme.paperFold,
  },
  poiNumberBadge: {
    width: 26,
    height: 26,
    borderWidth: 2,
    borderColor: theme.ink,
    backgroundColor: theme.brassLight,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  poiNumberBadgeActive: {
    backgroundColor: theme.forest,
  },
  poiNumberText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    color: theme.ink,
  },
  poiNumberTextActive: {
    color: theme.paperSheet,
  },
  loadMoreBtn: {
    backgroundColor: theme.paperFold,
    borderWidth: 2,
    borderColor: theme.ink,
    paddingVertical: 9,
    alignItems: 'center',
    marginBottom: 10,
  },
  loadMoreBtnText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    color: theme.ink,
  },
  wormBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    padding: 10,
    backgroundColor: theme.paperFold,
    borderWidth: 2,
    borderColor: theme.rule,
    borderLeftWidth: 5,
    borderLeftColor: theme.brass,
  },
  wormBannerAvatar: {
    width: 40,
    height: 40,
    borderWidth: 2,
    borderColor: theme.rule,
    backgroundColor: theme.paperSheet,
  },
  wormBannerTitle: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.ink,
  },
  wormBannerSub: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 10,
    color: theme.inkMuted,
    marginTop: 2,
  },
  discardPoiBar: {
    width: 34,
    borderLeftWidth: 2,
    borderLeftColor: theme.ink,
    backgroundColor: theme.terracottaLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardPoiText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 13,
    fontWeight: '700',
    color: theme.terracotta,
  },
  longPressHint: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 9,
    color: theme.inkLight,
    marginTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(26, 24, 23, 0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: theme.paperSheet,
    borderWidth: 3,
    borderColor: theme.ink,
    padding: 16,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 4, height: 4 },
  },
  modalPhoto: {
    width: '100%',
    height: 160,
    borderWidth: 2,
    borderColor: theme.ink,
    marginBottom: 12,
    backgroundColor: theme.paperFold,
  },
  modalTitle: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 17,
    fontWeight: '700',
    color: theme.ink,
  },
  modalMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  modalMetaTag: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    color: theme.inkMuted,
  },
  modalDesc: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    color: theme.ink,
    lineHeight: 18,
    marginTop: 10,
  },
  modalAddress: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    color: theme.inkLight,
    marginTop: 10,
    lineHeight: 16,
  },
  modalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  modalDiscardBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: theme.terracottaLight,
    borderWidth: 2,
    borderColor: theme.ink,
  },
  modalDiscardText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.terracotta,
  },
  monumentPickBody: {
    flex: 1,
    justifyContent: 'center',
  },
  monumentPickTitle: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 13,
    fontWeight: '700',
    color: theme.ink,
  },
  monumentPickRating: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.brass,
    marginTop: 2,
  },
  monumentPickDesc: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    color: theme.inkMuted,
    marginTop: 3,
    lineHeight: 15,
  },
  trackingBtn: {
    backgroundColor: theme.paperSheet,
    borderRadius: 0,
    borderWidth: 2.5,
    borderColor: theme.ink,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
  },
  trackingBtnActive: {
    backgroundColor: theme.forest,
  },
  trackingBtnText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    color: theme.forest,
  },
  trackingBtnTextActive: {
    color: theme.paperSheet,
  },
  arrivalBanner: {
    backgroundColor: theme.brassLight,
    borderWidth: 2.5,
    borderColor: theme.ink,
    borderRadius: 0,
    padding: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
  },
  arrivalBannerText: {
    flex: 1,
    fontFamily: PAPER_FONTS.serif,
    fontSize: 14,
    fontWeight: '700',
    color: theme.ink,
  },
  arrivalDismiss: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 10,
    color: theme.inkMuted,
  },
  storyCard: {
    backgroundColor: theme.paperSheet,
    borderWidth: 2.5,
    borderColor: theme.ink,
    borderLeftWidth: 6,
    borderLeftColor: theme.forest,
    borderRadius: 0,
    padding: 12,
    marginBottom: 14,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
  },
  storyHeader: {
    flex: 1,
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.forest,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  storyBodyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 8,
  },
  storyText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    color: theme.ink,
    lineHeight: 18,
    marginTop: 6,
  },
  followUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  followUpInput: {
    flex: 1,
    paddingVertical: 7,
    fontSize: 12,
  },
  followUpBtn: {
    backgroundColor: theme.forest,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 2,
    borderColor: theme.rule,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followUpBtnText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.onAccent,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 8,
  },
  locationText: {
    flex: 1,
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    color: theme.inkMuted,
  },
  locationActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  refreshBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 0,
    backgroundColor: theme.forestLight,
    borderWidth: 2,
    borderColor: theme.ink,
  },
  refreshBtnText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.forest,
  },
  manualToggleBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 0,
    backgroundColor: theme.paperSheet,
    borderWidth: 2,
    borderColor: theme.ink,
  },
  manualToggleText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.ink,
  },
  coordsBox: {
    backgroundColor: theme.paperSheet,
    borderRadius: 0,
    padding: 12,
    marginBottom: 14,
    borderWidth: 2.5,
    borderColor: theme.ink,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
  },
  coordsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  coordField: {
    flex: 1,
  },
  coordFieldLabel: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.inkMuted,
    marginBottom: 4,
  },
  keyBox: {
    backgroundColor: theme.paperSheet,
    borderRadius: 0,
    padding: 12,
    marginBottom: 14,
    borderWidth: 2.5,
    borderColor: theme.ink,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
  },
  controlsCard: {
    backgroundColor: theme.paperSheet,
    borderRadius: 0,
    padding: 14,
    marginBottom: 14,
    borderWidth: 2.5,
    borderColor: theme.ink,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
    elevation: 3,
  },
  label: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: theme.inkMuted,
    marginBottom: 8,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 0,
    backgroundColor: theme.paperFold,
    borderWidth: 2,
    borderColor: theme.ink,
  },
  presetChipActive: {
    backgroundColor: theme.forest,
    borderColor: theme.ink,
  },
  debugChipActive: {
    backgroundColor: '#2563EB',
    borderColor: theme.ink,
  },
  presetChipText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    color: theme.ink,
  },
  presetChipTextActive: {
    color: theme.onAccent,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    borderWidth: 2,
    borderColor: theme.ink,
    borderRadius: 0,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: PAPER_FONTS.mono,
    fontSize: 14,
    color: theme.ink,
    backgroundColor: theme.parchment,
  },
  radiusInput: {
    width: 110,
  },
  searchBtn: {
    flex: 1,
    backgroundColor: theme.terracotta,
    paddingVertical: 11,
    borderRadius: 0,
    borderWidth: 2.5,
    borderColor: theme.ink,
    alignItems: 'center',
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 3, height: 3 },
  },
  searchBtnDisabled: {
    opacity: 0.6,
  },
  searchBtnText: {
    fontFamily: PAPER_FONTS.mono,
    color: theme.onAccent,
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.terracottaLight,
    borderColor: theme.ink,
    borderWidth: 2,
    borderRadius: 0,
    padding: 12,
    marginBottom: 12,
  },
  retryBtn: {
    backgroundColor: theme.terracotta,
    borderWidth: 2,
    borderColor: theme.ink,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  retryBtnText: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
    color: theme.onAccent,
  },
  errorText: {
    fontFamily: PAPER_FONTS.mono,
    color: theme.terracotta,
    fontSize: 12,
    lineHeight: 18,
  },
  resultsCount: {
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    fontWeight: '700',
    color: theme.inkMuted,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  listContent: {
    paddingBottom: 24,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  loadingText: {
    marginTop: 12,
    fontFamily: PAPER_FONTS.serif,
    fontStyle: 'italic',
    fontSize: 15,
    color: theme.inkMuted,
  },
  emptyTitle: {
    fontFamily: PAPER_FONTS.serif,
    fontSize: 17,
    fontWeight: '700',
    color: theme.ink,
  },
  emptySubtitle: {
    marginTop: 6,
    fontFamily: PAPER_FONTS.mono,
    fontSize: 12,
    color: theme.inkLight,
    textAlign: 'center',
  },
  });
}
