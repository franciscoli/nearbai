import type { Coordinates, Restaurant } from '../types/restaurant';
import { calculateDistanceKm, calculateDistanceToPathKm } from '../utils/distance';
import { rankTopPlaces } from '../utils/ranking';

const PLACES_NEARBY_URL = 'https://places.googleapis.com/v1/places:searchNearby';
const PLACES_TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const MAX_PLACES_RADIUS_METERS = 50000;

interface GooglePlaceItem {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  currentOpeningHours?: { openNow?: boolean };
  primaryTypeDisplayName?: { text?: string };
  googleMapsUri?: string;
  editorialSummary?: { text?: string };
  photos?: Array<{ name?: string }>;
}

function buildPhotoUrl(photoName: string | undefined, apiKey: string): string | undefined {
  if (!photoName) return undefined;
  return `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=400&key=${encodeURIComponent(
    apiKey
  )}`;
}

interface GooglePlacesResponse {
  places?: GooglePlaceItem[];
  nextPageToken?: string;
  error?: { message?: string; status?: string };
}

export interface PlaceCategory {
  id: string;
  label: string;
  includedTypes: string[];
}

export const PLACE_CATEGORIES: PlaceCategory[] = [
  { id: 'restaurant', label: 'Restaurants', includedTypes: ['restaurant'] },
  { id: 'monument', label: 'Monuments', includedTypes: ['monument', 'historical_landmark'] },
  { id: 'museum', label: 'Museums', includedTypes: ['museum'] },
  { id: 'cafe', label: 'Cafes', includedTypes: ['cafe'] },
  { id: 'park', label: 'Parks', includedTypes: ['park'] },
  { id: 'attraction', label: 'Attractions', includedTypes: ['tourist_attraction'] },
];

export interface SearchRestaurantsParams {
  location: Coordinates;
  radiusKm: number;
  apiKey: string;
  includedTypes?: string[];
  maxResults?: number;
}

export async function fetchNearbyRestaurants({
  location,
  radiusKm,
  apiKey,
  includedTypes = ['restaurant'],
  maxResults = 20,
}: SearchRestaurantsParams): Promise<Restaurant[]> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey || trimmedKey === 'your_google_places_api_key_here') {
    throw new Error(
      'Missing Google Places API key. Set EXPO_PUBLIC_GOOGLE_PLACES_API_KEY in .env or enter it above.'
    );
  }

  if (!Number.isFinite(radiusKm) || radiusKm <= 0) {
    throw new Error('Radius must be greater than 0 km.');
  }

  const radiusMeters = Math.min(Math.round(radiusKm * 1000), MAX_PLACES_RADIUS_METERS);

  const types = includedTypes.length > 0 ? includedTypes : ['restaurant'];

  const response = await fetch(PLACES_NEARBY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': trimmedKey,
      'X-Goog-FieldMask': [
        'places.id',
        'places.displayName',
        'places.formattedAddress',
        'places.location',
        'places.rating',
        'places.userRatingCount',
        'places.priceLevel',
        'places.currentOpeningHours.openNow',
        'places.primaryTypeDisplayName',
        'places.googleMapsUri',
        'places.editorialSummary',
        'places.photos',
      ].join(','),
    },
    body: JSON.stringify({
      includedTypes: types,
      maxResultCount: Math.min(Math.max(maxResults, 1), 20),
      rankPreference: 'DISTANCE',
      locationRestriction: {
        circle: {
          center: {
            latitude: location.latitude,
            longitude: location.longitude,
          },
          radius: radiusMeters,
        },
      },
    }),
  });

  const data = (await response.json()) as GooglePlacesResponse;

  if (!response.ok) {
    const message = data.error?.message || `Google Places request failed (${response.status}).`;
    throw new Error(message);
  }

  const places = data.places ?? [];

  const restaurants: Restaurant[] = places
    .filter(
      (place): place is GooglePlaceItem & {
        id: string;
        location: { latitude: number; longitude: number };
      } =>
        Boolean(place.id) &&
        typeof place.location?.latitude === 'number' &&
        typeof place.location?.longitude === 'number'
    )
    .map((place) => {
      const coords: Coordinates = {
        latitude: place.location.latitude,
        longitude: place.location.longitude,
      };
      return {
        id: place.id,
        name: place.displayName?.text ?? 'Unnamed Place',
        address: place.formattedAddress ?? 'Address unavailable',
        location: coords,
        distanceKm: calculateDistanceKm(location, coords),
        rating: place.rating,
        userRatingCount: place.userRatingCount,
        priceLevel: place.priceLevel,
        openNow: place.currentOpeningHours?.openNow,
        cuisine: place.primaryTypeDisplayName?.text,
        googleMapsUri: place.googleMapsUri,
        description: place.editorialSummary?.text,
        photoUrl: buildPhotoUrl(place.photos?.[0]?.name, trimmedKey),
      };
    })
    .filter((restaurant) => restaurant.distanceKm <= radiusKm + 0.05);

  return rankTopPlaces(restaurants, { minReviews: 20, limit: 15 });
}

