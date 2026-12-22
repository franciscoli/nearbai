export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Restaurant {
  id: string;
  name: string;
  address: string;
  location: Coordinates;
  distanceKm: number;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  openNow?: boolean;
  cuisine?: string;
  googleMapsUri?: string;
  photoUrl?: string;
  description?: string;
  isPostcardMustSee?: boolean;
}
