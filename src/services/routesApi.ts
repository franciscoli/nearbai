import type { Coordinates } from '../types/restaurant';
import { decodePolyline } from '../utils/polyline';

const ROUTES_COMPUTE_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';

export type TravelMode = 'DRIVE' | 'WALK' | 'BICYCLE' | 'TRANSIT';

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  durationText: string;
}

export interface RouteResult {
  distanceMeters: number;
  durationSeconds: number;
  encodedPolyline: string;
  path: Coordinates[];
  steps: RouteStep[];
  optimizedWaypointOrder?: number[];
}

interface GoogleRoutesResponse {
  routes?: Array<{
    distanceMeters?: number;
    duration?: string;
    polyline?: { encodedPolyline?: string };
    optimizedIntermediateWaypointIndex?: number[];
    legs?: Array<{
      steps?: Array<{
        distanceMeters?: number;
        staticDuration?: string;
        navigationInstruction?: { instructions?: string };
      }>;
    }>;
  }>;
  error?: { message?: string };
}

function parseDurationSeconds(duration?: string): number {
  if (!duration) return 0;
  const match = /^(\d+)s$/.exec(duration);
  return match ? Number(match[1]) : 0;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} sec`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours} h ${remMins} min` : `${hours} h`;
}

export interface ComputeRouteParams {
  origin: Coordinates;
  destination: Coordinates;
  travelMode: TravelMode;
  apiKey: string;
  intermediates?: Coordinates[];
}

export async function computeRoute({
  origin,
  destination,
  travelMode,
  apiKey,
  intermediates,
}: ComputeRouteParams): Promise<RouteResult> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey || trimmedKey === 'your_google_places_api_key_here') {
    throw new Error(
      'Missing Google API key. Set EXPO_PUBLIC_GOOGLE_PLACES_API_KEY in .env or enter it above.'
    );
  }

  const waypoints =
    intermediates && intermediates.length > 0 && travelMode !== 'TRANSIT'
      ? intermediates.slice(0, 25).map((pt) => ({
          location: {
            latLng: { latitude: pt.latitude, longitude: pt.longitude },
          },
        }))
      : undefined;

  const response = await fetch(ROUTES_COMPUTE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': trimmedKey,
      'X-Goog-FieldMask': [
        'routes.distanceMeters',
        'routes.duration',
        'routes.polyline.encodedPolyline',
        'routes.optimizedIntermediateWaypointIndex',
        'routes.legs.steps.distanceMeters',
        'routes.legs.steps.staticDuration',
        'routes.legs.steps.navigationInstruction',
      ].join(','),
    },
    body: JSON.stringify({
      origin: {
        location: {
          latLng: { latitude: origin.latitude, longitude: origin.longitude },
        },
      },
      destination: {
        location: {
          latLng: { latitude: destination.latitude, longitude: destination.longitude },
        },
      },
      travelMode,
      ...(waypoints ? { intermediates: waypoints, optimizeWaypointOrder: true } : {}),
    }),
  });

  const data = (await response.json()) as GoogleRoutesResponse;

  if (!response.ok) {
    throw new Error(data.error?.message || `Google Routes request failed (${response.status}).`);
  }

  const route = data.routes?.[0];
  if (!route) {
    throw new Error('No route found between those two coordinates.');
  }

  const encodedPolyline = route.polyline?.encodedPolyline ?? '';
  const path = encodedPolyline ? decodePolyline(encodedPolyline) : [];

  const steps: RouteStep[] = (route.legs ?? []).flatMap((leg) =>
    (leg.steps ?? []).map((step) => ({
      instruction: step.navigationInstruction?.instructions || 'Continue',
      distanceMeters: step.distanceMeters ?? 0,
      durationText: formatDuration(parseDurationSeconds(step.staticDuration)),
    }))
  );

  return {
    distanceMeters: route.distanceMeters ?? 0,
    durationSeconds: parseDurationSeconds(route.duration),
    encodedPolyline,
    path,
    steps,
    optimizedWaypointOrder: route.optimizedIntermediateWaypointIndex,
  };
}