export interface SearchAlongRouteParams {
  encodedPolyline: string;
  origin: Coordinates;
  apiKey: string;
  routePath?: Coordinates[];
  maxDistanceFromRouteKm?: number;
  textQuery?: string;
  maxResults?: number;
  limit?: number;
}

export async function fetchPlacesAlongRoute({
  encodedPolyline,
  origin,
  apiKey,
  routePath,
  maxDistanceFromRouteKm,
  textQuery = 'monument OR historical landmark',
  limit = 10,
}: SearchAlongRouteParams): Promise<Restaurant[]> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey || trimmedKey === 'your_google_places_api_key_here') {
    throw new Error(
      'Missing Google API key. Set EXPO_PUBLIC_GOOGLE_PLACES_API_KEY in .env or enter it above.'
    );
  }

  if (!encodedPolyline) {
    throw new Error('Calculate a route first before searching along it.');
  }

  const targetRawPages = limit > 20 ? 2 : 1;
  const allPlaces: GooglePlaceItem[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < targetRawPages; page++) {
    const response = await fetch(PLACES_TEXT_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': trimmedKey,
        'X-Goog-FieldMask': [
          'places.id',
          'places.displayName',
          'places.formattedAddress',
          'places.location',
          'places.rating',
          'places.userRatingCount',
          'places.primaryTypeDisplayName',
          'places.googleMapsUri',
          'places.editorialSummary',
          'places.photos',
          'nextPageToken',
        ].join(','),
      },
      body: JSON.stringify({
        textQuery,
        pageSize: 20,
        ...(pageToken ? { pageToken } : {}),
        searchAlongRouteParameters: {
          polyline: {
            encodedPolyline,
          },
        },
      }),
    });

    const data = (await response.json()) as GooglePlacesResponse;

    if (!response.ok) {
      const message = data.error?.message || `Google Places request failed (${response.status}).`;
      throw new Error(message);
    }

    if (data.places?.length) {
      allPlaces.push(...data.places);
    }
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  const mapped = allPlaces
    .filter(
      (place): place is GooglePlaceItem & {
        id: string;
        location: { latitude: number; longitude: number };
      } =>
        Boolean(place.id) &&
        typeof place.location?.latitude === 'number' &&
        typeof place.location?.longitude === 'number'
    )
    .map((place) => {
      const coords: Coordinates = {
        latitude: place.location.latitude,
        longitude: place.location.longitude,
      };
      return {
        id: place.id,
        name: place.displayName?.text ?? 'Unnamed Monument',
        address: place.formattedAddress ?? 'Address unavailable',
        location: coords,
        distanceKm:
          routePath && routePath.length > 0
            ? calculateDistanceToPathKm(coords, routePath)
            : calculateDistanceKm(origin, coords),
        rating: place.rating,
        userRatingCount: place.userRatingCount,
        cuisine: place.primaryTypeDisplayName?.text ?? 'Monument',
        googleMapsUri: place.googleMapsUri,
        description: place.editorialSummary?.text,
        photoUrl: buildPhotoUrl(place.photos?.[0]?.name, trimmedKey),
      };
    })
    .filter((place) =>
      typeof maxDistanceFromRouteKm === 'number' && routePath && routePath.length > 0
        ? place.distanceKm <= maxDistanceFromRouteKm
        : true
    );

  return rankTopPlaces(mapped, { minReviews: 20, limit });
}
